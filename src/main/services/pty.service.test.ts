import { describe, it, expect, vi, beforeEach } from 'vitest';

// Create mock functions we can inspect
const mockOnData = vi.fn();
const mockOnExit = vi.fn();
const mockWrite = vi.fn();
const mockResize = vi.fn();
const mockKill = vi.fn();

vi.mock('node-pty', () => ({
  spawn: vi.fn(() => ({
    onData: mockOnData,
    onExit: mockOnExit,
    write: mockWrite,
    resize: mockResize,
    kill: mockKill,
    pid: 12345,
  })),
}));

import { PtyService } from './pty.service';
import * as pty from 'node-pty';

describe('PtyService', () => {
  let service: PtyService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PtyService();
  });

  describe('spawn', () => {
    it('spawns a PTY process with correct shell and cwd', () => {
      const onData = vi.fn();
      const onExit = vi.fn();
      service.spawn('s1', '/tmp', 80, 24, onData, onExit);

      expect(pty.spawn).toHaveBeenCalledWith(
        expect.any(String),
        [],
        expect.objectContaining({
          name: 'xterm-256color',
          cols: 80,
          rows: 24,
          cwd: '/tmp',
        }),
      );
    });

    it('stores session in internal Map', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      // Verify by checking that write doesn't no-op (session exists)
      service.write('s1', 'test');
      expect(mockWrite).toHaveBeenCalledWith('test');
    });

    it('calls onData callback when PTY emits data', () => {
      const onData = vi.fn();
      service.spawn('s1', '/tmp', 80, 24, onData, vi.fn());

      // Get the callback passed to ptyProcess.onData and invoke it
      const dataCallback = mockOnData.mock.calls[0][0];
      dataCallback('hello');
      expect(onData).toHaveBeenCalledWith('hello');
    });

    it('calls onExit callback when PTY exits', () => {
      const onExit = vi.fn();
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), onExit);

      // Get the callback passed to ptyProcess.onExit and invoke it
      const exitCallback = mockOnExit.mock.calls[0][0];
      exitCallback({ exitCode: 0 });
      expect(onExit).toHaveBeenCalledWith(0);
    });

    it('kills existing session if same ID spawned again', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());

      expect(mockKill).toHaveBeenCalledTimes(1);
      expect(pty.spawn).toHaveBeenCalledTimes(2);
    });
  });

  describe('write', () => {
    it('writes data to the correct PTY session', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      service.write('s1', 'ls\n');
      expect(mockWrite).toHaveBeenCalledWith('ls\n');
    });

    it('no-ops silently for unknown session ID', () => {
      // Should not throw
      expect(() => service.write('unknown', 'data')).not.toThrow();
    });
  });

  describe('resize', () => {
    it('resizes the correct PTY session', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      service.resize('s1', 120, 40);
      expect(mockResize).toHaveBeenCalledWith(120, 40);
    });

    it('does not resize if session already exited', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());

      // Simulate exit
      const exitCallback = mockOnExit.mock.calls[0][0];
      exitCallback({ exitCode: 0 });

      service.resize('s1', 120, 40);
      expect(mockResize).not.toHaveBeenCalled();
    });
  });

  describe('kill', () => {
    it('kills PTY process and removes from Map', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      service.kill('s1');

      expect(mockKill).toHaveBeenCalledTimes(1);
      // Verify removed -- write should no-op now
      mockWrite.mockClear();
      service.write('s1', 'data');
      expect(mockWrite).not.toHaveBeenCalled();
    });

    it('does not call pty.kill if already exited', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());

      // Simulate exit
      const exitCallback = mockOnExit.mock.calls[0][0];
      exitCallback({ exitCode: 0 });

      service.kill('s1');
      expect(mockKill).not.toHaveBeenCalled();
    });

    it('removes session from Map even if already exited', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());

      // Simulate exit
      const exitCallback = mockOnExit.mock.calls[0][0];
      exitCallback({ exitCode: 0 });

      service.kill('s1');
      // Verify removed -- write should no-op
      mockWrite.mockClear();
      service.write('s1', 'data');
      expect(mockWrite).not.toHaveBeenCalled();
    });
  });

  describe('killAll', () => {
    it('kills all active sessions', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      mockKill.mockClear();
      service.spawn('s2', '/tmp', 80, 24, vi.fn(), vi.fn());
      mockKill.mockClear();

      service.killAll();
      expect(mockKill).toHaveBeenCalledTimes(2);
    });

    it('leaves Map empty after killAll', () => {
      service.spawn('s1', '/tmp', 80, 24, vi.fn(), vi.fn());
      service.spawn('s2', '/tmp', 80, 24, vi.fn(), vi.fn());

      service.killAll();

      // Both sessions should be gone
      mockWrite.mockClear();
      service.write('s1', 'data');
      service.write('s2', 'data');
      expect(mockWrite).not.toHaveBeenCalled();
    });
  });
});
