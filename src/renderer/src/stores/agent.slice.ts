import { type StateCreator } from 'zustand';
import { nanoid } from 'nanoid';
import type { AppStore } from './index';
import type {
  AgentSession,
  AgentMessage,
  AgentStatus,
  AgentMode,
  AgentChangedFile,
  PendingToolCall,
  PendingDiff,
  QueueItem,
} from '@nexus-ide/shared';

export interface AgentSlice {
  // State
  agentSessions: Record<string, AgentSession>;
  sidebarActiveAgentId: string | null;
  agentSidebarVisible: boolean;
  activeDiffTabs: { sessionId: string; diffId: string }[];
  worktreeMergeSessionId: string | null;

  // Actions
  createAgentSession: (config: {
    providerId: string;
    modelId: string;
    systemPrompt?: string;
    nodeId?: string;
    projectId?: string;
  }) => string;
  removeAgentSession: (id: string) => void;
  setAgentSidebarVisible: (visible: boolean) => void;
  setSidebarActiveAgentId: (id: string | null) => void;
  appendAgentMessage: (sessionId: string, message: AgentMessage) => void;
  appendStreamingContent: (sessionId: string, text: string) => void;
  finalizeStreamingMessage: (
    sessionId: string,
    usage?: { inputTokens: number; outputTokens: number }
  ) => void;
  transitionAgentStatus: (
    sessionId: string,
    to: AgentStatus,
    meta?: { error?: string }
  ) => void;
  addPendingToolCall: (sessionId: string, toolCall: PendingToolCall) => void;
  updatePendingToolCall: (
    sessionId: string,
    toolCallId: string,
    update: Partial<PendingToolCall>
  ) => void;
  addPendingDiff: (sessionId: string, diff: PendingDiff) => void;
  updatePendingDiff: (
    sessionId: string,
    diffId: string,
    update: Partial<PendingDiff>
  ) => void;
  openDiffTab: (sessionId: string, diffId: string) => void;
  closeDiffTab: (diffId: string) => void;
  updateConnectedNodes: (sessionId: string, nodeIds: string[]) => void;
  updateAgentTitle: (sessionId: string, title: string) => void;
  updateAgentModel: (
    sessionId: string,
    providerId: string,
    modelId: string
  ) => void;
  updateAgentSession: (
    sessionId: string,
    update: Partial<Pick<AgentSession, 'systemPrompt' | 'title' | 'projectId' | 'canvasNodeId'>>
  ) => void;

  // Queue actions
  enqueueMessage: (sessionId: string, text: string) => void;
  dequeueMessage: (sessionId: string) => QueueItem | undefined;
  cancelQueueItem: (sessionId: string, itemId: string) => void;

  // Fork actions
  forkSession: (fromSessionId: string, atMessageIndex: number) => string;

  // Edit actions
  editAndResend: (sessionId: string, messageIndex: number, newText: string) => void;

  // Worktree merge actions
  showWorktreeMerge: (sessionId: string) => void;
  hideWorktreeMerge: () => void;

  // Changed files / token / mode actions
  updateChangedFiles: (sessionId: string, files: AgentChangedFile[]) => void;
  updateTokenCounts: (sessionId: string, inputTokens: number, outputTokens: number) => void;
  setSessionMode: (sessionId: string, mode: AgentMode) => void;

  // Rollback actions
  rollbackToMessage: (sessionId: string, messageId: string) => AgentMessage[];
  restoreMessages: (sessionId: string, messages: AgentMessage[]) => void;

  // Plan mode actions
  togglePlanMode: (sessionId: string) => void;
  updatePlanStatus: (sessionId: string, status: 'pending' | 'approved' | 'rejected' | 'executing' | 'completed') => void;
  setActivePlan: (sessionId: string, plan: { id: string; content: string; status: 'pending' }) => void;
}

