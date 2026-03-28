import { BrowserWindow } from 'electron';
import { writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import { randomUUID } from 'crypto';
import type { ChatRequest, StreamEvent, AgentMode, AgentMessage, MessageMetadata } from '@nexus-ide/shared';
import type { ProviderAdapter } from './types';
import type { ToolContext } from './tool-executor';
import { executeToolCall } from './tool-executor';
import { getAllToolDefinitions } from './tool-definitions';
import { getOrCreateSession, removeSession } from './session-manager';
import { categorizeError, isRetryable, getRetryDelay, getMaxRetries, getErrorMessage } from './error-handler';
import { createRollbackCheckpoint } from './rollback';
import type { AgentSessionStore } from '../agent-session-store';

const MAX_ITERATIONS = 10;

/** Pending tool result resolvers keyed by sessionId -> toolCallId */
const pendingResolvers = new Map<
  string,
  Map<string, { resolve: (value: string) => void }>
>();

/**
 * Register a pending tool result resolver. Called from agent.handlers.ts
 * when the renderer submits a tool result.
 */
export function resolveToolResult(
  sessionId: string,
  toolCallId: string,
  result: string,
): void {
  const sessionMap = pendingResolvers.get(sessionId);
  if (!sessionMap) return;

  const pending = sessionMap.get(toolCallId);
  if (pending) {
    pending.resolve(result);
    sessionMap.delete(toolCallId);
  }
}

/** Create a promise that resolves when the renderer submits a tool result */
function waitForToolResult(sessionId: string, toolCallId: string): Promise<string> {
  return new Promise<string>((resolve) => {
    let sessionMap = pendingResolvers.get(sessionId);
    if (!sessionMap) {
      sessionMap = new Map();
      pendingResolvers.set(sessionId, sessionMap);
    }
    sessionMap.set(toolCallId, { resolve });
  });
}

interface AccumulatedToolCall {
  id: string;
  name: string;
  args: string; // JSON string accumulated from deltas
}

export async function runAgentLoop(params: {
  sessionId: string;
  request: ChatRequest;
  adapter: ProviderAdapter;
  apiKey: string;
  toolContext: ToolContext;
  webContents: Electron.WebContents;
  agentSessionStore: AgentSessionStore;
  mode?: AgentMode;
  onEvent: (event: StreamEvent) => void;
}): Promise<void> {
  const {
    sessionId,
    request,
    adapter,
    apiKey,
    toolContext,
    webContents,
    agentSessionStore,
    mode = 'agent',
    onEvent,
  } = params;

  // 1. Session lifecycle: get or create AbortController for this session
  const controller = getOrCreateSession(sessionId);
  const signal = controller.signal;

  // Track accumulated content for partial save on error/abort
  let accumulatedContent = '';
  let partialUsage: { inputTokens?: number; outputTokens?: number } = {};

  try {
    let iteration = 0;
    const messages = [...request.messages];

    // Merge renderer-provided tools with server-side MCP tools (always current)
    const serverTools = getAllToolDefinitions();
    const rendererTools = request.tools ?? [];
    const rendererToolNames = new Set(rendererTools.map((t) => t.name));
    const mcpExtras = serverTools.filter((t) => !rendererToolNames.has(t.name));
    const mergedTools = [...rendererTools, ...mcpExtras];
    // Override request tools with merged set so adapter.stream uses them
    request.tools = mergedTools;

    // 2. Error categorization and auto-retry wrapper
    let retryCount = 0;

    // Read stored SDK session ID for conversation resumption
    const storedSdkSessionId = agentSessionStore.getSdkSessionId(sessionId);
    if (storedSdkSessionId) {
      request.sessionId = storedSdkSessionId;
    }

    while (iteration < MAX_ITERATIONS) {
      if (signal.aborted) {
        // User-initiated abort -- save partial and exit
        await savePartialMessage(sessionId, accumulatedContent, partialUsage, agentSessionStore);
        return;
      }

      iteration++;

      // Signal streaming status at start of each iteration so UI shows indicator
      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('agent:status', {
          sessionId,
          status: 'streaming',
        });
      }

      // Accumulate tool calls and text during streaming
      const toolCalls: AccumulatedToolCall[] = [];
      const argAccumulators = new Map<string, string>();
      let assistantText = '';
      let hasToolCalls = false;
      let turnUsage: { inputTokens: number; outputTokens: number } = { inputTokens: 0, outputTokens: 0 };
      let turnMetadata: MessageMetadata = {};

      try {
        await adapter.stream(
          { ...request, messages },
          apiKey,
          (event) => {
            switch (event.type) {
              case 'text_delta':
                assistantText += event.text;
                accumulatedContent += event.text;
                // Forward immediately for real-time streaming display
                onEvent(event);
                break;

              case 'tool_call_start':
                hasToolCalls = true;
                toolCalls.push({ id: event.id, name: event.name, args: '' });
                argAccumulators.set(event.id, '');
                onEvent(event);
                break;

              case 'tool_call_delta': {
                const current = argAccumulators.get(event.id) ?? '';
                argAccumulators.set(event.id, current + event.args);
                onEvent(event);
                break;
              }

              case 'tool_call_end': {
                const accumulated = argAccumulators.get(event.id) ?? '{}';
                const tc = toolCalls.find((t) => t.id === event.id);
                if (tc) tc.args = accumulated;
                argAccumulators.delete(event.id);
                onEvent(event);
                break;
              }

              case 'message_end':
                // Capture usage for deferred-finish
                turnUsage = event.usage;
                if (event.metadata) {
                  turnMetadata = event.metadata;
                }
                partialUsage = event.usage;
                // Do NOT forward yet -- deferred-finish handles emission below
                break;

              case 'error':
                onEvent(event);
                break;
            }
          },
          signal,
        );

        // Stream completed successfully -- reset retry count
        retryCount = 0;
      } catch (error) {
        if (signal.aborted) {
          // User-initiated abort -- save partial and exit
          await savePartialMessage(sessionId, accumulatedContent, partialUsage, agentSessionStore);
          // Create checkpoint on abort if worktree exists and we have content
          if (toolContext.worktreePath && accumulatedContent.trim()) {
            try {
              await createRollbackCheckpoint(toolContext.worktreePath, `abort-${sessionId}-${Date.now()}`);
            } catch (err) {
              console.warn('[agent-loop] Failed to create abort checkpoint:', err);
            }
          }
          return;
        }

        const category = categorizeError(error);

        if (isRetryable(category) && retryCount < getMaxRetries(category)) {
          retryCount++;
          const delay = getRetryDelay(category, retryCount);

          // Emit retry_notification event to renderer
          onEvent({
            type: 'retry_notification',
            message: getErrorMessage(category),
            attemptNumber: retryCount,
            delayMs: delay,
          });

          await new Promise(resolve => setTimeout(resolve, delay));
          // Retry the current iteration (don't increment)
          iteration--;
          continue;
        }

        // Non-retryable or max retries exceeded
        if (category === 'SESSION_EXPIRED' && agentSessionStore) {
          agentSessionStore.clearSdkSessionId(sessionId);
        }

        // Save partial content on error
        await savePartialMessage(sessionId, accumulatedContent, partialUsage, agentSessionStore);
        // Create checkpoint on error if worktree exists and we have content
        if (toolContext.worktreePath && accumulatedContent.trim()) {
          try {
            await createRollbackCheckpoint(toolContext.worktreePath, `error-${sessionId}-${Date.now()}`);
          } catch (err) {
            console.warn('[agent-loop] Failed to create error checkpoint:', err);
          }
        }

        // Emit categorized error
        onEvent({
          type: 'error',
          message: getErrorMessage(category, error instanceof Error ? error.message : undefined),
          retryable: false,
          category,
        });
        return;
      }

      // No tool calls -- this is the final response
      if (toolCalls.length === 0) {
        // 3. Deferred-finish pattern: save to DB FIRST, then emit message_end

        // Save assistant message to DB
        if (assistantText.trim()) {
          const assistantMessage: AgentMessage = {
            id: randomUUID(),
            role: 'assistant',
            content: assistantText,
            timestamp: Date.now(),
            metadata: {
              inputTokens: turnUsage.inputTokens,
              outputTokens: turnUsage.outputTokens,
              sdkMessageUuid: turnMetadata.sdkMessageUuid,
              sdkSessionId: turnMetadata.sdkSessionId,
            },
          };
          agentSessionStore.saveMessage(sessionId, assistantMessage);
        }

        // Update cumulative token counts in DB
        if (turnUsage.inputTokens || turnUsage.outputTokens) {
          agentSessionStore.updateSessionTokens(sessionId, turnUsage.inputTokens, turnUsage.outputTokens);
        }

        // Persist SDK session ID for resume
        if (turnMetadata.sdkSessionId) {
          agentSessionStore.updateSdkSessionId(sessionId, turnMetadata.sdkSessionId);
        }

        // Create rollback checkpoint if the session has a worktree
        if (toolContext.worktreePath && turnMetadata.sdkMessageUuid) {
          try {
            await createRollbackCheckpoint(toolContext.worktreePath, turnMetadata.sdkMessageUuid);
          } catch (err) {
            console.warn('[agent-loop] Failed to create rollback checkpoint:', err);
            // Non-fatal -- don't fail the stream completion
          }
        }

        // NOW emit to renderer (deferred)
        const metadata: MessageMetadata = {
          inputTokens: turnUsage.inputTokens,
          outputTokens: turnUsage.outputTokens,
          sdkMessageUuid: turnMetadata.sdkMessageUuid,
          sdkSessionId: turnMetadata.sdkSessionId,
        };

        onEvent({ type: 'message_end', usage: turnUsage, metadata });

        // 6. Emit separate message_metadata event for token tracking
        onEvent({ type: 'message_metadata', metadata });

        return;
      }

      // Tool calls detected -- send status update so renderer shows tool_executing state
      for (const win of BrowserWindow.getAllWindows()) {
        win.webContents.send('agent:status', {
          sessionId,
          status: 'tool_executing',
        });
      }

      // Append the assistant's message with tool_use blocks to conversation
      // Anthropic requires the assistant message with tool_use blocks before any tool_result
      messages.push({
        role: 'assistant',
        content: assistantText,
        toolUse: toolCalls.map((tc) => {
          let input: Record<string, unknown>;
          try {
            input = JSON.parse(tc.args) as Record<string, unknown>;
          } catch {
            input = { _raw: tc.args };
          }
          return { id: tc.id, name: tc.name, input };
        }),
      });

      // Emit message_metadata for each turn (even intermediate tool-use turns)
      if (turnUsage.inputTokens || turnUsage.outputTokens) {
        agentSessionStore.updateSessionTokens(sessionId, turnUsage.inputTokens, turnUsage.outputTokens);
        onEvent({
          type: 'message_metadata',
          metadata: {
            inputTokens: turnUsage.inputTokens,
            outputTokens: turnUsage.outputTokens,
            sdkMessageUuid: turnMetadata.sdkMessageUuid,
            sdkSessionId: turnMetadata.sdkSessionId,
          },
        });
      }

      // Process each tool call
      for (const tc of toolCalls) {
        if (signal.aborted) {
          await savePartialMessage(sessionId, accumulatedContent, partialUsage, agentSessionStore);
          return;
        }

        // 5. Plan mode tool restrictions
        if (mode === 'plan') {
          if (tc.name === 'execute_command') {
            // Block entirely -- return deny result to the model
            messages.push({
              role: 'tool_result',
              content: 'Tool "execute_command" is blocked in plan mode. Only create .md files.',
              toolCallId: tc.id,
            });
            continue;
          }

          if (tc.name === 'write_file' || tc.name === 'edit_file') {
            let parsedArgs: Record<string, unknown>;
            try {
              parsedArgs = JSON.parse(tc.args) as Record<string, unknown>;
            } catch {
              parsedArgs = {};
            }
            const filePath = (parsedArgs.file_path ?? parsedArgs.filePath ?? '') as string;
            if (!filePath.endsWith('.md')) {
              messages.push({
                role: 'tool_result',
                content: `Only ".md" files can be modified in plan mode. Cannot modify ${filePath}`,
                toolCallId: tc.id,
              });
              continue;
            }
          }
        }

        let parsedArgs: Record<string, unknown>;
        try {
          parsedArgs = JSON.parse(tc.args) as Record<string, unknown>;
        } catch {
          parsedArgs = { _raw: tc.args };
        }

        let execResult;
        try {
          execResult = await executeToolCall(
            tc.name,
            parsedArgs,
            toolContext,
            webContents,
          );
        } catch (toolErr: unknown) {
          // Gracefully handle tool execution failures (e.g. MCP server crashed)
          // Return error to LLM so it can adjust, do NOT crash the loop
          const errMsg = toolErr instanceof Error ? toolErr.message : String(toolErr);
          execResult = { result: `Tool execution error (${tc.name}): ${errMsg}` };
        }

        let toolResultContent: string;

        if (execResult.requiresApproval) {
          // Send approval request to renderer
          for (const win of BrowserWindow.getAllWindows()) {
            win.webContents.send('agent:tool-request', {
              sessionId,
              toolCall: {
                id: tc.id,
                name: tc.name,
                args: execResult.requiresApproval.type === 'command'
                  ? { command: execResult.requiresApproval.command }
                  : {
                      filePath: execResult.requiresApproval.filePath,
                      original: execResult.requiresApproval.original,
                      modified: execResult.requiresApproval.modified,
                    },
              },
            });
          }

          // Wait for user approval/rejection
          toolResultContent = await waitForToolResult(sessionId, tc.id);

          // If approved and it's a write_file, perform the actual write
          if (toolResultContent === 'approved' && execResult.requiresApproval.type === 'write_file') {
            try {
              const { filePath, modified } = execResult.requiresApproval;
              await mkdir(dirname(filePath), { recursive: true });
              await writeFile(filePath, modified, 'utf-8');
              toolResultContent = `File written successfully: ${filePath}`;
            } catch (writeErr: unknown) {
              const errMsg = writeErr instanceof Error ? writeErr.message : String(writeErr);
              toolResultContent = `Error writing file: ${errMsg}`;
            }
          }
        } else {
          toolResultContent = execResult.result;
        }

        // Append tool result to messages for next iteration
        messages.push({
          role: 'tool_result',
          content: toolResultContent,
          toolCallId: tc.id,
        });
      }

      // Continue loop -- adapter.stream will be called again with tool results
    }

    // Max iterations reached
    onEvent({
      type: 'text_delta',
      text: '\n\n[Agent reached maximum tool call iterations (10). Stopping.]',
    });
  } finally {
    // Session lifecycle cleanup
    removeSession(sessionId);
  }
}

/**
 * Save partial message content on error/abort.
 * Preserves accumulated content so users don't lose partial responses.
 */
async function savePartialMessage(
  sessionId: string,
  content: string,
  usage: { inputTokens?: number; outputTokens?: number },
  store: AgentSessionStore,
): Promise<void> {
  if (!content.trim()) return;

  const partialMessage: AgentMessage = {
    id: randomUUID(),
    role: 'assistant',
    content: content,
    timestamp: Date.now(),
    metadata: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
    },
  };

  try {
    store.saveMessage(sessionId, partialMessage);
  } catch {
    // Best-effort save -- don't let DB errors mask the original error
  }
}

/** Cleanup pending resolvers for a session */
export function cleanupAgentLoop(sessionId: string): void {
  pendingResolvers.delete(sessionId);
}
