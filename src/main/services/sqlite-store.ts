import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'path';

export class SqliteStore {
  private db: Database.Database;

  constructor(dbPath?: string) {
    const path = dbPath ?? join(app.getPath('userData'), 'nexus.db');
    this.db = new Database(path);

    // Enable WAL mode for better concurrent read performance
    this.db.pragma('journal_mode = WAL');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL DEFAULT (unixepoch())
      )
    `);
  }

  get(key: string): unknown {
    const row = this.db.prepare(
      'SELECT value FROM kv_store WHERE key = ?'
    ).get(key) as { value: string } | undefined;
    if (!row) return null;
    try {
      return JSON.parse(row.value);
    } catch {
      return row.value;
    }
  }

  set(key: string, value: unknown): void {
    const serialized = JSON.stringify(value);
    this.db.prepare(
      'INSERT OR REPLACE INTO kv_store (key, value, updated_at) VALUES (?, ?, unixepoch())'
    ).run(key, serialized);
  }

  delete(key: string): void {
    this.db.prepare('DELETE FROM kv_store WHERE key = ?').run(key);
  }

  close(): void {
    this.db.close();
  }
}
