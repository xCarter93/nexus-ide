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
import { toast } from 'sonner';
import { useAppStore } from '@renderer/stores';
import type { ToolDefinition, StreamEvent, AgentMessage, AgentChangedFile, PendingToolCall } from '@nexus-ide/shared';
import type { Node, Edge } from '@xyflow/react';

// ── Module-level state (persists across unmount/remount) ────────────────────

const agentControllers = new Map<string, AbortController>();

// ── MCP tool refresh ─────────────────────────────────────────────────────────

/**
 * Fetch current MCP tool definitions from the main process.
 * Returns ToolDefinition[] formatted for use in agent tool lists.
 */
export async function refreshToolDefinitions(): Promise<ToolDefinition[]> {
  try {
    const mcpTools = await window.nexus.invoke('mcp:get-tools');
    return mcpTools.map((tool) => ({
      name: `${tool.serverId}__${tool.name}`,
      description: `[${tool.serverName}] ${tool.description ?? tool.name}`,
      inputSchema: tool.inputSchema,
    }));
  } catch (err) {
    console.warn('[useAgent] Failed to refresh MCP tool definitions:', err);
    return [];
  }
}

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

export function sendAgentMessage(sessionId: string, userInput: string, opts?: { skipAppend?: boolean }): void {
  const store = useAppStore.getState();
  const session = store.agentSessions[sessionId];
  if (!session || !userInput.trim()) return;

  // ── Plan mode: approved plan triggers execution ────────────────────────
  if (session.activePlan?.status === 'approved') {
    store.updatePlanStatus(sessionId, 'executing');
    const planExecutionMessage = `Execute the approved plan. Here is the plan:\n\n${session.activePlan.content}`;
    _sendRawMessage(sessionId, planExecutionMessage, { skipAppend: false, forceTools: true });
    return;
  }

  let allMessages: AgentMessage[];

  if (opts?.skipAppend) {
    // Message already in store (e.g., edit-and-resend flow)
    allMessages = session.messages;
  } else {
    // Create user message and append to store
    const userMessage: AgentMessage = {
      id: nanoid(),
      role: 'user',
      content: userInput.trim(),
      timestamp: Date.now(),
    };
    store.appendAgentMessage(sessionId, userMessage);

    // Persist session + user message to SQLite (session must exist before messages due to FK)
    window.nexus.invoke('agent:save-session', {
      id: session.id,
      providerId: session.providerId,
      modelId: session.modelId,
      title: session.title,
      status: session.status,
      projectId: session.projectId,
      canvasNodeId: session.canvasNodeId,
      createdAt: session.createdAt,
      updatedAt: session.updatedAt,
    }).then(() => {
      window.nexus.invoke('agent:save-message', sessionId, userMessage);
    });

    allMessages = [...session.messages, userMessage];
  }

  // ── Plan mode: generate plan instead of executing tools ────────────────
  const isPlanModeActive = session.planMode && !session.activePlan;
  const planModeSystemPrefix = isPlanModeActive
    ? `IMPORTANT: You are in PLAN MODE. Instead of making changes directly, generate a structured plan as a numbered markdown list. Each step should describe what file to modify and what change to make. Format your response as:\n\n## Plan\n1. [Step description]\n2. [Step description]\n...\n\nDo NOT execute any tools. Only output the plan for user review.\n\n`
    : '';

  const ipcMessages = allMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  // Derive connected nodes from canvas edges (session.connectedNodes is not auto-populated)
  const nodes = store.nodes as Node[];
  const edges = store.edges as Edge[];

  // Find the agent's canvas node by matching sessionId in node data
  const agentNode = nodes.find(
    (n) => n.type === 'agent' && String((n.data as Record<string, unknown>).sessionId ?? '') === sessionId,
  );
  const agentNodeId = agentNode?.id;

  // Get IDs of nodes connected to this agent via edges (either direction)
  const connectedNodeIds = agentNodeId
    ? edges
        .filter((e) => e.source === agentNodeId || e.target === agentNodeId)
        .map((e) => (e.source === agentNodeId ? e.target : e.source))
    : [];

  // In plan mode, disable tools so agent only generates text
  const tools = isPlanModeActive ? [] : buildToolsFromConnectedNodes(connectedNodeIds, nodes);
  let connectedNodeContexts = buildConnectedNodeContexts(connectedNodeIds, nodes, edges);

  // IDE-mode fallback: if no canvas node exists but session has a projectId,
  // inject the project root directly so IDE-launched agents have project context
  if (Object.keys(connectedNodeContexts.projectRoots).length === 0 && session.projectId) {
    const project = store.openProjects.find((p) => p.id === session.projectId);
    if (project?.rootPath) {
      connectedNodeContexts = {
        ...connectedNodeContexts,
        projectRoots: { ['ide-project']: project.rootPath },
      };
      // Also provide tools if not in plan mode
      if (!isPlanModeActive && tools.length === 0) {
        tools.push(...buildToolsForProjectId(session.projectId));
      }
    }
  }

  console.log('[useAgent] connected nodes:', connectedNodeIds, 'tools:', tools.map(t => t.name), 'contexts:', connectedNodeContexts, 'planMode:', isPlanModeActive);

  // Transition to streaming
  store.transitionAgentStatus(sessionId, 'streaming');

  // Create abort controller
  const controller = new AbortController();
  agentControllers.set(sessionId, controller);

  // Send via IPC with connected node context for tool scoping
  const systemPrompt = planModeSystemPrefix + session.systemPrompt;
  window.nexus.invoke(
    'agent:send-message',
    sessionId,
    ipcMessages,
    session.providerId,
    session.modelId,
    systemPrompt,
    tools,
    connectedNodeContexts,
  );
}

