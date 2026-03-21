import { type StateCreator } from 'zustand';
import type { AppStore } from './index';

export interface TerminalSession {
  id: string;
  cwd: string;
  title: string;
  isActive: boolean;
}

export interface TerminalSlice {
  sessions: Record<string, TerminalSession>;
  activeSessionId: string | null;

  addSession: (session: TerminalSession) => void;
  removeSession: (id: string) => void;
  setActiveSession: (id: string | null) => void;
}

export const createTerminalSlice: StateCreator<AppStore, [], [], TerminalSlice> = (set) => ({
  sessions: {},
  activeSessionId: null,

  addSession: (session) =>
    set((state) => ({
      sessions: { ...state.sessions, [session.id]: session },
      activeSessionId: session.id,
    })),
  removeSession: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.sessions;
      return {
        sessions: rest,
        activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
      };
    }),
  setActiveSession: (id) => set({ activeSessionId: id }),
});
