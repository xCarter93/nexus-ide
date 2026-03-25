import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'path';
import type { AgentSessionMeta, AgentMessage } from '@nexus-ide/shared';

export class AgentSessionStore {
  private db: Database.Database;

  constructor(dbPath?: string) {
    const path = dbPath ?? join(app.getPath('userData'), 'nexus-agents.db');
    this.db = new Database(path);

    // Enable WAL mode for better concurrent read performance
    this.db.pragma('journal_mode = WAL');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agent_sessions (
        id TEXT PRIMARY KEY,
        provider_id TEXT NOT NULL,
        model_id TEXT NOT NULL,
        system_prompt TEXT DEFAULT '',
        title TEXT DEFAULT 'New Chat',
        project_id TEXT,
        canvas_node_id TEXT,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch())
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agent_messages (
        id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK(role IN ('user','assistant','system','tool_result')),
        content TEXT NOT NULL,
        tool_call_id TEXT,
        tool_name TEXT,
        tool_args TEXT,
        token_count INTEGER,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      )
    `);

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_messages_session ON agent_messages(session_id, created_at)
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS command_allowlist (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pattern TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      )
    `);

    // Enable foreign keys for CASCADE deletes
    this.db.pragma('foreign_keys = ON');
  }

  saveSession(meta: AgentSessionMeta): void {
    this.db.prepare(`
      INSERT INTO agent_sessions (id, provider_id, model_id, title, project_id, canvas_node_id, created_at, updated_at)
      VALUES (@id, @providerId, @modelId, @title, @projectId, @canvasNodeId, @createdAt, @updatedAt)
      ON CONFLICT(id) DO UPDATE SET
        provider_id = @providerId,
        model_id = @modelId,
        title = @title,
        project_id = @projectId,
        canvas_node_id = @canvasNodeId,
        updated_at = @updatedAt
    `).run({
      id: meta.id,
      providerId: meta.providerId,
      modelId: meta.modelId,
      title: meta.title,
      projectId: meta.projectId ?? null,
      canvasNodeId: meta.canvasNodeId ?? null,
      createdAt: meta.createdAt,
      updatedAt: meta.updatedAt,
    });
  }

  deleteSession(id: string): void {
    this.db.prepare('DELETE FROM agent_sessions WHERE id = ?').run(id);
  }

  listSessions(): AgentSessionMeta[] {
    const rows = this.db.prepare(
      'SELECT id, provider_id, model_id, title, project_id, canvas_node_id, created_at, updated_at FROM agent_sessions ORDER BY updated_at DESC'
    ).all() as Array<{
      id: string;
      provider_id: string;
      model_id: string;
      title: string;
      project_id: string | null;
      canvas_node_id: string | null;
      created_at: number;
      updated_at: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      providerId: row.provider_id,
      modelId: row.model_id,
      title: row.title,
      status: 'idle' as const,
      projectId: row.project_id ?? undefined,
      canvasNodeId: row.canvas_node_id ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  saveMessage(sessionId: string, message: AgentMessage): void {
    this.db.prepare(`
      INSERT INTO agent_messages (id, session_id, role, content, tool_call_id, tool_name, tool_args, token_count, created_at)
      VALUES (@id, @sessionId, @role, @content, @toolCallId, @toolName, @toolArgs, @tokenCount, @createdAt)
    `).run({
      id: message.id,
      sessionId,
      role: message.role,
      content: message.content,
      toolCallId: message.toolCallId ?? null,
      toolName: message.toolName ?? null,
      toolArgs: message.toolArgs ?? null,
      tokenCount: message.tokenCount ?? null,
      createdAt: message.timestamp,
    });
  }

  loadMessages(sessionId: string): AgentMessage[] {
    const rows = this.db.prepare(
      'SELECT id, role, content, tool_call_id, tool_name, tool_args, token_count, created_at FROM agent_messages WHERE session_id = ? ORDER BY created_at ASC'
    ).all(sessionId) as Array<{
      id: string;
      role: 'user' | 'assistant' | 'system' | 'tool_result';
      content: string;
      tool_call_id: string | null;
      tool_name: string | null;
      tool_args: string | null;
      token_count: number | null;
      created_at: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      role: row.role,
      content: row.content,
      toolCallId: row.tool_call_id ?? undefined,
      toolName: row.tool_name ?? undefined,
      toolArgs: row.tool_args ?? undefined,
      tokenCount: row.token_count ?? undefined,
      timestamp: row.created_at,
    }));
  }

  getCommandAllowlist(): string[] {
    const rows = this.db.prepare(
      'SELECT pattern FROM command_allowlist ORDER BY created_at ASC'
    ).all() as Array<{ pattern: string }>;
    return rows.map((r) => r.pattern);
  }

  setCommandAllowlist(patterns: string[]): void {
    const transaction = this.db.transaction((pats: string[]) => {
      this.db.prepare('DELETE FROM command_allowlist').run();
      const insert = this.db.prepare('INSERT INTO command_allowlist (pattern) VALUES (?)');
      for (const pattern of pats) {
        insert.run(pattern);
      }
    });
    transaction(patterns);
  }

  close(): void {
    this.db.close();
  }
}
