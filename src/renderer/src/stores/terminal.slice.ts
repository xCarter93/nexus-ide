import { type StateCreator } from 'zustand';
import type { AppStore } from './index';

export interface TerminalSession {
  id: string;
  projectId: string | null; // null = global/canvas terminal
  cwd: string;
  title: string; // e.g., "zsh 1"
  shellName: string; // e.g., "zsh"
  isActive: boolean;
}

export interface TerminalSlice {
  sessions: Record<string, TerminalSession>;
  activeSessionId: string | null;
  terminalPanelVisible: boolean;
  sessionCounter: number; // incrementing counter for unique naming

  addSession: (session: TerminalSession) => void;
  removeSession: (id: string) => void;
  setActiveSession: (id: string | null) => void;
  toggleTerminalPanel: () => void;
  setTerminalPanelVisible: (visible: boolean) => void;
  createTerminalSession: (projectId: string | null, cwd: string) => string; // returns sessionId
  killTerminalSession: (sessionId: string) => void;
}

function getDefaultShellName(): string {
  try {
    const shell = typeof process !== 'undefined' ? process.env.SHELL : undefined;
    if (shell) {
      const parts = shell.split('/');
      return parts[parts.length - 1];
    }
  } catch {
    // In renderer, process.env may not be available
  }
  return 'zsh';
}

export const createTerminalSlice: StateCreator<AppStore, [], [], TerminalSlice> = (set, get) => ({
  sessions: {},
  activeSessionId: null,
  terminalPanelVisible: false,
  sessionCounter: 0,

  addSession: (session) =>
    set((state) => ({
      sessions: { ...state.sessions, [session.id]: session },
      activeSessionId: session.id,
    })),

  removeSession: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.sessions;
      const remainingIds = Object.keys(rest);
      const isEmpty = remainingIds.length === 0;
      return {
        sessions: rest,
        activeSessionId:
          state.activeSessionId === id
            ? (remainingIds[0] ?? null)
            : state.activeSessionId,
        terminalPanelVisible: isEmpty ? false : state.terminalPanelVisible,
      };
    }),

  setActiveSession: (id) => set({ activeSessionId: id }),

  toggleTerminalPanel: () =>
    set((state) => ({ terminalPanelVisible: !state.terminalPanelVisible })),

  setTerminalPanelVisible: (visible) => set({ terminalPanelVisible: visible }),

  createTerminalSession: (projectId, cwd) => {
    const sessionId = crypto.randomUUID();
    const nextCounter = get().sessionCounter + 1;
    const shellName = getDefaultShellName();
    const title = `${shellName} ${nextCounter}`;

    const session: TerminalSession = {
      id: sessionId,
      projectId,
      cwd,
      title,
      shellName,
      isActive: true,
    };

    set({ sessionCounter: nextCounter });
    get().addSession(session);
    return sessionId;
  },

  killTerminalSession: (sessionId) => {
    window.nexus.invoke('pty:kill', sessionId);
    get().removeSession(sessionId);
  },
});
