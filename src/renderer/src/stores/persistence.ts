import type { StateStorage } from 'zustand/middleware';

/**
 * Zustand persist storage adapter that delegates to main process SQLite
 * via the typed IPC bridge (store:get, store:set, store:delete channels).
 *
 * This is an async storage adapter -- Zustand's persist middleware handles
 * the async nature transparently.
 */
export const ipcStorage: StateStorage = {
  getItem: async (name: string): Promise<string | null> => {
    const value = await window.nexus.invoke('store:get', name);
    return value != null ? String(value) : null;
  },

  setItem: async (name: string, value: string): Promise<void> => {
    await window.nexus.invoke('store:set', name, value);
  },

  removeItem: async (name: string): Promise<void> => {
    await window.nexus.invoke('store:delete', name);
  },
};
