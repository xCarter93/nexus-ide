import { type StateCreator } from 'zustand';
import type { AppStore } from './index';

export interface SettingsSlice {
  settings: {
    theme: 'dark';
    fontSize: number;
    tabSize: number;
    wordWrap: boolean;
    minimap: boolean;
  };

  updateSettings: (patch: Partial<SettingsSlice['settings']>) => void;
}

export const createSettingsSlice: StateCreator<AppStore, [], [], SettingsSlice> = (set) => ({
  settings: {
    theme: 'dark',
    fontSize: 13,
    tabSize: 2,
    wordWrap: false,
    minimap: true,
  },

  updateSettings: (patch) =>
    set((state) => ({
      settings: { ...state.settings, ...patch },
    })),
});
