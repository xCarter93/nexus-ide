import { type StateCreator } from 'zustand';
import type { AppStore } from './index';

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface AgentSession {
  id: string;
  modelId: string;
  messages: AgentMessage[];
  isStreaming: boolean;
}

export interface AgentSlice {
  agentSessions: Record<string, AgentSession>;
  activeAgentId: string | null;

  addAgentSession: (session: AgentSession) => void;
  removeAgentSession: (id: string) => void;
  setActiveAgent: (id: string | null) => void;
  appendMessage: (sessionId: string, message: AgentMessage) => void;
  setStreaming: (sessionId: string, streaming: boolean) => void;
}

export const createAgentSlice: StateCreator<AppStore, [], [], AgentSlice> = (set) => ({
  agentSessions: {},
  activeAgentId: null,

  addAgentSession: (session) =>
    set((state) => ({
      agentSessions: { ...state.agentSessions, [session.id]: session },
    })),
  removeAgentSession: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.agentSessions;
      return { agentSessions: rest };
    }),
  setActiveAgent: (id) => set({ activeAgentId: id }),
  appendMessage: (sessionId, message) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, messages: [...session.messages, message] },
        },
      };
    }),
  setStreaming: (sessionId, streaming) =>
    set((state) => {
      const session = state.agentSessions[sessionId];
      if (!session) return {};
      return {
        agentSessions: {
          ...state.agentSessions,
          [sessionId]: { ...session, isStreaming: streaming },
        },
      };
    }),
});
