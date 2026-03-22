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
  projectSplitGroups: Record<string, SplitGroup[]>;
  projectActiveSplitGroupId: Record<string, string | null>;

  getProjectSplitGroups: (projectId: string) => SplitGroup[];
  getProjectActiveSplitGroupId: (projectId: string) => string | null;

  openTab: (opts: {
    filePath: string;
    language: string;
    projectId: string;
    isPreview?: boolean;
  }) => void;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
  setActiveSplitGroup: (projectId: string, groupId: string) => void;
  markDirty: (tabId: string, dirty: boolean) => void;
  promotePreview: (tabId: string) => void;
  splitRight: (projectId: string) => void;
  moveTab: (tabId: string, targetGroupId: string, index?: number) => void;
  reorderTab: (projectId: string, groupId: string, fromIndex: number, toIndex: number) => void;
  closeAllTabs: (projectId?: string) => void;
  closeOtherTabs: (tabId: string) => void;
  closeSavedTabs: (groupId: string) => void;
  getProjectTabs: (projectId: string) => EditorTab[];

  pendingCloseTabId: string | null;
  requestCloseTab: (tabId: string) => void;
  confirmCloseTab: () => void;
  cancelCloseTab: () => void;
}

export const EMPTY_SPLIT_GROUPS: SplitGroup[] = [];

