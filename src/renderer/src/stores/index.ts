import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { ipcStorage } from './persistence';
import { createCanvasSlice, type CanvasSlice } from './canvas.slice';
import { createEditorSlice, type EditorSlice } from './editor.slice';
import { createTerminalSlice, type TerminalSlice } from './terminal.slice';
import { createAgentSlice, type AgentSlice } from './agent.slice';
import { createSettingsSlice, type SettingsSlice } from './settings.slice';
import { createProjectSlice, type ProjectSlice } from './project.slice';
import { createGitSlice, type GitSlice } from './git.slice';
import { createSearchSlice, type SearchSlice } from './search.slice';

export type AppStore = CanvasSlice & EditorSlice & TerminalSlice & AgentSlice & SettingsSlice & ProjectSlice & GitSlice & SearchSlice;

export const useAppStore = create<AppStore>()(
  persist(
    (...a) => ({
      ...createCanvasSlice(...a),
      ...createEditorSlice(...a),
      ...createTerminalSlice(...a),
      ...createAgentSlice(...a),
      ...createSettingsSlice(...a),
      ...createProjectSlice(...a),
      ...createGitSlice(...a),
      ...createSearchSlice(...a),
    }),
    {
      name: 'nexus-app-store',
      storage: createJSONStorage(() => ipcStorage),
      // Only persist settings slice for now -- canvas/editor/terminal/agent
      // will use dedicated persistence strategies in later phases
      partialize: (state) => ({
        settings: state.settings,
        openProjects: state.openProjects,
        recentProjects: state.recentProjects,
      }),
      merge: (persisted, current) => {
        const p = persisted as Partial<AppStore>;
        // Deduplicate openProjects by rootPath on hydration
        const seen = new Set<string>();
        const dedupedProjects = (p.openProjects ?? []).filter((proj) => {
          if (seen.has(proj.rootPath)) return false;
          seen.add(proj.rootPath);
          return true;
        });
        return { ...current, ...p, openProjects: dedupedProjects };
      },
    }
  )
);

// Selector hooks -- components import these, NOT useAppStore directly
export const useNodes = () => useAppStore((s) => s.nodes);
export const useEdges = () => useAppStore((s) => s.edges);
export const useSelectedNodeIds = () => useAppStore((s) => s.selectedNodeIds);
export const useViewport = () => useAppStore((s) => s.viewport);
export const useOpenTabs = () => useAppStore((s) => s.tabs);
export const useActiveTabId = (projectId: string) =>
  useAppStore((s) => {
    const groups = s.getProjectSplitGroups(projectId);
    const activeGroupId = s.getProjectActiveSplitGroupId(projectId);
    const group = groups.find((g) => g.id === activeGroupId);
    return group?.activeTabId ?? null;
  });
export const useSplitGroups = (projectId: string) => useAppStore((s) => s.getProjectSplitGroups(projectId));
export const useActiveSplitGroupId = (projectId: string) => useAppStore((s) => s.getProjectActiveSplitGroupId(projectId));
export const useSessions = () => useAppStore((s) => s.sessions);
export const useTerminalPanelVisible = () => useAppStore((s) => s.terminalPanelVisible);
export const useActiveTerminalSessionId = () => useAppStore((s) => s.activeSessionId);
export const useAgentSessions = () => useAppStore((s) => s.agentSessions);
export const useAgentSidebarVisible = () => useAppStore((s) => s.agentSidebarVisible);
export const useSidebarActiveAgentId = () => useAppStore((s) => s.sidebarActiveAgentId);
export const useSettings = () => useAppStore((s) => s.settings);
export const useOnNodesChange = () => useAppStore((s) => s.onNodesChange);
export const useOnEdgesChange = () => useAppStore((s) => s.onEdgesChange);
export const useOnConnect = () => useAppStore((s) => s.onConnect);
export const useOpenProjects = () => useAppStore((s) => s.openProjects);
export const useShowHiddenFiles = (projectId: string) => useAppStore((s) => s.showHiddenFiles[projectId] ?? true);
const EMPTY_TREE: never[] = [];
export const useTreeData = (projectId: string) => useAppStore((s) => s.treeData[projectId] ?? EMPTY_TREE);
export const useActiveProjectId = () => useAppStore((s) => s.activeProjectId);
export const usePinnedProjects = () => useAppStore((s) => s.pinnedProjects);
export const useRecentProjects = () => useAppStore((s) => s.recentProjects);