/**
 * Internal helper for sending a raw message to the agent loop.
 * Used by plan mode execution to bypass normal plan mode guards.
 */
function _sendRawMessage(
  sessionId: string,
  content: string,
  opts: { skipAppend: boolean; forceTools: boolean },
): void {
  const store = useAppStore.getState();
  const session = store.agentSessions[sessionId];
  if (!session) return;

  const userMessage: AgentMessage = {
    id: nanoid(),
    role: 'user',
    content,
    timestamp: Date.now(),
  };
  store.appendAgentMessage(sessionId, userMessage);

  // Re-read state after mutation — Zustand creates a new state object on each update,
  // so the `store` snapshot above is stale after appendAgentMessage.
  const allMessages = [...useAppStore.getState().agentSessions[sessionId].messages];
  const ipcMessages = allMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const nodes = store.nodes as Node[];
  const edges = store.edges as Edge[];
  const agentNode = nodes.find(
    (n) => n.type === 'agent' && String((n.data as Record<string, unknown>).sessionId ?? '') === sessionId,
  );
  const agentNodeId = agentNode?.id;
  const connectedNodeIds = agentNodeId
    ? edges
        .filter((e) => e.source === agentNodeId || e.target === agentNodeId)
        .map((e) => (e.source === agentNodeId ? e.target : e.source))
    : [];

  const tools = opts.forceTools ? buildToolsFromConnectedNodes(connectedNodeIds, nodes) : [];
  let connectedNodeContexts = buildConnectedNodeContexts(connectedNodeIds, nodes, edges);

  // IDE-mode fallback: same as sendAgentMessage
  if (Object.keys(connectedNodeContexts.projectRoots).length === 0 && session.projectId) {
    const project = store.openProjects.find((p) => p.id === session.projectId);
    if (project?.rootPath) {
      connectedNodeContexts = {
        ...connectedNodeContexts,
        projectRoots: { ['ide-project']: project.rootPath },
      };
      if (opts.forceTools && tools.length === 0) {
        tools.push(...buildToolsForProjectId(session.projectId));
      }
    }
  }

  store.transitionAgentStatus(sessionId, 'streaming');
  const controller = new AbortController();
  agentControllers.set(sessionId, controller);

  window.nexus.invoke(
    'agent:send-message',
    sessionId,
    ipcMessages,
    session.providerId,
    session.modelId,
    session.systemPrompt,
    tools,
    connectedNodeContexts,
  );
}

// ── Renderer-side changed file computation ────────────────────────────────

