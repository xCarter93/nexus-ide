// IPC channel type contracts -- the SINGLE source of truth for all IPC communication.
// To add a new channel: (1) add type here, (2) implement handler in src/main/ipc/, (3) use in renderer.
// TypeScript enforces correctness at all three points.

import type { FileEntry, FileStat, WatchEvent } from './types/filesystem';
import type { AgentSessionMeta, AgentMessage, ModelInfo, StreamEvent } from './types/agent';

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

  // Agent operations
  'agent:send-message': { args: [sessionId: string, messages: { role: string; content: string }[], providerId: string, modelId: string, systemPrompt: string, tools: { name: string; description: string; inputSchema: Record<string, unknown> }[], connectedNodeContexts?: { projectRoots: Record<string, string>; terminalSessionIds: string[] }]; return: void };
  'agent:cancel-stream': { args: [sessionId: string]; return: void };
  'agent:test-provider': { args: [providerId: string, apiKey: string]; return: { ok: boolean; error?: string } };
  'agent:list-models': { args: [providerId: string]; return: ModelInfo[] };
  'agent:list-sessions': { args: []; return: AgentSessionMeta[] };
  'agent:load-messages': { args: [sessionId: string]; return: AgentMessage[] };
  'agent:save-session': { args: [session: AgentSessionMeta]; return: void };
  'agent:save-message': { args: [sessionId: string, message: AgentMessage]; return: void };
  'agent:delete-session': { args: [sessionId: string]; return: void };
  'agent:submit-tool-result': { args: [sessionId: string, toolCallId: string, result: string]; return: void };
  'agent:get-command-allowlist': { args: []; return: string[] };
  'agent:set-command-allowlist': { args: [patterns: string[]]; return: void };
}

// Event channels (main pushes to renderer, unidirectional)
export interface IpcEventChannels {
  'app:ready': { timestamp: number };
  'fs:changed': { projectId: string; events: WatchEvent[] };
  'shortcut:split-right': Record<string, never>;
  'shortcut:save-file': Record<string, never>;
  'shortcut:toggle-agent-sidebar': Record<string, never>;

  // PTY terminal events
  'pty:data': { sessionId: string; data: string };
  'pty:exit': { sessionId: string; exitCode: number };

  // Agent events
  'agent:stream': { sessionId: string; events: StreamEvent[] };
  'agent:tool-request': { sessionId: string; toolCall: { id: string; name: string; args: Record<string, unknown> } };
  'agent:status': { sessionId: string; status: string; error?: string };
}
