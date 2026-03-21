// IPC channel type contracts -- the SINGLE source of truth for all IPC communication.
// To add a new channel: (1) add type here, (2) implement handler in src/main/ipc/, (3) use in renderer.
// TypeScript enforces correctness at all three points.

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
}

// Event channels (main pushes to renderer, unidirectional)
export interface IpcEventChannels {
  'app:ready': { timestamp: number };
}
