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
      const groups = store.getProjectSplitGroups('p1');
      const firstTabId = groups[0].activeTabId!;
      expect(store.tabs[firstTabId].isPreview).toBe(true);

      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      // First preview should be replaced
      expect(store.tabs[firstTabId]).toBeUndefined();
      const groups2 = store.getProjectSplitGroups('p1');
      expect(groups2[0].tabIds).toHaveLength(1);
      const secondTabId = groups2[0].activeTabId!;
      expect(store.tabs[secondTabId].filePath).toBe('/b.ts');
      expect(store.tabs[secondTabId].isPreview).toBe(true);
    });

    it('focuses existing tab when file already open (deduplication)', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const groups = store.getProjectSplitGroups('p1');
      const tabId = groups[0].activeTabId!;

      // Open a second file
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(Object.keys(store.tabs)).toHaveLength(2);

      // Try to open first file again -- should focus, not create new tab
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(Object.keys(store.tabs)).toHaveLength(2);
      const groups2 = store.getProjectSplitGroups('p1');
      expect(groups2[0].activeTabId).toBe(tabId);
    });

    it('promotes preview to persistent on double-click (isPreview=false)', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const groups = store.getProjectSplitGroups('p1');
      const tabId = groups[0].activeTabId!;
      expect(store.tabs[tabId].isPreview).toBe(true);

      // Open same file with isPreview=false (double-click behavior)
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(store.tabs[tabId].isPreview).toBe(false);
    });

    it('creates a split group when none exist', () => {
      expect(store.getProjectSplitGroups('p1')).toHaveLength(0);
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1' });
      const groups = store.getProjectSplitGroups('p1');
      expect(groups).toHaveLength(1);
      expect(store.getProjectActiveSplitGroupId('p1')).toBe(groups[0].id);
    });
  });

  describe('closeTab', () => {
    it('removes tab from split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const groups = store.getProjectSplitGroups('p1');
      expect(groups[0].tabIds).toHaveLength(2);

      const firstTabId = groups[0].tabIds[0];
      store.closeTab(firstTabId);
      const groups2 = store.getProjectSplitGroups('p1');
      expect(groups2[0].tabIds).toHaveLength(1);
      expect(store.tabs[firstTabId]).toBeUndefined();
    });

    it('removes split group when last tab is closed', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const groups = store.getProjectSplitGroups('p1');
      const tabId = groups[0].activeTabId!;
      store.closeTab(tabId);
      expect(store.getProjectSplitGroups('p1')).toHaveLength(0);
      expect(store.getProjectActiveSplitGroupId('p1')).toBeNull();
    });

    it('sets activeTabId to last tab when active tab is closed', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      const groups = store.getProjectSplitGroups('p1');
      const activeTabId = groups[0].activeTabId!;
      expect(store.tabs[activeTabId].filePath).toBe('/c.ts');

      store.closeTab(activeTabId);
      const groups2 = store.getProjectSplitGroups('p1');
      const newActive = groups2[0].activeTabId!;
      expect(store.tabs[newActive].filePath).toBe('/b.ts');
    });
  });

  describe('splitRight', () => {
    it('creates new split group with duplicated tab', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(store.getProjectSplitGroups('p1')).toHaveLength(1);

      store.splitRight('p1');
      const groups = store.getProjectSplitGroups('p1');
      expect(groups).toHaveLength(2);
      // New group should have a new tab with the same filePath
      const newGroup = groups[1];
      const newTabId = newGroup.activeTabId!;
      expect(store.tabs[newTabId].filePath).toBe('/a.ts');
      // But it should be a different tab id
      expect(newTabId).not.toBe(groups[0].tabIds[0]);
    });

    it('is no-op when 4 groups already exist', () => {
      // Create 4 split groups by opening tab then splitting
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.splitRight('p1');
      store.splitRight('p1');
      store.splitRight('p1');
      expect(store.getProjectSplitGroups('p1')).toHaveLength(4);

      store.splitRight('p1');
      expect(store.getProjectSplitGroups('p1')).toHaveLength(4); // No change
    });

    it('sets activeSplitGroupId to new group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const originalGroupId = store.getProjectSplitGroups('p1')[0].id;

      store.splitRight('p1');
      const groups = store.getProjectSplitGroups('p1');
      expect(store.getProjectActiveSplitGroupId('p1')).not.toBe(originalGroupId);
      expect(store.getProjectActiveSplitGroupId('p1')).toBe(groups[1].id);
    });
  });

  describe('markDirty', () => {
    it('promotes preview tab when marked dirty', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const groups = store.getProjectSplitGroups('p1');
      const tabId = groups[0].activeTabId!;
      expect(store.tabs[tabId].isPreview).toBe(true);

      store.markDirty(tabId, true);
      expect(store.tabs[tabId].isDirty).toBe(true);
      expect(store.tabs[tabId].isPreview).toBe(false);
    });

    it('sets isDirty flag without promoting persistent tabs', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      const groups = store.getProjectSplitGroups('p1');
      const tabId = groups[0].activeTabId!;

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

      const groups = store.getProjectSplitGroups('p1');
      const groupId = groups[0].id;
      const originalOrder = [...groups[0].tabIds];

      store.reorderTab('p1', groupId, 0, 2);
      const groups2 = store.getProjectSplitGroups('p1');
      // [a,b,c] -> remove a -> [b,c] -> insert a at adjustedTo(1) -> [b,a,c]
      expect(groups2[0].tabIds[1]).toBe(originalOrder[0]);
    });
  });

  describe('moveTab', () => {
    it('moves tab to target split group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.splitRight('p1');

      const groups = store.getProjectSplitGroups('p1');
      const sourceGroup = groups[0];
      const targetGroup = groups[1];
      const tabToMove = sourceGroup.tabIds[0];

      store.moveTab(tabToMove, targetGroup.id);
      // Tab should be in target group
      const groups2 = store.getProjectSplitGroups('p1');
      const updatedTarget = groups2.find((g) => g.id === targetGroup.id)!;
      expect(updatedTarget.tabIds).toContain(tabToMove);
    });

    it('removes empty source group after moving last tab', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.splitRight('p1');

      // Source group now has 1 tab (the original), target has the split copy
      const groups = store.getProjectSplitGroups('p1');
      const sourceGroup = groups[0];
      const targetGroup = groups[1];
      const tabToMove = sourceGroup.tabIds[0];

      store.moveTab(tabToMove, targetGroup.id);
      // Source group should be removed since it's empty
      expect(store.getProjectSplitGroups('p1')).toHaveLength(1);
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
      expect(store.getProjectSplitGroups('p1')).toHaveLength(0);
      expect(store.getProjectSplitGroups('p2')).toHaveLength(0);
    });
  });

  describe('promotePreview', () => {
    it('sets isPreview to false', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: true });
      const groups = store.getProjectSplitGroups('p1');
      const tabId = groups[0].activeTabId!;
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

      const groups = store.getProjectSplitGroups('p1');
      const keepTabId = groups[0].tabIds[1]; // Keep b.ts
      store.closeOtherTabs(keepTabId);
      const groups2 = store.getProjectSplitGroups('p1');
      expect(groups2[0].tabIds).toHaveLength(1);
      expect(groups2[0].tabIds[0]).toBe(keepTabId);
    });
  });

  describe('closeSavedTabs', () => {
    it('removes all non-dirty tabs from specified group', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/c.ts', language: 'typescript', projectId: 'p1', isPreview: false });

      // Mark one tab dirty
      const groups = store.getProjectSplitGroups('p1');
      const dirtyTabId = groups[0].tabIds[1];
      store.markDirty(dirtyTabId, true);

      const groupId = groups[0].id;
      store.closeSavedTabs(groupId);

      const groups2 = store.getProjectSplitGroups('p1');
      expect(groups2[0].tabIds).toHaveLength(1);
      expect(groups2[0].tabIds[0]).toBe(dirtyTabId);
    });
  });

  // === Per-project isolation tests ===

  describe('per-project isolation', () => {
    it('opening a tab for project-A creates a split group under project-A key, not globally', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      expect(store.getProjectSplitGroups('p1')).toHaveLength(1);
      expect(store.getProjectSplitGroups('p2')).toHaveLength(0);
    });

    it('opening tabs for project-A and project-B results in separate split groups per project', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      const p1Groups = store.getProjectSplitGroups('p1');
      const p2Groups = store.getProjectSplitGroups('p2');

      expect(p1Groups).toHaveLength(1);
      expect(p2Groups).toHaveLength(1);
      expect(p1Groups[0].id).not.toBe(p2Groups[0].id);
    });

    it('setActiveTab for a tab in project-A does not affect project-B active tab', () => {
      store.openTab({ filePath: '/a1.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/a2.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b1.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      const p2Groups = store.getProjectSplitGroups('p2');
      const p2ActiveBefore = p2Groups[0].activeTabId;

      // Set active tab in p1
      const p1Groups = store.getProjectSplitGroups('p1');
      const firstP1Tab = p1Groups[0].tabIds[0];
      store.setActiveTab(firstP1Tab);

      // p2's active tab should be unchanged
      const p2GroupsAfter = store.getProjectSplitGroups('p2');
      expect(p2GroupsAfter[0].activeTabId).toBe(p2ActiveBefore);
    });

    it('closeTab in project-A does not affect project-B groups', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      const p1Groups = store.getProjectSplitGroups('p1');
      store.closeTab(p1Groups[0].tabIds[0]);

      expect(store.getProjectSplitGroups('p1')).toHaveLength(0);
      expect(store.getProjectSplitGroups('p2')).toHaveLength(1);
    });

    it('splitRight creates new group under the correct project key', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      store.splitRight('p1');

      expect(store.getProjectSplitGroups('p1')).toHaveLength(2);
      expect(store.getProjectSplitGroups('p2')).toHaveLength(1);
    });

    it('closeAllTabs(projectId) only removes that project groups', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });

      store.closeAllTabs('p1');

      expect(store.getProjectSplitGroups('p1')).toHaveLength(0);
      expect(store.getProjectSplitGroups('p2')).toHaveLength(1);
      expect(Object.values(store.tabs).filter((t) => t.projectId === 'p1')).toHaveLength(0);
      expect(Object.values(store.tabs).filter((t) => t.projectId === 'p2')).toHaveLength(1);
    });

    it('getProjectSplitGroups(projectId) returns only that project groups', () => {
      store.openTab({ filePath: '/a.ts', language: 'typescript', projectId: 'p1', isPreview: false });
      store.openTab({ filePath: '/b.ts', language: 'typescript', projectId: 'p2', isPreview: false });
      store.splitRight('p1');

      const p1Groups = store.getProjectSplitGroups('p1');
      const p2Groups = store.getProjectSplitGroups('p2');

      expect(p1Groups).toHaveLength(2);
      expect(p2Groups).toHaveLength(1);
    });
  });
});