function computeChangedFiles(messages: AgentMessage[]): AgentChangedFile[] {
  const fileMap = new Map<string, AgentChangedFile>();
  for (const msg of messages) {
    if (!msg.toolName || !msg.toolArgs) continue;
    let args: Record<string, unknown>;
    try {
      args = JSON.parse(msg.toolArgs);
    } catch {
      continue;
    }
    const filePath = (args.file_path ?? args.filePath ?? args.path ?? '') as string;
    if (!filePath) continue;
    const displayPath = filePath.split('/').pop() || filePath;

    if (msg.toolName === 'write_file' || msg.toolName === 'create_file') {
      const content = (args.content ?? '') as string;
      const lines = content.split('\n').length;
      const existing = fileMap.get(filePath);
      if (existing) {
        existing.linesAdded += lines;
        existing.changeType = 'modified';
      } else {
        fileMap.set(filePath, { path: filePath, displayPath, changeType: 'added', linesAdded: lines, linesRemoved: 0 });
      }
    } else if (msg.toolName === 'edit_file') {
      const oldContent = (args.old_str ?? args.oldText ?? '') as string;
      const newContent = (args.new_str ?? args.newText ?? '') as string;
      const removed = oldContent ? oldContent.split('\n').length : 0;
      const added = newContent ? newContent.split('\n').length : 0;
      const existing = fileMap.get(filePath);
      if (existing) {
        existing.linesAdded += added;
        existing.linesRemoved += removed;
        existing.changeType = 'modified';
      } else {
        fileMap.set(filePath, { path: filePath, displayPath, changeType: 'modified', linesAdded: added, linesRemoved: removed });
      }
    } else if (msg.toolName === 'delete_file') {
      fileMap.set(filePath, { path: filePath, displayPath, changeType: 'deleted', linesAdded: 0, linesRemoved: 0 });
    }
  }
  return Array.from(fileMap.values());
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

          case 'message_end': {
            store().finalizeStreamingMessage(sessionId, event.usage);
            store().transitionAgentStatus(sessionId, 'idle');
            agentControllers.delete(sessionId);

            // Update token counts if metadata is available
            if (event.usage) {
              store().updateTokenCounts(
                sessionId,
                event.usage.inputTokens ?? 0,
                event.usage.outputTokens ?? 0
              );
            }

            // Persist the finalized assistant message to SQLite
            const finalSession = store().agentSessions[sessionId];
            if (finalSession && finalSession.messages.length > 0) {
              const lastMsg = finalSession.messages[finalSession.messages.length - 1];
              if (lastMsg.role === 'assistant') {
                window.nexus.invoke('agent:save-message', sessionId, lastMsg);
              }

              // Plan mode: capture assistant response as plan for approval
              if (finalSession.planMode && !finalSession.activePlan && lastMsg.role === 'assistant') {
                store().setActivePlan(sessionId, {
                  id: nanoid(),
                  content: lastMsg.content,
                  status: 'pending',
                });
              }

              // Plan mode: mark plan as completed after execution finishes
              if (finalSession.activePlan?.status === 'executing') {
                store().updatePlanStatus(sessionId, 'completed');
              }

              // Compute and update changed files from tool call messages
              const files = computeChangedFiles(finalSession.messages);
              store().updateChangedFiles(sessionId, files);
            }

            // Process queued messages now that agent is idle
            setTimeout(() => processQueue(sessionId), 0);
            break;
          }

          case 'message_metadata': {
            const { metadata } = event;
            if (metadata.inputTokens && metadata.outputTokens) {
              store().updateTokenCounts(
                sessionId,
                metadata.inputTokens,
                metadata.outputTokens
              );
            }
            break;
          }

          case 'retry_notification': {
            // Retry in progress -- transition back to streaming, clear error
            store().transitionAgentStatus(sessionId, 'streaming', {
              error: undefined,
            });
            break;
          }

          case 'thinking_delta': {
            // Extended thinking content -- append to streaming content
            store().appendStreamingContent(sessionId, event.content);
            break;
          }

          case 'session_init':
          case 'tool_input_start':
          case 'tool_input_delta':
            // Future use -- no-op for now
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

    // Agent status updates (tool execution, etc.)
    const unsubStatus = window.nexus.on('agent:status', (payload) => {
      if (payload.sessionId !== sessionId) return;
      const status = payload.status as import('@nexus-ide/shared').AgentStatus;

      // Clear intermediate streaming text when entering tool_executing
      // (discards filler like "Let me look at your files...")
      if (status === 'tool_executing') {
        store().appendStreamingContent(sessionId, ''); // no-op but triggers re-eval
        // Clear by setting streamingContent directly
        const session = store().agentSessions[sessionId];
        if (session && session.streamingContent) {
          // Use a workaround: transition clears isStreaming, and we manually clear content
          useAppStore.setState((s) => {
            const sess = s.agentSessions[sessionId];
            if (!sess) return {};
            return {
              agentSessions: {
                ...s.agentSessions,
                [sessionId]: { ...sess, streamingContent: '' },
              },
            };
          });
        }
      }

      store().transitionAgentStatus(sessionId, status, payload.error ? { error: payload.error } : undefined);
    });

    // Worktree creation notifications
    const unsubWorktree = window.nexus.on('agent:worktree-created', (payload) => {
      if (payload.sessionId !== sessionId) return;
      store().updateAgentSession(sessionId, {} as never); // trigger re-render
      // Set worktreeBranch on the session
      useAppStore.setState((s) => {
        const sess = s.agentSessions[sessionId];
        if (!sess) return {};
        return {
          agentSessions: {
            ...s.agentSessions,
            [sessionId]: { ...sess, worktreeBranch: payload.branchName },
          },
        };
      });
    });

    return () => {
      unsubStream();
      unsubToolRequest();
      unsubStatus();
      unsubWorktree();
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

/**
 * Build file tools for a session that has a projectId but no canvas node.
 * Used by IDE-mode agents that don't have canvas edges for context.
 */
function buildToolsForProjectId(_projectId: string): ToolDefinition[] {
  return [
    {
      name: 'list_files',
      description: 'List files in a directory',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Directory path to list' },
        },
        required: ['path'],
      },
    },
    {
      name: 'read_file',
      description: 'Read the contents of a file',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'File path to read' },
        },
        required: ['path'],
      },
    },
    {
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
    },
  ];
}

