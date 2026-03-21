import { describe, it } from 'vitest';

describe('project.slice', () => {
  describe('activeProjectId', () => {
    it.todo('defaults to null (canvas mode)');
    it.todo('setActiveProject sets activeProjectId to a project ID');
    it.todo('setActiveProject(null) returns to canvas mode');
  });

  describe('pinnedProjects', () => {
    it.todo('defaults to empty array');
    it.todo('togglePinProject adds a project ID');
    it.todo('togglePinProject removes a project ID if already pinned');
  });

  describe('recentProjects', () => {
    it.todo('defaults to empty array');
    it.todo('openProject adds to recentProjects with lastOpened timestamp');
    it.todo('recentProjects deduplicates by rootPath');
    it.todo('recentProjects caps at 10 entries');
  });
});
