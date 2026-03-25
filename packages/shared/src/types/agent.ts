// Agent status (finite state machine states)
export type AgentStatus = 'idle' | 'streaming' | 'tool_executing' | 'awaiting_approval' | 'error' | 'queued';

// Queue item for stacking prompts while agent is busy
export interface QueueItem {
  id: string;
  text: string;
  timestamp: number;
}

// Chat message (normalized across providers)
export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'tool_result';
  content: string;
  toolCallId?: string;
  // Tool use blocks from assistant response (needed for multi-turn tool use)
  toolUse?: { id: string; name: string; input: Record<string, unknown> }[];
}

// Tool definition (JSON Schema-based, provider-agnostic)
export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

// Chat request (sent to provider adapter)
export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  systemPrompt?: string;
  tools?: ToolDefinition[];
  maxTokens?: number;
}

// Normalized stream events sent over IPC
export type StreamEvent =
  | { type: 'text_delta'; text: string }
  | { type: 'tool_call_start'; id: string; name: string }
  | { type: 'tool_call_delta'; id: string; args: string }
  | { type: 'tool_call_end'; id: string }
  | { type: 'message_end'; usage: { inputTokens: number; outputTokens: number } }
  | { type: 'error'; message: string; retryable: boolean };

// Agent message (stored in Zustand + SQLite)
export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool_result';
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolArgs?: string; // JSON string
  tokenCount?: number;
  timestamp: number;
}

// Pending diff for file write review
export interface PendingDiff {
  id: string;
  filePath: string;
  original: string;
  modified: string;
  status: 'pending' | 'accepted' | 'rejected';
}

// Pending tool call awaiting approval
export interface PendingToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  result?: string;
}

// Agent session (full state)
export interface AgentSession {
  id: string;
  providerId: string;
  modelId: string;
  systemPrompt: string;
  messages: AgentMessage[];
  isStreaming: boolean;
  streamingContent: string;
  pendingToolCalls: PendingToolCall[];
  pendingDiffs: PendingDiff[];
  status: AgentStatus;
  error?: string;
  connectedNodes: string[];
  title: string;
  projectId?: string;
  canvasNodeId?: string;
  createdAt: number;
  updatedAt: number;
  // Queue & fork extensions
  messageQueue: QueueItem[];
  forkedFromSessionId?: string;
  forkedAtMessageIndex?: number;
  previousAttempt?: AgentMessage[]; // messages from before an edit, preserved for display
  // Worktree isolation
  worktreePath?: string;      // path to agent's git worktree (if created)
  worktreeBranch?: string;    // branch name for worktree (e.g. nexus/agent-{sessionId})

  // Plan mode
  planMode: boolean;
  activePlan?: {
    id: string;
    content: string; // markdown plan text
    status: 'pending' | 'approved' | 'rejected' | 'executing' | 'completed';
  };
}

// Model info for model picker
export interface ModelInfo {
  id: string;
  name: string;
  providerId: string;
  contextWindow: number;
  maxOutput: number;
  supportsTools: boolean;
}

// Agent session metadata (for list view, no messages)
export interface AgentSessionMeta {
  id: string;
  providerId: string;
  modelId: string;
  title: string;
  status: AgentStatus;
  projectId?: string;
  canvasNodeId?: string;
  createdAt: number;
  updatedAt: number;
}
