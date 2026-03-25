import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { join } from 'path';
import { tmpdir } from 'os';
import { randomUUID } from 'crypto';
import { unlinkSync } from 'fs';
import type { AgentSessionMeta, AgentMessage } from '@nexus-ide/shared';

// Mock electron app module before importing the store
import { vi } from 'vitest';
vi.mock('electron', () => ({
  app: {
    getPath: () => tmpdir(),
  },
}));

import { AgentSessionStore } from './agent-session-store';

describe('AgentSessionStore', () => {
  let store: AgentSessionStore;
  let dbPath: string;

  beforeEach(() => {
    dbPath = join(tmpdir(), `nexus-test-${randomUUID()}.db`);
    store = new AgentSessionStore(dbPath);
  });

  afterEach(() => {
    store.close();
    try {
      unlinkSync(dbPath);
      unlinkSync(dbPath + '-wal');
      unlinkSync(dbPath + '-shm');
    } catch {
      // files may not exist
    }
  });

  function makeMeta(overrides?: Partial<AgentSessionMeta>): AgentSessionMeta {
    const now = Math.floor(Date.now() / 1000);
    return {
      id: randomUUID(),
      providerId: 'anthropic',
      modelId: 'claude-sonnet-4-20250514',
      title: 'Test Chat',
      status: 'idle',
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  }

  function makeMessage(overrides?: Partial<AgentMessage>): AgentMessage {
    return {
      id: randomUUID(),
      role: 'user',
      content: 'Hello',
      timestamp: Math.floor(Date.now() / 1000),
      ...overrides,
    };
  }

  describe('saveSession + listSessions', () => {
    it('round-trips a session', () => {
      const meta = makeMeta({ title: 'My Chat', projectId: 'proj-1' });
      store.saveSession(meta);

      const sessions = store.listSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).toBe(meta.id);
      expect(sessions[0].providerId).toBe('anthropic');
      expect(sessions[0].modelId).toBe('claude-sonnet-4-20250514');
      expect(sessions[0].title).toBe('My Chat');
      expect(sessions[0].projectId).toBe('proj-1');
      expect(sessions[0].status).toBe('idle');
    });

    it('upserts on duplicate id', () => {
      const meta = makeMeta({ title: 'Original' });
      store.saveSession(meta);
      store.saveSession({ ...meta, title: 'Updated' });

      const sessions = store.listSessions();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].title).toBe('Updated');
    });
  });

  describe('saveMessage + loadMessages', () => {
    it('round-trips messages for a session', () => {
      const meta = makeMeta();
      store.saveSession(meta);

      const msg1 = makeMessage({ content: 'Hello', timestamp: 1000 });
      const msg2 = makeMessage({ role: 'assistant', content: 'Hi there', timestamp: 1001 });

      store.saveMessage(meta.id, msg1);
      store.saveMessage(meta.id, msg2);

      const messages = store.loadMessages(meta.id);
      expect(messages).toHaveLength(2);
      expect(messages[0].content).toBe('Hello');
      expect(messages[0].role).toBe('user');
      expect(messages[1].content).toBe('Hi there');
      expect(messages[1].role).toBe('assistant');
    });

    it('returns messages ordered by created_at', () => {
      const meta = makeMeta();
      store.saveSession(meta);

      const msg1 = makeMessage({ content: 'First', timestamp: 100 });
      const msg2 = makeMessage({ content: 'Second', timestamp: 200 });
      const msg3 = makeMessage({ content: 'Third', timestamp: 150 });

      store.saveMessage(meta.id, msg2);
      store.saveMessage(meta.id, msg3);
      store.saveMessage(meta.id, msg1);

      const messages = store.loadMessages(meta.id);
      expect(messages.map((m) => m.content)).toEqual(['First', 'Third', 'Second']);
    });

    it('stores tool call fields', () => {
      const meta = makeMeta();
      store.saveSession(meta);

      const msg = makeMessage({
        role: 'tool_result',
        content: '{"result": "ok"}',
        toolCallId: 'tc-1',
        toolName: 'read_file',
        toolArgs: '{"path": "/tmp/test.txt"}',
      });

      store.saveMessage(meta.id, msg);

      const messages = store.loadMessages(meta.id);
      expect(messages[0].toolCallId).toBe('tc-1');
      expect(messages[0].toolName).toBe('read_file');
      expect(messages[0].toolArgs).toBe('{"path": "/tmp/test.txt"}');
    });
  });

  describe('deleteSession', () => {
    it('cascades to delete messages', () => {
      const meta = makeMeta();
      store.saveSession(meta);
      store.saveMessage(meta.id, makeMessage());
      store.saveMessage(meta.id, makeMessage());

      store.deleteSession(meta.id);

      expect(store.listSessions()).toHaveLength(0);
      expect(store.loadMessages(meta.id)).toHaveLength(0);
    });
  });

  describe('command allowlist', () => {
    it('get returns empty array initially', () => {
      expect(store.getCommandAllowlist()).toEqual([]);
    });

    it('set and get round-trips patterns', () => {
      store.setCommandAllowlist(['npm *', 'git status', 'ls']);

      const patterns = store.getCommandAllowlist();
      expect(patterns).toEqual(['npm *', 'git status', 'ls']);
    });

    it('set replaces all existing patterns', () => {
      store.setCommandAllowlist(['npm *', 'git status']);
      store.setCommandAllowlist(['pnpm install']);

      expect(store.getCommandAllowlist()).toEqual(['pnpm install']);
    });
  });
});
