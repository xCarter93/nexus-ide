import { describe, it, expect, beforeEach } from 'vitest';
import { createEditorSlice, type EditorSlice } from './editor.slice';

// Minimal store helper -- creates a standalone editor slice for testing
function createTestStore(): EditorSlice {
  let state: EditorSlice;

  const set = (updater: ((s: EditorSlice) => Partial<EditorSlice>) | Partial<EditorSlice>) => {
    const partial = typeof updater === 'function' ? updater(state) : updater;
    state = { ...state, ...partial } as EditorSlice;
  };

  const get = () => state;

  // Initialize the slice -- StateCreator expects (set, get, store) but we simplify for unit tests
  state = createEditorSlice(set as any, get as any, {} as any);

  return new Proxy({} as EditorSlice, {
    get: (_target, prop) => {
      const current = state[prop as keyof EditorSlice];
      if (typeof current === 'function') {
        return (...args: unknown[]) => (current as Function)(...args);
      }
      return current;
    },
  });
}

describe('EditorSlice', () => {
  let store: EditorSlice;

  beforeEach(() => {
    store = createTestStore();
  });

  describe('openTab', () => {
    it('replaces existing preview tab in the same split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const firstTabId = store.splitGroups[0].activeTabId!;
      expect(store.tabs[firstTabId].isPreview).toBe(true);

      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      // First preview should be replaced
      expect(store.tabs[firstTabId]).toBeUndefined();
      expect(store.splitGroups[0].tabIds).toHaveLength(1);
      const secondTabId = store.splitGroups[0].activeTabId!;
      expect(store.tabs[secondTabId].filePath).toBe('/b.ts');
      expect(store.tabs[secondTabId].isPreview).toBe(true);
    });

    it('focuses existing tab when file already open (deduplication)', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const tabId = store.splitGroups[0].activeTabId!;

      // Open a second file
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(Object.keys(store.tabs)).toHaveLength(2);

      // Try to open first file again -- should focus, not create new tab
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(Object.keys(store.tabs)).toHaveLength(2);
      expect(store.splitGroups[0].activeTabId).toBe(tabId);
    });

    it('promotes preview to persistent on double-click (isPreview=false)', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const tabId = store.splitGroups[0].activeTabId!;
      expect(store.tabs[tabId].isPreview).toBe(true);

      // Open same file with isPreview=false (double-click behavior)
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(store.tabs[tabId].isPreview).toBe(false);
    });

    it('creates a split group when none exist', () => {
      expect(store.splitGroups).toHaveLength(0);
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1' });
      expect(store.splitGroups).toHaveLength(1);
      expect(store.activeSplitGroupId).toBe(store.splitGroups[0].id);
    });
  });

  describe('closeTab', () => {
    it('removes tab from split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(store.splitGroups[0].tabIds).toHaveLength(2);

      const firstTabId = store.splitGroups[0].tabIds[0];
      store.closeTab(firstTabId);
      expect(store.splitGroups[0].tabIds).toHaveLength(1);
      expect(store.tabs[firstTabId]).toBeUndefined();
    });

    it('removes split group when last tab is closed', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const tabId = store.splitGroups[0].activeTabId!;
      store.closeTab(tabId);
      expect(store.splitGroups).toHaveLength(0);
      expect(store.activeSplitGroupId).toBeNull();
    });

    it('sets activeTabId to last tab when active tab is closed', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      const activeTabId = store.splitGroups[0].activeTabId!;
      expect(store.tabs[activeTabId].filePath).toBe('/c.ts');

      store.closeTab(activeTabId);
      const newActive = store.splitGroups[0].activeTabId!;
      expect(store.tabs[newActive].filePath).toBe('/b.ts');
    });
  });

  describe('splitRight', () => {
    it('creates new split group with duplicated tab', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(store.splitGroups).toHaveLength(1);

      store.splitRight();
      expect(store.splitGroups).toHaveLength(2);
      // New group should have a new tab with the same filePath
      const newGroup = store.splitGroups[1];
      const newTabId = newGroup.activeTabId!;
      expect(store.tabs[newTabId].filePath).toBe('/a.ts');
      // But it should be a different tab id
      expect(newTabId).not.toBe(store.splitGroups[0].tabIds[0]);
    });

    it('is no-op when 4 groups already exist', () => {
      // Create 4 split groups by opening tab then splitting
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.splitRight();
      store.splitRight();
      store.splitRight();
      expect(store.splitGroups).toHaveLength(4);

      store.splitRight();
      expect(store.splitGroups).toHaveLength(4); // No change
    });

    it('sets activeSplitGroupId to new group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const originalGroupId = store.splitGroups[0].id;

      store.splitRight();
      expect(store.activeSplitGroupId).not.toBe(originalGroupId);
      expect(store.activeSplitGroupId).toBe(store.splitGroups[1].id);
    });
  });

  describe('markDirty', () => {
    it('promotes preview tab when marked dirty', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const tabId = store.splitGroups[0].activeTabId!;
      expect(store.tabs[tabId].isPreview).toBe(true);

      store.markDirty(tabId, true);
      expect(store.tabs[tabId].isDirty).toBe(true);
      expect(store.tabs[tabId].isPreview).toBe(false);
    });

    it('sets isDirty flag without promoting persistent tabs', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const tabId = store.splitGroups[0].activeTabId!;

      store.markDirty(tabId, true);
      expect(store.tabs[tabId].isDirty).toBe(true);
      expect(store.tabs[tabId].isPreview).toBe(false);
    });
  });

  describe('reorderTab', () => {
    it('reorders tabs within a split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      const groupId = store.splitGroups[0].id;
      const originalOrder = [...store.splitGroups[0].tabIds];

      store.reorderTab(groupId, 0, 2);
      expect(store.splitGroups[0].tabIds[2]).toBe(originalOrder[0]);
    });
  });

  describe('moveTab', () => {
    it('moves tab to target split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.splitRight();

      const sourceGroup = store.splitGroups[0];
      const targetGroup = store.splitGroups[1];
      const tabToMove = sourceGroup.tabIds[0];

      store.moveTab(tabToMove, targetGroup.id);
      // Tab should be in target group
      const updatedTarget = store.splitGroups.find((g) => g.id === targetGroup.id)!;
      expect(updatedTarget.tabIds).toContain(tabToMove);
    });

    it('removes empty source group after moving last tab', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.splitRight();

      // Source group now has 1 tab (the original), target has the split copy
      const sourceGroup = store.splitGroups[0];
      const targetGroup = store.splitGroups[1];
      const tabToMove = sourceGroup.tabIds[0];

      store.moveTab(tabToMove, targetGroup.id);
      // Source group should be removed since it's empty
      expect(store.splitGroups).toHaveLength(1);
    });
  });

  describe('closeAllTabs', () => {
    it('clears all tabs for a given projectId', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      store.closeAllTabs('p1');
      const remaining = Object.values(store.tabs);
      expect(remaining).toHaveLength(1);
      expect(remaining[0].projectId).toBe('p2');
    });

    it('clears all tabs and groups when no projectId', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      store.closeAllTabs();
      expect(Object.keys(store.tabs)).toHaveLength(0);
      expect(store.splitGroups).toHaveLength(0);
    });
  });

  describe('promotePreview', () => {
    it('sets isPreview to false', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const tabId = store.splitGroups[0].activeTabId!;
      expect(store.tabs[tabId].isPreview).toBe(true);

      store.promotePreview(tabId);
      expect(store.tabs[tabId].isPreview).toBe(false);
    });
  });

  describe('getProjectTabs', () => {
    it('returns only tabs for the specified project', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      const p1Tabs = store.getProjectTabs('p1');
      expect(p1Tabs).toHaveLength(2);
      expect(p1Tabs.every((t) => t.projectId === 'p1')).toBe(true);
    });
  });

  describe('closeOtherTabs', () => {
    it('keeps only the specified tab in its split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      const keepTabId = store.splitGroups[0].tabIds[1]; // Keep b.ts
      store.closeOtherTabs(keepTabId);
      expect(store.splitGroups[0].tabIds).toHaveLength(1);
      expect(store.splitGroups[0].tabIds[0]).toBe(keepTabId);
    });
  });

  describe('closeSavedTabs', () => {
    it('removes all non-dirty tabs from specified group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      // Mark one tab dirty
      const dirtyTabId = store.splitGroups[0].tabIds[1];
      store.markDirty(dirtyTabId, true);

      const groupId = store.splitGroups[0].id;
      store.closeSavedTabs(groupId);

      expect(store.splitGroups[0].tabIds).toHaveLength(1);
      expect(store.splitGroups[0].tabIds[0]).toBe(dirtyTabId);
    });
  });
});
