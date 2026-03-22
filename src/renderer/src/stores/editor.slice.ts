import { type StateCreator } from 'zustand';
import { nanoid } from 'nanoid';
import type { AppStore } from './index';

export interface EditorTab {
  id: string;
  filePath: string;
  language: string;
  isDirty: boolean;
  isPreview: boolean;
  projectId: string;
}

export interface SplitGroup {
  id: string;
  tabIds: string[];
  activeTabId: string | null;
}

export interface EditorSlice {
  tabs: Record<string, EditorTab>;
  splitGroups: SplitGroup[];
  activeSplitGroupId: string | null;

  openTab: (opts: {
    filePath: string;
    language: string;
    projectId: string;
    isPreview?: boolean;
  }) => void;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  setActiveSplitGroup: (groupId: string) => void;
  markDirty: (tabId: string, dirty: boolean) => void;
  promotePreview: (tabId: string) => void;
  splitRight: () => void;
  moveTab: (tabId: string, targetGroupId: string, index?: number) => void;
  reorderTab: (groupId: string, fromIndex: number, toIndex: number) => void;
  closeAllTabs: (projectId?: string) => void;
  closeOtherTabs: (tabId: string) => void;
  closeSavedTabs: (groupId: string) => void;
  getProjectTabs: (projectId: string) => EditorTab[];

  pendingCloseTabId: string | null;
  requestCloseTab: (tabId: string) => void;
  confirmCloseTab: () => void;
  cancelCloseTab: () => void;
}

