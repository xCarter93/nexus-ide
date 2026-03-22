import { SqliteStore } from '../services/sqlite-store';
import { CredentialStore } from '../services/safe-storage';
import { registerStorageHandlers } from './storage.handlers';
import { registerCredentialHandlers } from './credentials.handlers';
import { registerFilesystemHandlers, cleanupFilesystemHandlers } from './filesystem.handlers';
import { registerPtyHandlers, cleanupPtyHandlers } from './pty.handlers';

let sqliteStore: SqliteStore;
let credentialStore: CredentialStore;

export function registerAllHandlers(): void {
  sqliteStore = new SqliteStore();
  credentialStore = new CredentialStore();

  registerStorageHandlers(sqliteStore);
  registerCredentialHandlers(credentialStore);
  registerFilesystemHandlers();
  registerPtyHandlers();
}

export function cleanupHandlers(): void {
  cleanupPtyHandlers();
  sqliteStore?.close();
  credentialStore?.close();
  cleanupFilesystemHandlers();
}
