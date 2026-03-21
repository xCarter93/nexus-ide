import { ipcMain } from 'electron';
import type { SqliteStore } from '../services/sqlite-store';

export function registerStorageHandlers(store: SqliteStore): void {
  ipcMain.handle('store:get', (_event, key: string) => {
    return store.get(key);
  });

  ipcMain.handle('store:set', (_event, key: string, value: unknown) => {
    store.set(key, value);
  });

  ipcMain.handle('store:delete', (_event, key: string) => {
    store.delete(key);
  });
}
