import { type StateCreator } from 'zustand';
import type { AppStore } from './index';
import type { GitStatus, BranchInfo, CommitInfo } from '@nexus-ide/shared';

export interface GitDiffTab {
  projectPath: string;
  filePath: string;
  original: string;
  modified: string;
  language: string;
}

export interface GitConflictTab {
  projectPath: string;
  filePath: string;
  content: string;
}

export interface GitSlice {
  // State
  gitStatus: Record<string, GitStatus>;
  gitBranches: Record<string, BranchInfo>;
  gitLog: Record<string, CommitInfo[]>;
  gitIsRepo: Record<string, boolean>;
  gitLoading: Record<string, boolean>;
  activeSidebarTab: 'explorer' | 'git' | 'search';

  // Diff viewer state
  activeDiffTab: GitDiffTab | null;
  openGitDiffTab: (projectPath: string, filePath: string) => Promise<void>;
  openCommitDiffTab: (projectPath: string, commitHash: string) => Promise<void>;
  closeGitDiffTab: () => void;

  // Conflict resolver state
  activeConflictTab: GitConflictTab | null;
  openGitConflictTab: (projectPath: string, filePath: string) => Promise<void>;
  closeGitConflictTab: () => void;

  // Actions
  setGitStatus: (projectPath: string, status: GitStatus) => void;
  setGitBranches: (projectPath: string, branches: BranchInfo) => void;
  setGitLog: (projectPath: string, log: CommitInfo[]) => void;
  setGitIsRepo: (projectPath: string, isRepo: boolean) => void;
  setGitLoading: (projectPath: string, loading: boolean) => void;
  setActiveSidebarTab: (tab: 'explorer' | 'git' | 'search') => void;
  refreshGitStatus: (projectPath: string) => Promise<void>;
  refreshGitBranches: (projectPath: string) => Promise<void>;
  refreshGitLog: (projectPath: string, limit?: number) => Promise<void>;
  checkIsGitRepo: (projectPath: string) => Promise<void>;
  startGitWatcher: (projectPath: string) => Promise<void>;
}

export const createGitSlice: StateCreator<AppStore, [], [], GitSlice> = (set, get) => ({
  // Default state
  gitStatus: {},
  gitBranches: {},
  gitLog: {},
  gitIsRepo: {},
  gitLoading: {},
  activeSidebarTab: 'explorer',

  // Diff viewer state
  activeDiffTab: null,
  activeConflictTab: null,

  openGitDiffTab: async (projectPath, filePath) => {
    try {
      // Check if this file has conflict status -- route to conflict resolver instead
      const status = get().gitStatus[projectPath];
      const allFiles = [...(status?.staged ?? []), ...(status?.unstaged ?? [])];
      const file = allFiles.find((f) => f.path === filePath);

      if (file?.status === 'conflict') {
        await get().openGitConflictTab(projectPath, filePath);
        return;
      }

      const result = await window.nexus.invoke('git:diff', projectPath, filePath);
      set({
        activeDiffTab: {
          projectPath,
          filePath,
          original: result.original,
          modified: result.modified,
          language: result.language,
        },
        activeConflictTab: null,
      });
    } catch (err) {
      console.error('Failed to open git diff tab:', err);
    }
  },

  openCommitDiffTab: async (projectPath, commitHash) => {
    try {
      const result = await window.nexus.invoke('git:commit-diff', projectPath, commitHash);
      if (result.files.length > 0) {
        const first = result.files[0];
        set({
          activeDiffTab: {
            projectPath,
            filePath: first.filePath,
            original: first.original,
            modified: first.modified,
            language: first.language,
          },
          activeConflictTab: null,
        });
      }
    } catch (err) {
      console.error('[git] Failed to load commit diff:', err);
    }
  },

  closeGitDiffTab: () => {
    set({ activeDiffTab: null });
  },

  openGitConflictTab: async (projectPath, filePath) => {
    try {
      const content = await window.nexus.invoke('fs:read-file', filePath);
      set({
        activeConflictTab: {
          projectPath,
          filePath,
          content,
        },
        activeDiffTab: null,
      });
    } catch (err) {
      console.error('Failed to open conflict tab:', err);
    }
  },

  closeGitConflictTab: () => {
    set({ activeConflictTab: null });
  },

  // Simple setters
  setGitStatus: (projectPath, status) =>
    set((state) => ({
      gitStatus: { ...state.gitStatus, [projectPath]: status },
    })),

  setGitBranches: (projectPath, branches) =>
    set((state) => ({
      gitBranches: { ...state.gitBranches, [projectPath]: branches },
    })),

  setGitLog: (projectPath, log) =>
    set((state) => ({
      gitLog: { ...state.gitLog, [projectPath]: log },
    })),

  setGitIsRepo: (projectPath, isRepo) =>
    set((state) => ({
      gitIsRepo: { ...state.gitIsRepo, [projectPath]: isRepo },
    })),

  setGitLoading: (projectPath, loading) =>
    set((state) => ({
      gitLoading: { ...state.gitLoading, [projectPath]: loading },
    })),

  setActiveSidebarTab: (tab) => set({ activeSidebarTab: tab }),

  // Async actions
  refreshGitStatus: async (projectPath) => {
    set((state) => ({
      gitLoading: { ...state.gitLoading, [projectPath]: true },
    }));
    try {
      const status = await window.nexus.invoke('git:status', projectPath);
      set((state) => ({
        gitStatus: { ...state.gitStatus, [projectPath]: status },
        gitLoading: { ...state.gitLoading, [projectPath]: false },
      }));
    } catch (err) {
      console.error('Failed to refresh git status:', err);
      set((state) => ({
        gitLoading: { ...state.gitLoading, [projectPath]: false },
      }));
    }
  },

  refreshGitBranches: async (projectPath) => {
    try {
      const branches = await window.nexus.invoke('git:branches', projectPath);
      set((state) => ({
        gitBranches: { ...state.gitBranches, [projectPath]: branches },
      }));
    } catch (err) {
      console.error('Failed to refresh git branches:', err);
    }
  },

  refreshGitLog: async (projectPath, limit = 50) => {
    try {
      const log = await window.nexus.invoke('git:log', projectPath, limit);
      set((state) => ({
        gitLog: { ...state.gitLog, [projectPath]: log },
      }));
    } catch (err) {
      console.error('Failed to refresh git log:', err);
    }
  },

  checkIsGitRepo: async (projectPath) => {
    try {
      const isRepo = await window.nexus.invoke('git:is-repo', projectPath);
      set((state) => ({
        gitIsRepo: { ...state.gitIsRepo, [projectPath]: isRepo },
      }));
    } catch (err) {
      console.error('Failed to check git repo:', err);
      set((state) => ({
        gitIsRepo: { ...state.gitIsRepo, [projectPath]: false },
      }));
    }
  },

  startGitWatcher: async (projectPath) => {
    try {
      await window.nexus.invoke('git:watch', projectPath);
    } catch (err) {
      console.error('Failed to start git watcher:', err);
    }
  },
});