export const createAgentSlice: StateCreator<AppStore, [], [], AgentSlice> = (set, get) => ({
  agentSessions: {},
  sidebarActiveAgentId: null,
  agentSidebarVisible: false,
  activeDiffTabs: [],
  worktreeMergeSessionId: null,

  createAgentSession: (config) => {
    const sessionId = nanoid();
    const now = Date.now();
    const session: AgentSession = {
      id: sessionId,
      providerId: config.providerId,
      modelId: config.modelId,
      systemPrompt: config.systemPrompt ?? '',
      messages: [],
      isStreaming: false,
      streamingContent: '',
      pendingToolCalls: [],
      pendingDiffs: [],
      status: 'idle',
      connectedNodes: [],
      title: 'New Chat',
      projectId: config.projectId,
      canvasNodeId: config.nodeId,
      createdAt: now,
      updatedAt: now,
      messageQueue: [],
      planMode: false,
      mode: 'agent',
      totalInputTokens: 0,
      totalOutputTokens: 0,
      changedFiles: [],
    };
    set((state) => ({
      agentSessions: { ...state.agentSessions, [sessionId]: session },
    }));
    return sessionId;
  },

  removeAgentSession: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.agentSessions;
      return {
        agentSessions: rest,
        sidebarActiveAgentId:
          state.sidebarActiveAgentId === id ? null : state.sidebarActiveAgentId,
      };
    }),

  setAgentSidebarVisible: (visible) => set({ agentSidebarVisible: visible }),

  setSidebarActiveAgentId: (id) => set({ sidebarActiveAgentId: id }),

  appendAgentMessage: (sessionId, message) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messages: [...session.messages, message],
            updatedAt: Date.now(),
          },
        },
      };
    }),

  appendStreamingContent: (sessionId, text) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            streamingContent: session.streamingContent + text,
          },
        },
      };
    }),

  finalizeStreamingMessage: (sessionId, usage) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};

      // Don't create empty assistant messages (e.g. tool-only responses)
      if (!session.streamingContent.trim()) {
        return {
          agentSessions: {
            ...state.agentSessions,
            [sessionId]: {
              ...session,
              streamingContent: '',
              isStreaming: false,
              updatedAt: Date.now(),
            },
          },
        };
      }

      const assistantMessage: AgentMessage = {
        id: nanoid(),
        role: 'assistant',
        content: session.streamingContent,
        tokenCount: usage?.outputTokens,
        timestamp: Date.now(),
      };
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messages: [...session.messages, assistantMessage],
            streamingContent: '',
            isStreaming: false,
            updatedAt: Date.now(),
          },
        },
      };
    }),

  transitionAgentStatus: (sessionId, to, meta) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            status: to,
            isStreaming: to === 'streaming',
            error: meta?.error ?? session.error,
            updatedAt: Date.now(),
          },
        },
      };
    }),

  addPendingToolCall: (sessionId, toolCall) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            pendingToolCalls: [...session.pendingToolCalls, toolCall],
            updatedAt: Date.now(),
          },
        },
      };
    }),

  updatePendingToolCall: (sessionId, toolCallId, update) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            pendingToolCalls: session.pendingToolCalls.map((tc) =>
              tc.id === toolCallId ? { ...tc, ...update } : tc
            ),
            updatedAt: Date.now(),
          },
        },
      };
    }),

  addPendingDiff: (sessionId, diff) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            pendingDiffs: [...session.pendingDiffs, diff],
            updatedAt: Date.now(),
          },
        },
      };
    }),

  updatePendingDiff: (sessionId, diffId, update) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            pendingDiffs: session.pendingDiffs.map((d) =>
              d.id === diffId ? { ...d, ...update } : d
            ),
            updatedAt: Date.now(),
          },
        },
      };
    }),

  openDiffTab: (sessionId, diffId) =>
    set((state) => {
      // Avoid duplicates
      if (state.activeDiffTabs.some((t) => t.diffId === diffId)) return {};
      return {
        activeDiffTabs: [...state.activeDiffTabs, { sessionId, diffId }],
      };
    }),

  closeDiffTab: (diffId) =>
    set((state) => ({
      activeDiffTabs: state.activeDiffTabs.filter((t) => t.diffId !== diffId),
    })),

  updateConnectedNodes: (sessionId, nodeIds) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            connectedNodes: nodeIds,
            updatedAt: Date.now(),
          },
        },
      };
    }),

  updateAgentTitle: (sessionId, title) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, title, updatedAt: Date.now() },
        },
      };
    }),

  updateAgentModel: (sessionId, providerId, modelId) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, providerId, modelId, updatedAt: Date.now() },
        },
      };
    }),

  updateAgentSession: (sessionId, update) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, ...update, updatedAt: Date.now() },
        },
      };
    }),

  // ── Queue actions ──────────────────────────────────────────────────────

  enqueueMessage: (sessionId, text) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      const item: QueueItem = { id: nanoid(), text, timestamp: Date.now() };
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messageQueue: [...session.messageQueue, item],
            updatedAt: Date.now(),
          },
        },
      };
    }),

  dequeueMessage: (sessionId) => {
    let item: QueueItem | undefined;
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session || session.messageQueue.length === 0) return {};
      item = session.messageQueue[0];
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messageQueue: session.messageQueue.slice(1),
            updatedAt: Date.now(),
          },
        },
      };
    });
    return item;
  },

  cancelQueueItem: (sessionId, itemId) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messageQueue: session.messageQueue.filter((q) => q.id !== itemId),
            updatedAt: Date.now(),
          },
        },
      };
    }),

  // ── Fork action ────────────────────────────────────────────────────────

  forkSession: (fromSessionId, atMessageIndex) => {
    const source = get().agentSessions[fromSessionId];
    if (!source) return '';

    const newSessionId = get().createAgentSession({
      providerId: source.providerId,
      modelId: source.modelId,
      systemPrompt: source.systemPrompt,
      projectId: source.projectId,
    });

    // Copy messages up to and including the fork point
    const forkedMessages = source.messages.slice(0, atMessageIndex + 1);

    set((s) => {
      const newSession = s.agentSessions[newSessionId];
      if (!newSession) return {};
      return {
        agentSessions: {
          ...s.agentSessions,
          [newSessionId]: {
            ...newSession,
            messages: forkedMessages,
            forkedFromSessionId: fromSessionId,
            forkedAtMessageIndex: atMessageIndex,
            title: `Fork of ${source.title}`,
            updatedAt: Date.now(),
          },
        },
      };
    });

    return newSessionId;
  },

  // ── Edit action ────────────────────────────────────────────────────────

  editAndResend: (sessionId, messageIndex, newText) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};

      // Preserve messages after the edit point as previous attempt
      const oldTail = session.messages.slice(messageIndex);

      // Slice messages before the edit point
      const kept = session.messages.slice(0, messageIndex);

      // Create updated user message
      const updatedMessage: AgentMessage = {
        ...session.messages[messageIndex],
        content: newText,
        timestamp: Date.now(),
      };

      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messages: [...kept, updatedMessage],
            previousAttempt: oldTail,
            status: 'idle' as const,
            updatedAt: Date.now(),
          },
        },
      };
    }),

  // ── Worktree merge actions ───────────────────────────────────────────

  showWorktreeMerge: (sessionId) => set({ worktreeMergeSessionId: sessionId }),
  hideWorktreeMerge: () => set({ worktreeMergeSessionId: null }),

  // ── Changed files / token / mode actions ─────────────────────────────

  updateChangedFiles: (sessionId, files) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, changedFiles: files, updatedAt: Date.now() },
        },
      };
    }),

  updateTokenCounts: (sessionId, inputTokens, outputTokens) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            totalInputTokens: (session.totalInputTokens ?? 0) + inputTokens,
            totalOutputTokens: (session.totalOutputTokens ?? 0) + outputTokens,
            updatedAt: Date.now(),
          },
        },
      };
    }),

  setSessionMode: (sessionId, mode) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, mode, updatedAt: Date.now() },
        },
      };
    }),

  // ── Rollback actions ─────────────────────────────────────────────────

  rollbackToMessage: (sessionId, messageId) => {
    const session = get().agentSessions[sessionId];
    if (!session) return [];
    const messageIndex = session.messages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1) return [];
    const removedMessages = session.messages.slice(messageIndex + 1);
    const truncatedMessages = session.messages.slice(0, messageIndex + 1);
    // Optimistic truncation
    set((state) => ({
      agentSessions: {
        ...state.agentSessions,
        [sessionId]: {
          ...state.agentSessions[sessionId],
          messages: truncatedMessages,
          updatedAt: Date.now(),
        },
      },
    }));
    // Background IPC (fire-and-forget for instant UX)
    window.nexus.invoke('agent:rollback-to-checkpoint', sessionId, messageId).catch((err: unknown) => {
      console.error('[agent] Rollback IPC failed:', err);
    });
    return removedMessages;
  },

  restoreMessages: (sessionId, messagesToRestore) => {
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            messages: [...session.messages, ...messagesToRestore],
            updatedAt: Date.now(),
          },
        },
      };
    });
  },

  // ── Plan mode actions ──────────────────────────────────────────────────

  togglePlanMode: (sessionId) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            planMode: !session.planMode,
            updatedAt: Date.now(),
          },
        },
      };
    }),

  updatePlanStatus: (sessionId, status) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session || !session.activePlan) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            activePlan: { ...session.activePlan, status },
            updatedAt: Date.now(),
          },
        },
      };
    }),

  setActivePlan: (sessionId, plan) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: {
            ...session,
            activePlan: plan,
            updatedAt: Date.now(),
          },
        },
      };
    }),
});
