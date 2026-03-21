import { ipcMain } from 'electron';
import type { CredentialStore } from '../services/safe-storage';

export function registerCredentialHandlers(credentialStore: CredentialStore): void {
  ipcMain.handle('credentials:get', (_event, key: string) => {
    return credentialStore.get(key);
  });

  ipcMain.handle('credentials:set', (_event, key: string, value: string) => {
    credentialStore.set(key, value);
  });

  ipcMain.handle('credentials:delete', (_event, key: string) => {
    credentialStore.delete(key);
  });
}
