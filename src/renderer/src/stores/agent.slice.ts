import { type StateCreator } from 'zustand';
import { nanoid } from 'nanoid';
import type { AppStore } from './index';
import type {
  AgentSession,
  AgentMessage,
  AgentStatus,
  PendingToolCall,
  PendingDiff,
} from '@nexus-ide/shared';

export interface AgentSlice {
  // State
  agentSessions: Record<string, AgentSession>;
  sidebarActiveAgentId: string | null;
  agentSidebarVisible: boolean;
  activeDiffTabs: { sessionId: string; diffId: string }[];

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
    update: Partial<Pick<AgentSession, 'systemPrompt' | 'title' | 'projectId'>>
  ) => void;
}

export const createAgentSlice: StateCreator<AppStore, [], [], AgentSlice> = (set) => ({
  agentSessions: {},
  sidebarActiveAgentId: null,
  agentSidebarVisible: false,
  activeDiffTabs: [],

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
});
