import { safeStorage } from 'electron';
import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'path';

export class CredentialStore {
  private db: Database.Database;

  constructor(dbPath?: string) {
    const path = dbPath ?? join(app.getPath('userData'), 'nexus-credentials.db');
    this.db = new Database(path);

    this.db.pragma('journal_mode = WAL');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS credentials (
        key TEXT PRIMARY KEY,
        encrypted_value BLOB NOT NULL
      )
    `);
  }

  set(key: string, plaintext: string): void {
    if (!safeStorage.isEncryptionAvailable()) {
      throw new Error('Encryption not available on this platform');
    }
    const encrypted = safeStorage.encryptString(plaintext);
    this.db.prepare(
      'INSERT OR REPLACE INTO credentials (key, encrypted_value) VALUES (?, ?)'
    ).run(key, encrypted);
  }

  get(key: string): string | null {
    const row = this.db.prepare(
      'SELECT encrypted_value FROM credentials WHERE key = ?'
    ).get(key) as { encrypted_value: Buffer } | undefined;
    if (!row) return null;
    return safeStorage.decryptString(Buffer.from(row.encrypted_value));
  }

  delete(key: string): void {
    this.db.prepare('DELETE FROM credentials WHERE key = ?').run(key);
  }

  close(): void {
    this.db.close();
  }
}
