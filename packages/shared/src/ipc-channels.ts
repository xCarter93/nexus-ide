// IPC channel type contracts -- the SINGLE source of truth for all IPC communication.
// To add a new channel: (1) add type here, (2) implement handler in src/main/ipc/, (3) use in renderer.
// TypeScript enforces correctness at all three points.

import type { FileEntry, FileStat, WatchEvent } from './types/filesystem';

// Request-response channels (renderer invokes, main handles)
export interface IpcInvokeChannels {
  // Storage
  'store:get': { args: [key: string]; return: unknown };
  'store:set': { args: [key: string, value: unknown]; return: void };
  'store:delete': { args: [key: string]; return: void };

  // Credentials (encrypted via safeStorage)
  'credentials:get': { args: [key: string]; return: string | null };
  'credentials:set': { args: [key: string, value: string]; return: void };
  'credentials:delete': { args: [key: string]; return: void };

  // Filesystem operations
  'fs:register-root': { args: [rootPath: string]; return: void };
  'fs:readdir': { args: [dirPath: string]; return: FileEntry[] };
  'fs:mkdir': { args: [dirPath: string, name: string]; return: FileEntry };
  'fs:rename': { args: [oldPath: string, newPath: string]; return: void };
  'fs:trash': { args: [filePath: string]; return: void };
  'fs:move': { args: [srcPath: string, destDir: string]; return: void };
  'fs:exists': { args: [filePath: string]; return: boolean };
  'fs:stat': { args: [filePath: string]; return: FileStat };
  'fs:open-folder-dialog': { args: []; return: string | null };
  'fs:watch': { args: [projectId: string, rootPath: string]; return: void };
  'fs:unwatch': { args: [projectId: string]; return: void };
  'fs:create-file': { args: [filePath: string]; return: void };
  'fs:read-file': { args: [filePath: string]; return: string };
  'fs:write-file': { args: [filePath: string, content: string]; return: void };

  // PTY terminal operations
  'pty:spawn': {
    args: [sessionId: string, cwd: string, cols: number, rows: number];
    return: void;
  };
  'pty:write': { args: [sessionId: string, data: string]; return: void };
  'pty:resize': {
    args: [sessionId: string, cols: number, rows: number];
    return: void;
  };
  'pty:kill': { args: [sessionId: string]; return: void };
  'pty:pop-out': { args: [sessionId: string, title: string]; return: void };
}

// Event channels (main pushes to renderer, unidirectional)
export interface IpcEventChannels {
  'app:ready': { timestamp: number };
  'fs:changed': { projectId: string; events: WatchEvent[] };
  'shortcut:split-right': Record<string, never>;
  'shortcut:save-file': Record<string, never>;

  // PTY terminal events
  'pty:data': { sessionId: string; data: string };
  'pty:exit': { sessionId: string; exitCode: number };
}
