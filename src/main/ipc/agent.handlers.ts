import { ipcMain, BrowserWindow } from 'electron';
import type { StreamEvent, AgentSessionMeta, AgentMessage, AgentMode } from '@nexus-ide/shared';
import type { CredentialStore } from '../services/safe-storage';
import type { AgentSessionStore } from '../services/agent-session-store';
import { getAdapter } from '../services/llm/provider-adapter';
import { runAgentLoop, resolveToolResult, cleanupAgentLoop } from '../services/llm/agent-loop';
import { abortSession } from '../services/llm/session-manager';
import type { ToolContext } from '../services/llm/tool-executor';
import {
  mergeWorktreeBack,
  removeAgentWorktree,
  getWorktreeDiff,
  getActiveWorktree,
  cleanupOrphanedWorktrees,
} from '../services/git-worktree.service';
import { loadAgentDefinitions } from '../services/llm/agent-definitions';
import { applyRollbackCheckpoint } from '../services/llm/rollback';

// Active stream abort controllers keyed by sessionId
const activeStreams = new Map<string, AbortController>();

// 16ms batch timer state per session
const streamBatchers = new Map<
  string,
  { events: StreamEvent[]; timer: NodeJS.Timeout | null }
>();

/**
 * Batched IPC send: accumulates StreamEvents and flushes every 16ms
 * to prevent IPC backpressure from high-frequency streaming.
 */
function batchedSend(
  sessionId: string,
  event: StreamEvent,
  webContents: Electron.WebContents,
): void {
  let batcher = streamBatchers.get(sessionId);
  if (!batcher) {
    batcher = { events: [], timer: null };
    streamBatchers.set(sessionId, batcher);
  }

  batcher.events.push(event);

  if (batcher.timer === null) {
    batcher.timer = setTimeout(() => {
      const events = batcher!.events;
      batcher!.events = [];
      batcher!.timer = null;

      if (events.length > 0) {
        // Broadcast to all windows (supports pop-out windows)
        for (const win of BrowserWindow.getAllWindows()) {
          win.webContents.send('agent:stream', { sessionId, events });
        }
      }
    }, 16);
  }
}

/**
 * Flush remaining batched events immediately (called on stream end).
 */
function flushBatcher(sessionId: string): void {
  const batcher = streamBatchers.get(sessionId);
  if (!batcher) return;

  if (batcher.timer !== null) {
    clearTimeout(batcher.timer);
    batcher.timer = null;
  }

  if (batcher.events.length > 0) {
    const events = batcher.events;
    batcher.events = [];
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('agent:stream', { sessionId, events });
    }
  }

  streamBatchers.delete(sessionId);
}

let _credentialStore: CredentialStore;
let _agentSessionStore: AgentSessionStore;

