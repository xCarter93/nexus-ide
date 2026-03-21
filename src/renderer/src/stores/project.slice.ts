import { type StateCreator } from 'zustand';
import { nanoid } from 'nanoid';
import type { ProjectInfo, FileEntry } from '@nexus-ide/shared';
import type { AppStore } from './index';

export interface ProjectSlice {
  // State
  openProjects: ProjectInfo[];
  showHiddenFiles: Record<string, boolean>; // projectId -> show hidden files
  expandedFolders: Record<string, Set<string>>; // projectId -> set of expanded folder paths
  treeData: Record<string, FileEntry[]>; // projectId -> root-level entries

  // Actions
  openProject: (rootPath: string) => string; // returns projectId
  closeProject: (projectId: string) => void;
  toggleHiddenFiles: (projectId: string) => void;
  setTreeData: (projectId: string, entries: FileEntry[]) => void;
  updateTreeChildren: (projectId: string, parentPath: string, children: FileEntry[]) => void;
  addExpandedFolder: (projectId: string, folderPath: string) => void;
  removeExpandedFolder: (projectId: string, folderPath: string) => void;
  collapseAllFolders: (projectId: string) => void;
}

export const createProjectSlice: StateCreator<AppStore, [], [], ProjectSlice> = (set) => ({
  openProjects: [],
  showHiddenFiles: {}, // per-project, defaults to true
  expandedFolders: {},
  treeData: {},

  openProject: (rootPath: string) => {
    const id = nanoid();
    const name = rootPath.split('/').pop() || rootPath;
    const project: ProjectInfo = { id, rootPath, name, openedAt: Date.now() };
    set((state) => ({
      openProjects: [...state.openProjects, project],
      treeData: { ...state.treeData, [id]: [] },
      expandedFolders: { ...state.expandedFolders, [id]: new Set() },
    }));
    return id;
  },

  closeProject: (projectId: string) => {
    set((state) => {
      const { [projectId]: _tree, ...restTree } = state.treeData;
      const { [projectId]: _expanded, ...restExpanded } = state.expandedFolders;
      return {
        openProjects: state.openProjects.filter((p) => p.id !== projectId),
        treeData: restTree,
        expandedFolders: restExpanded,
      };
    });
  },

  toggleHiddenFiles: (projectId: string) => {
    set((state) => {
      const current = state.showHiddenFiles[projectId] ?? true;
      return { showHiddenFiles: { ...state.showHiddenFiles, [projectId]: !current } };
    });
  },

  setTreeData: (projectId: string, entries: FileEntry[]) => {
    set((state) => ({
      treeData: { ...state.treeData, [projectId]: entries },
    }));
  },

  updateTreeChildren: (projectId: string, parentPath: string, children: FileEntry[]) => {
    set((state) => {
      const currentTree = state.treeData[projectId];
      if (!currentTree) return {};

      const updateChildren = (entries: FileEntry[]): FileEntry[] =>
        entries.map((entry) => {
          if (entry.id === parentPath) {
            return { ...entry, children };
          }
          if (entry.children && entry.children.length > 0) {
            return { ...entry, children: updateChildren(entry.children) };
          }
          return entry;
        });

      return {
        treeData: { ...state.treeData, [projectId]: updateChildren(currentTree) },
      };
    });
  },

  addExpandedFolder: (projectId: string, folderPath: string) => {
    set((state) => {
      const current = state.expandedFolders[projectId] ?? new Set();
      const updated = new Set(current);
      updated.add(folderPath);
      return { expandedFolders: { ...state.expandedFolders, [projectId]: updated } };
    });
  },

  removeExpandedFolder: (projectId: string, folderPath: string) => {
    set((state) => {
      const current = state.expandedFolders[projectId] ?? new Set();
      const updated = new Set(current);
      updated.delete(folderPath);
      return { expandedFolders: { ...state.expandedFolders, [projectId]: updated } };
    });
  },

  collapseAllFolders: (projectId: string) => {
    set((state) => ({
      expandedFolders: { ...state.expandedFolders, [projectId]: new Set() },
    }));
  },
});
