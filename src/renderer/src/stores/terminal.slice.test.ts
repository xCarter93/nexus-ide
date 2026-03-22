import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAppStore } from './index';

// Mock window.nexus for killTerminalSession
vi.stubGlobal('window', {
  ...globalThis.window,
  nexus: {
    invoke: vi.fn(),
    on: vi.fn(() => () => {}),
  },
});

describe('terminal.slice', () => {
  beforeEach(() => {
    // Reset terminal slice state
    useAppStore.setState({
      sessions: {},
      activeSessionId: null,
      terminalPanelVisible: false,
      sessionCounter: 0,
    });
    vi.clearAllMocks();
  });

  describe('session management', () => {
    it('addSession adds a session to the store', () => {
      const session = {
        id: 'test-1',
        projectId: null,
        cwd: '/tmp',
        title: 'zsh 1',
        shellName: 'zsh',
        isActive: true,
      };
      useAppStore.getState().addSession(session);

      const state = useAppStore.getState();
      expect(state.sessions['test-1']).toEqual(session);
      expect(state.activeSessionId).toBe('test-1');
    });

    it('removeSession removes a session from the store', () => {
      const session = {
        id: 'test-1',
        projectId: null,
        cwd: '/tmp',
        title: 'zsh 1',
        shellName: 'zsh',
        isActive: true,
      };
      useAppStore.getState().addSession(session);
      useAppStore.getState().removeSession('test-1');

      const state = useAppStore.getState();
      expect(state.sessions['test-1']).toBeUndefined();
      expect(state.activeSessionId).toBeNull();
    });

    it('setActiveSession sets the active session ID', () => {
      useAppStore.getState().setActiveSession('some-id');
      expect(useAppStore.getState().activeSessionId).toBe('some-id');
    });

    it('createTerminalSession generates a unique ID and adds session', () => {
      const sessionId = useAppStore.getState().createTerminalSession(null, '/tmp');

      expect(sessionId).toBeTruthy();
      expect(typeof sessionId).toBe('string');

      const state = useAppStore.getState();
      expect(state.sessions[sessionId]).toBeDefined();
      expect(state.sessions[sessionId].cwd).toBe('/tmp');
      expect(state.sessions[sessionId].projectId).toBeNull();
    });

    it('createTerminalSession increments sessionCounter for tab naming', () => {
      const id1 = useAppStore.getState().createTerminalSession(null, '/tmp');
      const id2 = useAppStore.getState().createTerminalSession(null, '/tmp');

      const state = useAppStore.getState();
      expect(state.sessionCounter).toBe(2);
      // Titles should contain incrementing numbers
      expect(state.sessions[id1].title).toContain('1');
      expect(state.sessions[id2].title).toContain('2');
    });

    it('killTerminalSession removes session from store', () => {
      const sessionId = useAppStore.getState().createTerminalSession(null, '/tmp');
      useAppStore.getState().killTerminalSession(sessionId);

      const state = useAppStore.getState();
      expect(state.sessions[sessionId]).toBeUndefined();
      expect(window.nexus.invoke).toHaveBeenCalledWith('pty:kill', sessionId);
    });
  });

  describe('panel visibility', () => {
    it('toggleTerminalPanel flips terminalPanelVisible', () => {
      expect(useAppStore.getState().terminalPanelVisible).toBe(false);
      useAppStore.getState().toggleTerminalPanel();
      expect(useAppStore.getState().terminalPanelVisible).toBe(true);
      useAppStore.getState().toggleTerminalPanel();
      expect(useAppStore.getState().terminalPanelVisible).toBe(false);
    });

    it('setTerminalPanelVisible sets explicit value', () => {
      useAppStore.getState().setTerminalPanelVisible(true);
      expect(useAppStore.getState().terminalPanelVisible).toBe(true);
      useAppStore.getState().setTerminalPanelVisible(false);
      expect(useAppStore.getState().terminalPanelVisible).toBe(false);
    });
  });

  describe('session scoping', () => {
    it('sessions can be filtered by projectId', () => {
      useAppStore.getState().createTerminalSession('proj-1', '/proj1');
      useAppStore.getState().createTerminalSession('proj-2', '/proj2');
      useAppStore.getState().createTerminalSession('proj-1', '/proj1');

      const state = useAppStore.getState();
      const proj1Sessions = Object.values(state.sessions).filter(
        (s) => s.projectId === 'proj-1',
      );
      expect(proj1Sessions).toHaveLength(2);
    });

    it('sessions with null projectId are global', () => {
      useAppStore.getState().createTerminalSession(null, '/tmp');
      useAppStore.getState().createTerminalSession('proj-1', '/proj1');

      const state = useAppStore.getState();
      const globalSessions = Object.values(state.sessions).filter(
        (s) => s.projectId === null,
      );
      expect(globalSessions).toHaveLength(1);
    });
  });
});
