import { SqliteStore } from '../services/sqlite-store';
import { CredentialStore } from '../services/safe-storage';
import { registerStorageHandlers } from './storage.handlers';
import { registerCredentialHandlers } from './credentials.handlers';
import { registerFilesystemHandlers, cleanupFilesystemHandlers } from './filesystem.handlers';

let sqliteStore: SqliteStore;
let credentialStore: CredentialStore;

export function registerAllHandlers(): void {
  sqliteStore = new SqliteStore();
  credentialStore = new CredentialStore();

  registerStorageHandlers(sqliteStore);
  registerCredentialHandlers(credentialStore);
  registerFilesystemHandlers();
}

export function cleanupHandlers(): void {
  sqliteStore?.close();
  credentialStore?.close();
  cleanupFilesystemHandlers();
}
