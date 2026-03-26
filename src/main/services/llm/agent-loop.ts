import { BrowserWindow } from 'electron';
import { writeFile, mkdir } from 'fs/promises';
import { dirname } from 'path';
import type { ChatRequest, StreamEvent } from '@nexus-ide/shared';
import type { ProviderAdapter } from './types';
import type { ToolContext } from './tool-executor';
import { executeToolCall } from './tool-executor';
import { getAllToolDefinitions } from './tool-definitions';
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
  signal: AbortSignal;
  onEvent: (event: StreamEvent) => void;
}): Promise<void> {
  const {
    sessionId,
    request,
    adapter,
    apiKey,
    toolContext,
    webContents,
    signal,
    onEvent,
  } = params;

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

  while (iteration < MAX_ITERATIONS) {
    if (signal.aborted) return;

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

    await adapter.stream(
      { ...request, messages },
      apiKey,
      (event) => {
        switch (event.type) {
          case 'text_delta':
            assistantText += event.text;
            // Forward immediately for real-time streaming display
            onEvent(event);
            break;

          case 'tool_call_start':
            hasToolCalls = true;
            toolCalls.push({ id: event.id, name: event.name, args: '' });
            argAccumulators.set(event.id, '');
            break;

          case 'tool_call_delta': {
            const current = argAccumulators.get(event.id) ?? '';
            argAccumulators.set(event.id, current + event.args);
            break;
          }

          case 'tool_call_end': {
            const accumulated = argAccumulators.get(event.id) ?? '{}';
            const tc = toolCalls.find((t) => t.id === event.id);
            if (tc) tc.args = accumulated;
            argAccumulators.delete(event.id);
            break;
          }

          case 'message_end':
            // Only forward for final iteration (no tool calls)
            // We check hasToolCalls after stream completes
            if (!hasToolCalls) {
              onEvent(event);
            }
            break;

          case 'error':
            onEvent(event);
            break;
        }
      },
      signal,
    );

    // No tool calls -- this is the final response, message_end already forwarded
    if (toolCalls.length === 0) {
      return;
    }

    // Tool calls detected — tell renderer to clear intermediate streaming text
    // and transition to tool_executing state

    // Tool calls detected — discard buffered text (filler like "Let me look...")
    // Send status update so renderer shows tool_executing state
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

    // Process each tool call
    for (const tc of toolCalls) {
      if (signal.aborted) return;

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
}

/** Cleanup pending resolvers for a session */
export function cleanupAgentLoop(sessionId: string): void {
  pendingResolvers.delete(sessionId);
}