export function registerAgentHandlers(
  credentialStore: CredentialStore,
  agentSessionStore: AgentSessionStore,
): void {
  _credentialStore = credentialStore;
  _agentSessionStore = agentSessionStore;

  // --- Streaming ---

  ipcMain.handle(
    'agent:send-message',
    async (
      event,
      sessionId: string,
      messages: { role: string; content: string; toolCallId?: string }[],
      providerId: string,
      modelId: string,
      systemPrompt: string,
      tools: { name: string; description: string; inputSchema: Record<string, unknown> }[],
      connectedNodeContexts?: { projectRoots: Record<string, string>; terminalSessionIds: string[] },
    ) => {
      console.log('[agent] send-message:', { sessionId, providerId, modelId, msgCount: messages.length });

      const adapter = getAdapter(providerId);
      if (!adapter) {
        console.error('[agent] No adapter for provider:', providerId);
        const sender = event.sender;
        sender.send('agent:stream', {
          sessionId,
          events: [
            { type: 'error', message: `No adapter found for provider: ${providerId}`, retryable: false },
          ],
        });
        return;
      }

      const apiKey = _credentialStore.get(`api-key:${providerId}`);
      if (!apiKey) {
        console.error('[agent] No API key for:', providerId);
        const sender = event.sender;
        sender.send('agent:stream', {
          sessionId,
          events: [
            { type: 'error', message: `No API key configured for ${providerId}. Please add your key in Agent Settings (gear icon).`, retryable: false },
          ],
        });
        return;
      }

      console.log('[agent] API key found, starting agentic loop...');

      // Track active stream (for cancel-stream handler)
      activeStreams.get(sessionId)?.abort();

      const controller = new AbortController();
      activeStreams.set(sessionId, controller);

      const sender = event.sender;

      // Build ToolContext from connected node info
      const toolContext: ToolContext = {
        projectRoots: new Map(
          Object.entries(connectedNodeContexts?.projectRoots ?? {}),
        ),
        terminalSessionIds: connectedNodeContexts?.terminalSessionIds ?? [],
        commandAllowlist: _agentSessionStore.getCommandAllowlist(),
        sessionId,
      };

      try {
        await runAgentLoop({
          sessionId,
          request: {
            model: modelId,
            messages: messages.map((m) => ({
              role: m.role as 'user' | 'assistant' | 'system' | 'tool_result',
              content: m.content,
              toolCallId: m.toolCallId,
            })),
            systemPrompt,
            tools,
          },
          adapter,
          apiKey,
          toolContext,
          webContents: sender,
          agentSessionStore: _agentSessionStore,
          onEvent: (streamEvent) => {
            console.log('[agent] stream event:', streamEvent.type);
            batchedSend(sessionId, streamEvent, sender);
          },
        });
        console.log('[agent] agentic loop completed for:', sessionId);
      } catch (err: unknown) {
        const error = err as Error;
        console.error('[agent] agentic loop error:', error.message);
        batchedSend(
          sessionId,
          { type: 'error', message: error.message, retryable: false },
          sender,
        );
      } finally {
        flushBatcher(sessionId);
        activeStreams.delete(sessionId);
        cleanupAgentLoop(sessionId);
      }
    },
  );

  ipcMain.handle('agent:cancel-stream', async (_event, sessionId: string) => {
    const controller = activeStreams.get(sessionId);
    if (controller) {
      controller.abort();
      activeStreams.delete(sessionId);
      flushBatcher(sessionId);
    }
  });

  // --- Provider operations ---

  ipcMain.handle(
    'agent:test-provider',
    async (_event, providerId: string, apiKey: string) => {
      const adapter = getAdapter(providerId);
      if (!adapter) {
        return { ok: false, error: `No adapter found for provider: ${providerId}` };
      }
      return adapter.testConnection(apiKey);
    },
  );

  ipcMain.handle('agent:list-models', async (_event, providerId: string) => {
    const adapter = getAdapter(providerId);
    if (!adapter) return [];
    return adapter.models();
  });

  // --- Session CRUD (delegated to AgentSessionStore) ---

  ipcMain.handle('agent:list-sessions', async () => {
    return _agentSessionStore.listSessions();
  });

  ipcMain.handle('agent:load-messages', async (_event, sessionId: string) => {
    return _agentSessionStore.loadMessages(sessionId);
  });

  ipcMain.handle(
    'agent:save-session',
    async (_event, session: AgentSessionMeta) => {
      _agentSessionStore.saveSession(session);
    },
  );

  ipcMain.handle(
    'agent:save-message',
    async (_event, sessionId: string, message: AgentMessage) => {
      _agentSessionStore.saveMessage(sessionId, message);
    },
  );

  ipcMain.handle('agent:delete-session', async (_event, sessionId: string) => {
    _agentSessionStore.deleteSession(sessionId);
  });

  // --- Tool results (wired to agentic loop resolver) ---

  ipcMain.handle(
    'agent:submit-tool-result',
    async (_event, sessionId: string, toolCallId: string, result: string) => {
      resolveToolResult(sessionId, toolCallId, result);
    },
  );

  // --- Command allowlist ---

  ipcMain.handle('agent:get-command-allowlist', async () => {
    return _agentSessionStore.getCommandAllowlist();
  });

  ipcMain.handle(
    'agent:set-command-allowlist',
    async (_event, patterns: string[]) => {
      _agentSessionStore.setCommandAllowlist(patterns);
    },
  );

  // --- Worktree operations ---

  ipcMain.handle('agent:merge-worktree', async (_event, sessionId: string) => {
    await mergeWorktreeBack(sessionId);
  });

  ipcMain.handle('agent:discard-worktree', async (_event, sessionId: string) => {
    await removeAgentWorktree(sessionId);
  });

  ipcMain.handle('agent:worktree-diff', async (_event, sessionId: string) => {
    return getWorktreeDiff(sessionId);
  });

  // --- Session lifecycle ---

  ipcMain.handle('agent:abort-session', async (_event, sessionId: string) => {
    const aborted = abortSession(sessionId);
    return { aborted };
  });

  ipcMain.handle('agent:set-mode', async (_event, sessionId: string, mode: AgentMode) => {
    // Update mode in session store -- enforcement happens in agent-loop.ts
    _agentSessionStore.setSessionMode(sessionId, mode);
  });

  ipcMain.handle('agent:load-definitions', async (_event, projectPath?: string) => {
    return loadAgentDefinitions(projectPath);
  });

  // --- Rollback ---

  ipcMain.handle('agent:rollback-to-checkpoint', async (_event, sessionId: string, messageId: string) => {
    // 1. Try to apply git checkpoint if agent has a worktree
    const worktree = getActiveWorktree(sessionId);
    if (worktree) {
      const result = await applyRollbackCheckpoint(worktree.worktreePath, messageId);
      if (!result.success) {
        return result;
      }
    }
    // 2. Truncate messages in SQLite after the checkpoint message
    _agentSessionStore.deleteMessagesAfter(sessionId, messageId);
    return { success: true };
  });

  // Clean up orphaned worktrees on startup
  cleanupOrphanedWorktrees().catch((err) =>
    console.error('[agent] Failed to cleanup orphaned worktrees:', err),
  );
}

