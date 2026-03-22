import { describe, it, expect, beforeEach } from 'vitest';

describe('terminal.slice', () => {
  describe('session management', () => {
    it.todo('addSession adds a session to the store');
    it.todo('removeSession removes a session from the store');
    it.todo('setActiveSession sets the active session ID');
    it.todo('createTerminalSession generates a unique ID and adds session');
    it.todo('createTerminalSession increments sessionCounter for tab naming');
    it.todo('killTerminalSession removes session from store');
  });

  describe('panel visibility', () => {
    it.todo('toggleTerminalPanel flips terminalPanelVisible');
    it.todo('setTerminalPanelVisible sets explicit value');
  });

  describe('session scoping', () => {
    it.todo('sessions can be filtered by projectId');
    it.todo('sessions with null projectId are global');
  });
});