export const createEditorSlice: StateCreator<AppStore, [], [], EditorSlice> = (set, get) => ({
  tabs: {},
  projectSplitGroups: {},
  projectActiveSplitGroupId: {},
  pendingCloseTabId: null,

  getProjectSplitGroups: (projectId) => {
    return get().projectSplitGroups[projectId] ?? EMPTY_SPLIT_GROUPS;
  },

  getProjectActiveSplitGroupId: (projectId) => {
    return get().projectActiveSplitGroupId[projectId] ?? null;
  },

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

      const groups = state.projectSplitGroups[projectId] ?? [];
      // Find which group contains this tab and focus it
      const group = groups.find((g) => g.tabIds.includes(existingTab.id));
      set({
        tabs: Object.keys(updates).length > 0
          ? { ...state.tabs, [existingTab.id]: { ...existingTab, ...updates } }
          : state.tabs,
        projectActiveSplitGroupId: {
          ...state.projectActiveSplitGroupId,
          [projectId]: group ? group.id : (state.projectActiveSplitGroupId[projectId] ?? null),
        },
        projectSplitGroups: {
          ...state.projectSplitGroups,
          [projectId]: groups.map((g) =>
            g.id === group?.id ? { ...g, activeTabId: existingTab.id } : g
          ),
        },
      });
      return;
    }

    // Find active split group for this project
    let splitGroups = [...(state.projectSplitGroups[projectId] ?? [])];
    let activeSplitGroupId = state.projectActiveSplitGroupId[projectId] ?? null;
    const tabs = { ...state.tabs };

    // Create first split group if none exist for this project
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

    set({
      tabs,
      projectSplitGroups: { ...state.projectSplitGroups, [projectId]: splitGroups },
      projectActiveSplitGroupId: { ...state.projectActiveSplitGroupId, [projectId]: activeSplitGroupId },
    });
  },

  closeTab: (tabId) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;
    const projectId = tab.projectId;

    const tabs = { ...state.tabs };
    let splitGroups = (state.projectSplitGroups[projectId] ?? []).map((g) => ({ ...g, tabIds: [...g.tabIds] }));
    let activeSplitGroupId = state.projectActiveSplitGroupId[projectId] ?? null;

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

    set({
      tabs,
      projectSplitGroups: { ...state.projectSplitGroups, [projectId]: splitGroups },
      projectActiveSplitGroupId: { ...state.projectActiveSplitGroupId, [projectId]: activeSplitGroupId },
    });
  },

  setActiveTab: (tabId) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;
    const projectId = tab.projectId;

    const groups = state.projectSplitGroups[projectId] ?? [];
    const group = groups.find((g) => g.tabIds.includes(tabId));
    if (!group) return;

    set({
      projectSplitGroups: {
        ...state.projectSplitGroups,
        [projectId]: groups.map((g) =>
          g.id === group.id ? { ...g, activeTabId: tabId } : g
        ),
      },
      projectActiveSplitGroupId: {
        ...state.projectActiveSplitGroupId,
        [projectId]: group.id,
      },
    });
  },

  setActiveSplitGroup: (projectId, groupId) => {
    const state = get();
    set({
      projectActiveSplitGroupId: {
        ...state.projectActiveSplitGroupId,
        [projectId]: groupId,
      },
    });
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

  splitRight: (projectId) => {
    const state = get();
    const groups = state.projectSplitGroups[projectId] ?? [];
    if (groups.length >= 4) return;

    const activeSplitGroupId = state.projectActiveSplitGroupId[projectId] ?? null;
    const activeGroup = groups.find((g) => g.id === activeSplitGroupId);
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
    const activeGroupIndex = groups.findIndex((g) => g.id === activeSplitGroupId);
    const splitGroups = [...groups];
    splitGroups.splice(activeGroupIndex + 1, 0, newGroup);

    set({
      tabs: { ...state.tabs, [newTab.id]: newTab },
      projectSplitGroups: { ...state.projectSplitGroups, [projectId]: splitGroups },
      projectActiveSplitGroupId: { ...state.projectActiveSplitGroupId, [projectId]: newGroup.id },
    });
  },

  moveTab: (tabId, targetGroupId, index) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;
    const projectId = tab.projectId;

    let splitGroups = (state.projectSplitGroups[projectId] ?? []).map((g) => ({ ...g, tabIds: [...g.tabIds] }));
    let activeSplitGroupId = state.projectActiveSplitGroupId[projectId] ?? null;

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

    set({
      projectSplitGroups: { ...state.projectSplitGroups, [projectId]: splitGroups },
      projectActiveSplitGroupId: { ...state.projectActiveSplitGroupId, [projectId]: targetGroupId },
    });
  },

  reorderTab: (projectId, groupId, fromIndex, toIndex) => {
    const state = get();
    const groups = state.projectSplitGroups[projectId] ?? [];
    const splitGroups = groups.map((g) => {
      if (g.id !== groupId) return g;
      const tabIds = [...g.tabIds];
      const [moved] = tabIds.splice(fromIndex, 1);
      const adjustedTo = fromIndex < toIndex ? toIndex - 1 : toIndex;
      tabIds.splice(adjustedTo, 0, moved);
      return { ...g, tabIds };
    });

    set({
      projectSplitGroups: { ...state.projectSplitGroups, [projectId]: splitGroups },
    });
  },

  closeAllTabs: (projectId) => {
    const state = get();

    if (!projectId) {
      set({ tabs: {}, projectSplitGroups: {}, projectActiveSplitGroupId: {} });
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

    // Remove this project's split groups entirely
    const { [projectId]: _removed, ...restGroups } = state.projectSplitGroups;
    const { [projectId]: _removedActive, ...restActive } = state.projectActiveSplitGroupId;

    set({
      tabs,
      projectSplitGroups: restGroups,
      projectActiveSplitGroupId: restActive,
    });
  },

  closeOtherTabs: (tabId) => {
    const state = get();
    const tab = state.tabs[tabId];
    if (!tab) return;
    const projectId = tab.projectId;

    const groups = state.projectSplitGroups[projectId] ?? [];
    // Find the group containing this tab
    const group = groups.find((g) => g.tabIds.includes(tabId));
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
      projectSplitGroups: {
        ...state.projectSplitGroups,
        [projectId]: groups.map((g) =>
          g.id === group.id ? { ...g, tabIds: [tabId], activeTabId: tabId } : g
        ),
      },
    });
  },

  closeSavedTabs: (groupId) => {
    const state = get();

    // Find which project this group belongs to
    let projectId: string | null = null;
    for (const [pid, groups] of Object.entries(state.projectSplitGroups)) {
      if (groups.some((g) => g.id === groupId)) {
        projectId = pid;
        break;
      }
    }
    if (!projectId) return;

    const groups = state.projectSplitGroups[projectId] ?? [];
    const group = groups.find((g) => g.id === groupId);
    if (!group) return;

    const tabs = { ...state.tabs };
    const remainingTabIds = group.tabIds.filter((id) => tabs[id]?.isDirty);
    const removedTabIds = group.tabIds.filter((id) => !tabs[id]?.isDirty);

    for (const id of removedTabIds) {
      delete tabs[id];
    }

    let splitGroups: SplitGroup[];
    let activeSplitGroupId = state.projectActiveSplitGroupId[projectId] ?? null;

    if (remainingTabIds.length === 0) {
      // Remove empty group
      splitGroups = groups.filter((g) => g.id !== groupId);
      if (activeSplitGroupId === groupId) {
        activeSplitGroupId = splitGroups.length > 0 ? splitGroups[0].id : null;
      }
    } else {
      splitGroups = groups.map((g) =>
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

    set({
      tabs,
      projectSplitGroups: { ...state.projectSplitGroups, [projectId]: splitGroups },
      projectActiveSplitGroupId: { ...state.projectActiveSplitGroupId, [projectId]: activeSplitGroupId },
    });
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
