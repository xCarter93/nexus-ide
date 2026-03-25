/**
 * useAgent -- hook and helpers for agent stream IPC lifecycle.
 *
 * Module-level state (survives unmount/remount, same pattern as useTerminal):
 * - agentControllers: Map of sessionId -> AbortController for cancellation
 *
 * Exports:
 * - useAgentStream(sessionId): React hook subscribing to IPC stream events
 * - cancelAgentStream(sessionId): cancel an in-flight stream
 * - sendAgentMessage(sessionId): send the current input as a user message
 * - buildToolsFromConnectedNodes: derive tool definitions from connected canvas nodes
 */
import { useEffect } from 'react';
import { nanoid } from 'nanoid';
import { useAppStore } from '@renderer/stores';
import type { ToolDefinition, StreamEvent, AgentMessage, PendingToolCall } from '@nexus-ide/shared';
import type { Node } from '@xyflow/react';

// ── Module-level state (persists across unmount/remount) ────────────────────

const agentControllers = new Map<string, AbortController>();

// ── Cancel stream ───────────────────────────────────────────────────────────

export function cancelAgentStream(sessionId: string): void {
  const controller = agentControllers.get(sessionId);
  if (controller) {
    controller.abort();
    agentControllers.delete(sessionId);
  }
  // Also tell main process
  window.nexus.invoke('agent:cancel-stream', sessionId);
  // Transition back to idle
  const store = useAppStore.getState();
  store.transitionAgentStatus(sessionId, 'idle');
}

// ── Send message ────────────────────────────────────────────────────────────

export function sendAgentMessage(sessionId: string, userInput: string): void {
  const store = useAppStore.getState();
  const session = store.agentSessions[sessionId];
  if (!session || !userInput.trim()) return;

  // Create user message and append to store
  const userMessage: AgentMessage = {
    id: nanoid(),
    role: 'user',
    content: userInput.trim(),
    timestamp: Date.now(),
  };
  store.appendAgentMessage(sessionId, userMessage);

  // Build messages array for IPC (include all messages for context)
  const allMessages = [...session.messages, userMessage];
  const ipcMessages = allMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Build tools from connected nodes
  const nodes = store.nodes as Node[];
  const tools = buildToolsFromConnectedNodes(session.connectedNodes, nodes);

  // Transition to streaming
  store.transitionAgentStatus(sessionId, 'streaming');

  // Create abort controller
  const controller = new AbortController();
  agentControllers.set(sessionId, controller);

  // Send via IPC
  window.nexus.invoke(
    'agent:send-message',
    sessionId,
    ipcMessages,
    session.providerId,
    session.modelId,
    session.systemPrompt,
    tools,
  );
}

// ── Stream listener hook ────────────────────────────────────────────────────

export function useAgentStream(sessionId: string): void {
  useEffect(() => {
    if (!sessionId) return;

    const store = useAppStore.getState;

    // Accumulator for tool call args (streamed as deltas)
    const toolArgAccumulators = new Map<string, string>();

    const unsubStream = window.nexus.on('agent:stream', (payload) => {
      if (payload.sessionId !== sessionId) return;

      for (const event of payload.events) {
        switch (event.type) {
          case 'text_delta':
            store().appendStreamingContent(sessionId, event.text);
            break;

          case 'tool_call_start': {
            const pendingToolCall: PendingToolCall = {
              id: event.id,
              name: event.name,
              args: {},
              status: 'pending',
            };
            store().addPendingToolCall(sessionId, pendingToolCall);
            store().transitionAgentStatus(sessionId, 'tool_executing');
            toolArgAccumulators.set(event.id, '');
            break;
          }

          case 'tool_call_delta': {
            const current = toolArgAccumulators.get(event.id) ?? '';
            toolArgAccumulators.set(event.id, current + event.args);
            break;
          }

          case 'tool_call_end': {
            const accumulated = toolArgAccumulators.get(event.id) ?? '{}';
            toolArgAccumulators.delete(event.id);
            try {
              const parsedArgs = JSON.parse(accumulated) as Record<string, unknown>;
              store().updatePendingToolCall(sessionId, event.id, { args: parsedArgs });
            } catch {
              // If JSON parse fails, store raw string as args
              store().updatePendingToolCall(sessionId, event.id, {
                args: { _raw: accumulated },
              });
            }
            break;
          }

          case 'message_end':
            store().finalizeStreamingMessage(sessionId, event.usage);
            store().transitionAgentStatus(sessionId, 'idle');
            agentControllers.delete(sessionId);
            break;

          case 'error':
            store().transitionAgentStatus(sessionId, 'error', {
              error: event.message,
            });
            agentControllers.delete(sessionId);
            break;
        }
      }
    });

    // Tool approval requests
    const unsubToolRequest = window.nexus.on('agent:tool-request', (payload) => {
      if (payload.sessionId !== sessionId) return;
      const { toolCall } = payload;
      store().addPendingToolCall(sessionId, {
        id: toolCall.id,
        name: toolCall.name,
        args: toolCall.args,
        status: 'pending',
      });
      store().transitionAgentStatus(sessionId, 'awaiting_approval');
    });

    return () => {
      unsubStream();
      unsubToolRequest();
    };
  }, [sessionId]);
}

// ── Tool builder ────────────────────────────────────────────────────────────

export function buildToolsFromConnectedNodes(
  connectedNodeIds: string[],
  nodes: Node[],
): ToolDefinition[] {
  const tools: ToolDefinition[] = [];
  const seen = new Set<string>();

  function addTool(tool: ToolDefinition) {
    if (!seen.has(tool.name)) {
      seen.add(tool.name);
      tools.push(tool);
    }
  }

  for (const nodeId of connectedNodeIds) {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) continue;

    switch (node.type) {
      case 'projectCard':
      case 'projectIsolate':
      case 'editor':
        addTool({
          name: 'list_files',
          description: 'List files in a directory',
          inputSchema: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'Directory path to list' },
            },
            required: ['path'],
          },
        });
        addTool({
          name: 'read_file',
          description: 'Read the contents of a file',
          inputSchema: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'File path to read' },
            },
            required: ['path'],
          },
        });
        addTool({
          name: 'write_file',
          description: 'Write content to a file',
          inputSchema: {
            type: 'object',
            properties: {
              path: { type: 'string', description: 'File path to write' },
              content: { type: 'string', description: 'Content to write' },
            },
            required: ['path', 'content'],
          },
        });
        break;

      case 'terminal':
        addTool({
          name: 'read_terminal',
          description: 'Read the current terminal output',
          inputSchema: {
            type: 'object',
            properties: {
              sessionId: { type: 'string', description: 'Terminal session ID' },
            },
            required: ['sessionId'],
          },
        });
        addTool({
          name: 'execute_command',
          description: 'Execute a command in the terminal',
          inputSchema: {
            type: 'object',
            properties: {
              command: { type: 'string', description: 'Command to execute' },
              sessionId: { type: 'string', description: 'Terminal session ID' },
            },
            required: ['command'],
          },
        });
        break;
    }
  }

  return tools;
}