export function cleanupAgentHandlers(): void {
  // Abort all active streams and clean up worktrees
  for (const [sessionId, controller] of activeStreams) {
    controller.abort();
    flushBatcher(sessionId);
    cleanupAgentLoop(sessionId);
    // Clean up worktree if exists
    if (getActiveWorktree(sessionId)) {
      removeAgentWorktree(sessionId).catch(() => {});
    }
  }
  activeStreams.clear();
  streamBatchers.clear();

  // Remove all agent IPC handlers
  ipcMain.removeHandler('agent:send-message');
  ipcMain.removeHandler('agent:cancel-stream');
  ipcMain.removeHandler('agent:test-provider');
  ipcMain.removeHandler('agent:list-models');
  ipcMain.removeHandler('agent:list-sessions');
  ipcMain.removeHandler('agent:load-messages');
  ipcMain.removeHandler('agent:save-session');
  ipcMain.removeHandler('agent:save-message');
  ipcMain.removeHandler('agent:delete-session');
  ipcMain.removeHandler('agent:submit-tool-result');
  ipcMain.removeHandler('agent:get-command-allowlist');
  ipcMain.removeHandler('agent:set-command-allowlist');
  ipcMain.removeHandler('agent:merge-worktree');
  ipcMain.removeHandler('agent:discard-worktree');
  ipcMain.removeHandler('agent:worktree-diff');
  ipcMain.removeHandler('agent:abort-session');
  ipcMain.removeHandler('agent:set-mode');
  ipcMain.removeHandler('agent:load-definitions');
  ipcMain.removeHandler('agent:rollback-to-checkpoint');
}
