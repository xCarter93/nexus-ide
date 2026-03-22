import { describe, it } from 'vitest';

describe('EditorSlice', () => {
  describe('openTab', () => {
    it.todo('replaces existing preview tab in the same split group');
    it.todo('focuses existing tab when file already open (deduplication)');
    it.todo('promotes preview to persistent on double-click');
  });

  describe('closeTab', () => {
    it.todo('removes tab from split group');
    it.todo('removes split group when last tab is closed');
  });

  describe('splitRight', () => {
    it.todo('creates new split group with duplicated tab');
    it.todo('is no-op when 4 groups already exist');
  });

  describe('markDirty', () => {
    it.todo('promotes preview tab when marked dirty');
  });

  describe('reorderTab', () => {
    it.todo('reorders tabs within a split group');
  });

  describe('moveTab', () => {
    it.todo('moves tab to target split group');
  });

  describe('closeAllTabs', () => {
    it.todo('clears all tabs for a given projectId');
  });
});
