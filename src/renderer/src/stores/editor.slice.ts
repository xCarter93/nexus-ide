import { type StateCreator } from 'zustand';
import type { AppStore } from './index';

export interface EditorTab {
  id: string;
  filePath: string;
  language: string;
  isDirty: boolean;
}

export interface EditorSlice {
  openTabs: Record<string, EditorTab>;
  activeTabId: string | null;

  openTab: (tab: EditorTab) => void;
  closeTab: (id: string) => void;
  setActiveTab: (id: string | null) => void;
  markDirty: (id: string, dirty: boolean) => void;
}

export const createEditorSlice: StateCreator<AppStore, [], [], EditorSlice> = (set) => ({
  openTabs: {},
  activeTabId: null,

  openTab: (tab) =>
    set((state) => ({
      openTabs: { ...state.openTabs, [tab.id]: tab },
      activeTabId: tab.id,
    })),
  closeTab: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.openTabs;
      return {
        openTabs: rest,
        activeTabId: state.activeTabId === id ? null : state.activeTabId,
      };
    }),
  setActiveTab: (id) => set({ activeTabId: id }),
  markDirty: (id, dirty) =>
    set((state) => ({
      openTabs: {
        ...state.openTabs,
        [id]: state.openTabs[id] ? { ...state.openTabs[id], isDirty: dirty } : state.openTabs[id],
      },
    })),
});