export const createEditorSlice: StateCreator<AppStore, [], [], EditorSlice> = (set, get) => ({
  tabs: {},
  splitGroups: [],
  activeSplitGroupId: null,
  pendingCloseTabId: null,

  openTab: (opts) => {
    const { filePath, language, projectId, isPreview = true } = opts;
    const state = get();

    // Check for existing tab with same filePath AND projectId (deduplication)
    const existingTab = Object.values(state.tabs).find(
      (t) => t.filePath === filePath && t.projectId === projectId
    );

    if (existingTab) {
      // If opening as non-preview, promote the existing tab
      const updates: Partial<EditorTab> = {};
      if (!isPreview && existingTab.isPreview) {
        updates.isPreview = false;
      }

      // Find which group contains this tab and focus it
      const group = state.splitGroups.find((g) => g.tabIds.includes(existingTab.id));
      set({
        tabs: Object.keys(updates).length > 0
          ? { ...state.tabs, [existingTab.id]: { ...existingTab, ...updates } }
          : state.tabs,
        activeSplitGroupId: group ? group.id : state.activeSplitGroupId,
        splitGroups: state.splitGroups.map((g) =>
          g.id === group?.id ? { ...g, activeTabId: existingTab.id } : g
        ),
      });
      return;
    }

    // Find active split group
    let splitGroups = [...state.splitGroups];
    let activeSplitGroupId = state.activeSplitGroupId;
    const tabs = { ...state.tabs };

    // Create first split group if none exist
    if (splitGroups.length === 0) {
      const newGroup: SplitGroup = { id: nanoid(), tabIds: [], activeTabId: null };
      splitGroups = [newGroup];
      activeSplitGroupId = newGroup.id;
    }

    const activeGroupIndex = splitGroups.findIndex((g) => g.id === activeSplitGroupId);
    if (activeGroupIndex === -1) return;

    const activeGroup = { ...splitGroups[activeGroupIndex] };
    let tabIds = [...activeGroup.tabIds];

    // If isPreview, replace existing preview tab in this group
    if (isPreview) {
      const existingPreviewIndex = tabIds.findIndex((tid) => tabs[tid]?.isPreview);
      if (existingPreviewIndex !== -1) {
        const previewTabId = tabIds[existingPreviewIndex];
        delete tabs[previewTabId];
        tabIds.splice(existingPreviewIndex, 1);
      }
    }

    // Create new tab
    const newTab: EditorTab = {
      id: nanoid(),
      filePath,
      language,
      isDirty: false,
      isPreview,
      projectId,
    };

    tabs[newTab.id] = newTab;
    tabIds.push(newTab.id);

    activeGroup.tabIds = tabIds;
    activeGroup.activeTabId = newTab.id;
    splitGroups[activeGroupIndex] = activeGroup;

    set({ tabs, splitGroups, activeSplitGroupId });
  },

  closeTab: (tabId) => {
    const state = get();
    const tabs = { ...state.tabs };
    let splitGroups = state.splitGroups.map((g) => ({ ...g, tabIds: [...g.tabIds] }));
    let activeSplitGroupId = state.activeSplitGroupId;

    // Find which group contains this tab
    const groupIndex = splitGroups.findIndex((g) => g.tabIds.includes(tabId));
    if (groupIndex === -1) return;

    const group = splitGroups[groupIndex];
    const tabIndex = group.tabIds.indexOf(tabId);
    group.tabIds.splice(tabIndex, 1);
    delete tabs[tabId];

    if (group.tabIds.length === 0) {
      // Remove empty group
      splitGroups.splice(groupIndex, 1);
      if (activeSplitGroupId === group.id) {
        activeSplitGroupId = splitGroups.length > 0 ? splitGroups[0].id : null;
      }
    } else if (group.activeTabId === tabId) {
      // Set active to last tab in group
      group.activeTabId = group.tabIds[group.tabIds.length - 1];
    }

    set({ tabs, splitGroups, activeSplitGroupId });
  },

  setActiveTab: (tabId) => {
    const state = get();
    const group = state.splitGroups.find((g) => g.tabIds.includes(tabId));
    if (!group) return;

    set({
      splitGroups: state.splitGroups.map((g) =>
        g.id === group.id ? { ...g, activeTabId: tabId } : g
      ),
      activeSplitGroupId: group.id,
    });
  },

  setActiveSplitGroup: (groupId) => {
    set({ activeSplitGroupId: groupId });
  },

  markDirty: (tabId, dirty) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;

    const updates: Partial<EditorTab> = { isDirty: dirty };
    // Editing promotes preview to persistent
    if (dirty && tab.isPreview) {
      updates.isPreview = false;
    }

    set({
      tabs: { ...state.tabs, [tabId]: { ...tab, ...updates } },
    });
  },

  promotePreview: (tabId) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;

    set({
      tabs: { ...state.tabs, [tabId]: { ...tab, isPreview: false } },
    });
  },

  splitRight: () => {
    const state = get();
    if (state.splitGroups.length >= 4) return;

    const activeGroup = state.splitGroups.find((g) => g.id === state.activeSplitGroupId);
    if (!activeGroup?.activeTabId) return;

    const activeTab = state.tabs[activeGroup.activeTabId];
    if (!activeTab) return;

    // Create a new tab with the same file (duplicated view)
    const newTab: EditorTab = {
      id: nanoid(),
      filePath: activeTab.filePath,
      language: activeTab.language,
      isDirty: false,
      isPreview: false,
      projectId: activeTab.projectId,
    };

    const newGroup: SplitGroup = {
      id: nanoid(),
      tabIds: [newTab.id],
      activeTabId: newTab.id,
    };

    // Insert new group after active group
    const activeGroupIndex = state.splitGroups.findIndex(
      (g) => g.id === state.activeSplitGroupId
    );
    const splitGroups = [...state.splitGroups];
    splitGroups.splice(activeGroupIndex + 1, 0, newGroup);

    set({
      tabs: { ...state.tabs, [newTab.id]: newTab },
      splitGroups,
      activeSplitGroupId: newGroup.id,
    });
  },

  moveTab: (tabId, targetGroupId, index) => {
    const state = get();
    let splitGroups = state.splitGroups.map((g) => ({ ...g, tabIds: [...g.tabIds] }));
    let activeSplitGroupId = state.activeSplitGroupId;

    // Find source group
    const sourceGroup = splitGroups.find((g) => g.tabIds.includes(tabId));
    if (!sourceGroup) return;

    // Remove from source
    sourceGroup.tabIds = sourceGroup.tabIds.filter((id) => id !== tabId);

    // Add to target
    const targetGroup = splitGroups.find((g) => g.id === targetGroupId);
    if (!targetGroup) return;

    if (index !== undefined) {
      targetGroup.tabIds.splice(index, 0, tabId);
    } else {
      targetGroup.tabIds.push(tabId);
    }

    // Remove empty source group
    if (sourceGroup.tabIds.length === 0) {
      splitGroups = splitGroups.filter((g) => g.id !== sourceGroup.id);
      if (activeSplitGroupId === sourceGroup.id) {
        activeSplitGroupId = targetGroupId;
      }
    }

    set({ splitGroups, activeSplitGroupId: targetGroupId });
  },

  reorderTab: (groupId, fromIndex, toIndex) => {
    const state = get();
    const splitGroups = state.splitGroups.map((g) => {
      if (g.id !== groupId) return g;
      const tabIds = [...g.tabIds];
      const [moved] = tabIds.splice(fromIndex, 1);
      const adjustedTo = fromIndex < toIndex ? toIndex - 1 : toIndex;
      tabIds.splice(adjustedTo, 0, moved);
      return { ...g, tabIds };
    });

    set({ splitGroups });
  },

  closeAllTabs: (projectId) => {
    const state = get();

    if (!projectId) {
      set({ tabs: {}, splitGroups: [], activeSplitGroupId: null });
      return;
    }

    const tabs = { ...state.tabs };
    const tabIdsToRemove = new Set(
      Object.values(tabs)
        .filter((t) => t.projectId === projectId)
        .map((t) => t.id)
    );

    // Remove tabs
    for (const id of tabIdsToRemove) {
      delete tabs[id];
    }

    // Remove tab IDs from groups and clean up empty groups
    let splitGroups = state.splitGroups
      .map((g) => ({
        ...g,
        tabIds: g.tabIds.filter((id) => !tabIdsToRemove.has(id)),
        activeTabId: tabIdsToRemove.has(g.activeTabId ?? '')
          ? null
          : g.activeTabId,
      }))
      .filter((g) => g.tabIds.length > 0);

    // Fix activeTabId for groups that lost their active tab
    splitGroups = splitGroups.map((g) => ({
      ...g,
      activeTabId: g.activeTabId ?? g.tabIds[g.tabIds.length - 1] ?? null,
    }));

    let activeSplitGroupId = state.activeSplitGroupId;
    if (!splitGroups.find((g) => g.id === activeSplitGroupId)) {
      activeSplitGroupId = splitGroups.length > 0 ? splitGroups[0].id : null;
    }

    set({ tabs, splitGroups, activeSplitGroupId });
  },

  closeOtherTabs: (tabId) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;

    // Find the group containing this tab
    const group = state.splitGroups.find((g) => g.tabIds.includes(tabId));
    if (!group) return;

    // Remove all other tabs in this group
    const tabs = { ...state.tabs };
    for (const id of group.tabIds) {
      if (id !== tabId) {
        delete tabs[id];
      }
    }

    set({
      tabs,
      splitGroups: state.splitGroups.map((g) =>
        g.id === group.id ? { ...g, tabIds: [tabId], activeTabId: tabId } : g
      ),
    });
  },

  closeSavedTabs: (groupId) => {
    const state = get();
    const group = state.splitGroups.find((g) => g.id === groupId);
    if (!group) return;

    const tabs = { ...state.tabs };
    const remainingTabIds = group.tabIds.filter((id) => tabs[id]?.isDirty);
    const removedTabIds = group.tabIds.filter((id) => !tabs[id]?.isDirty);

    for (const id of removedTabIds) {
      delete tabs[id];
    }

    let splitGroups: SplitGroup[];
    let activeSplitGroupId = state.activeSplitGroupId;

    if (remainingTabIds.length === 0) {
      // Remove empty group
      splitGroups = state.splitGroups.filter((g) => g.id !== groupId);
      if (activeSplitGroupId === groupId) {
        activeSplitGroupId = splitGroups.length > 0 ? splitGroups[0].id : null;
      }
    } else {
      splitGroups = state.splitGroups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              tabIds: remainingTabIds,
              activeTabId: remainingTabIds.includes(g.activeTabId ?? '')
                ? g.activeTabId
                : remainingTabIds[remainingTabIds.length - 1],
            }
          : g
      );
    }

    set({ tabs, splitGroups, activeSplitGroupId });
  },

  getProjectTabs: (projectId) => {
    const state = get();
    return Object.values(state.tabs).filter((t) => t.projectId === projectId);
  },

  requestCloseTab: (tabId) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;

    if (tab.isDirty) {
      set({ pendingCloseTabId: tabId });
    } else {
      get().closeTab(tabId);
    }
  },

  confirmCloseTab: () => {
    const { pendingCloseTabId } = get();
    if (!pendingCloseTabId) return;
    get().closeTab(pendingCloseTabId);
    set({ pendingCloseTabId: null });
  },

  cancelCloseTab: () => {
    set({ pendingCloseTabId: null });
  },
});
