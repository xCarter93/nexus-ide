import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock node-pty
vi.mock('node-pty', () => ({
  spawn: vi.fn(() => ({
    onData: vi.fn(),
    onExit: vi.fn(),
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(),
    pid: 12345,
  })),
}));

describe('PtyService', () => {
  describe('spawn', () => {
    it.todo('spawns a PTY process with correct shell and cwd');
    it.todo('stores session in internal Map');
    it.todo('calls onData callback when PTY emits data');
    it.todo('calls onExit callback when PTY exits');
    it.todo('kills existing session if same ID spawned again');
  });

  describe('write', () => {
    it.todo('writes data to the correct PTY session');
    it.todo('no-ops silently for unknown session ID');
  });

  describe('resize', () => {
    it.todo('resizes the correct PTY session');
    it.todo('does not resize if session already exited');
  });

  describe('kill', () => {
    it.todo('kills PTY process and removes from Map');
    it.todo('does not call pty.kill if already exited');
    it.todo('removes session from Map even if already exited');
  });

  describe('killAll', () => {
    it.todo('kills all active sessions');
    it.todo('leaves Map empty after killAll');
  });
});