// ── Hydration & persistence ───────────────────────────────────────────────

/**
 * Hydrate agent sessions from SQLite on app startup.
 * Loads session metadata (without messages) to avoid loading large chat histories eagerly.
 * Messages are lazy-loaded when a session is opened.
 */
export async function hydrateAgentSessions(): Promise<void> {
  try {
    const sessions = await window.nexus.invoke('agent:list-sessions');
    const store = useAppStore.getState();

    for (const meta of sessions) {
      // Skip if session already exists in store (e.g., created during this app session)
      if (store.agentSessions[meta.id]) continue;

      // Add session shell to store (messages empty, will lazy-load)
      store.createAgentSession({
        providerId: meta.providerId,
        modelId: meta.modelId,
        projectId: meta.projectId,
        nodeId: meta.canvasNodeId,
      });

      // Overwrite the auto-generated ID with the persisted one
      // by removing the auto-created and manually inserting
      const autoSessions = useAppStore.getState().agentSessions;
      const autoKeys = Object.keys(autoSessions);
      const lastKey = autoKeys[autoKeys.length - 1];
      if (lastKey && lastKey !== meta.id) {
        const autoSession = autoSessions[lastKey];
        useAppStore.setState((s) => {
          const { [lastKey]: _, ...rest } = s.agentSessions;
          return {
            agentSessions: {
              ...rest,
              [meta.id]: {
                ...autoSession,
                id: meta.id,
                title: meta.title,
                status: 'idle',
                createdAt: meta.createdAt,
                updatedAt: meta.updatedAt,
              },
            },
          };
        });
      }
    }
  } catch (err) {
    console.error('[useAgent] Failed to hydrate agent sessions:', err);
  }
}

/**
 * Lazy-load messages for a session from SQLite.
 * Call this when a session tab is opened and messages haven't been loaded yet.
 */
export async function loadSessionMessages(sessionId: string): Promise<void> {
  try {
    const session = useAppStore.getState().agentSessions[sessionId];
    if (!session) return;

    // Only load if messages are empty and session is older than 1s (not freshly created)
    if (session.messages.length > 0 || session.createdAt > Date.now() - 1000) return;

    const messages = await window.nexus.invoke('agent:load-messages', sessionId);
    if (messages.length === 0) return;

    // Batch-append all loaded messages
    const store = useAppStore.getState();
    for (const msg of messages) {
      store.appendAgentMessage(sessionId, msg);
    }
  } catch (err) {
    console.error('[useAgent] Failed to load session messages:', err);
  }
}

// ── Connected node context builder ───────────────────────────────────────

/**
 * Build context info from connected nodes to pass to main process for ToolContext.
 * Extracts project roots and terminal session IDs from connected canvas nodes.
 */
export function buildConnectedNodeContexts(
  connectedNodeIds: string[],
  nodes: Node[],
  _edges: Edge[],
): { projectRoots: Record<string, string>; terminalSessionIds: string[] } {
  const projectRoots: Record<string, string> = {};
  const terminalSessionIds: string[] = [];

  // Look up rootPath from the project store since node.data only has projectId
  const openProjects = useAppStore.getState().openProjects;

  function getRootPathForProjectId(projectId: string): string | undefined {
    const project = openProjects.find((p) => p.id === projectId);
    return project?.rootPath;
  }

  for (const nodeId of connectedNodeIds) {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) continue;

    switch (node.type) {
      case 'projectCard':
      case 'projectIsolate': {
        const projectId = (node.data as Record<string, unknown>).projectId as string | undefined;
        if (projectId) {
          const rootPath = getRootPathForProjectId(projectId);
          if (rootPath) {
            projectRoots[nodeId] = rootPath;
          }
        }
        break;
      }

      case 'editor': {
        const projectId = (node.data as Record<string, unknown>).projectId as string | undefined;
        if (projectId) {
          const rootPath = getRootPathForProjectId(projectId);
          if (rootPath) {
            projectRoots[nodeId] = rootPath;
          }
        }
        break;
      }

      case 'terminal': {
        const sessionId = (node.data as Record<string, unknown>).sessionId as string | undefined;
        if (sessionId) {
          terminalSessionIds.push(sessionId);
        }
        break;
      }
    }
  }

  return { projectRoots, terminalSessionIds };
}

// ── Queue processing ────────────────────────────────────────────────────

/**
 * Process the next queued message for a session if the agent is idle.
 * Called whenever status transitions to 'idle'.
 */
export function processQueue(sessionId: string): void {
  const store = useAppStore.getState();
  const session = store.agentSessions[sessionId];
  if (!session || session.status !== 'idle' || session.messageQueue.length === 0) return;

  const item = store.dequeueMessage(sessionId);
  if (item) {
    sendAgentMessage(sessionId, item.text);
  }
}

// ── Fork helper ─────────────────────────────────────────────────────────

/**
 * Fork a conversation from a specific message index into a new session.
 * Switches sidebar to the new session and shows a toast.
 */
export function forkConversation(sessionId: string, atMessageIndex: number): void {
  const store = useAppStore.getState();
  const newSessionId = store.forkSession(sessionId, atMessageIndex);
  if (newSessionId) {
    store.setSidebarActiveAgentId(newSessionId);
    toast.success('Conversation forked');
  }
}

// ── Edit helper ─────────────────────────────────────────────────────────

/**
 * Edit a user message and re-send the conversation from that point.
 * Preserves old messages after the edit point in previousAttempt.
 */
export function editAndResendMessage(
  sessionId: string,
  messageIndex: number,
  newText: string,
): void {
  const store = useAppStore.getState();
  store.editAndResend(sessionId, messageIndex, newText);
  // Re-send -- message already in store from editAndResend, skip appending
  sendAgentMessage(sessionId, newText, { skipAppend: true });
}

// ── Plan mode helpers ────────────────────────────────────────────────────

/**
 * Execute an approved plan by sending the plan content to the agent with tools enabled.
 * Called from PlanModeCard when user clicks "Approve Plan".
 */
export function executePlan(sessionId: string): void {
  const store = useAppStore.getState();
  const session = store.agentSessions[sessionId];
  if (!session || !session.activePlan) return;

  store.updatePlanStatus(sessionId, 'approved');

  // Small delay to let status update propagate, then trigger execution
  setTimeout(() => {
    const updated = useAppStore.getState().agentSessions[sessionId];
    if (updated?.activePlan?.status === 'approved') {
      store.updatePlanStatus(sessionId, 'executing');
      const planContent = updated.activePlan.content;
      _sendRawMessage(sessionId, `Execute the approved plan. Here is the plan:\n\n${planContent}`, {
        skipAppend: false,
        forceTools: true,
      });
    }
  }, 0);
}
