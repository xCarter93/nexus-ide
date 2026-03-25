import { type FC, useRef, useCallback } from 'react';
import { TooltipProvider } from '@renderer/components/ui/tooltip';
import { BackToCanvas } from './BackToCanvas';
import { SidebarTabs } from './SidebarTabs';
import { FileTree, type FileTreeHandle } from '@renderer/components/project/FileTree';
import { ProjectToolbar } from '@renderer/components/project/ProjectToolbar';
import { GitPanel } from '@renderer/components/git/GitPanel';
import { SearchPanel } from '@renderer/components/search/SearchPanel';
import { useAppStore } from '@renderer/stores';
import { detectLanguage } from '@renderer/lib/language-detect';

interface IDESidebarProps {
  projectId: string;
}

export const IDESidebar: FC<IDESidebarProps> = ({ projectId }) => {
  const fileTreeRef = useRef<FileTreeHandle>(null);
  const project = useAppStore((s) => s.openProjects.find((p) => p.id === projectId));
  const activeSidebarTab = useAppStore((s) => s.activeSidebarTab);

  const handleFileOpen = useCallback(
    (filePath: string, isDoubleClick: boolean) => {
      const language = detectLanguage(filePath);
      useAppStore.getState().openTab({
        filePath,
        language,
        projectId,
        isPreview: !isDoubleClick,
      });
    },
    [projectId]
  );

  if (!project) return null;

  return (
    <div className="h-full flex flex-col bg-sidebar">
      {/* Back to Canvas */}
      <BackToCanvas />

      {/* Tab bar */}
      <TooltipProvider>
        <SidebarTabs />
      </TooltipProvider>

      {/* Explorer tab */}
      <div
        className="flex-1 flex flex-col overflow-hidden"
        style={{ display: activeSidebarTab === 'explorer' ? 'flex' : 'none' }}
      >
        {/* Project name header */}
        <div className="px-4 py-2 border-b border-sidebar-border">
          <span className="text-ide-heading font-semibold text-foreground truncate block">
            {project.name}
          </span>
        </div>

        {/* Section header */}
        <div className="px-4 py-1.5">
          <span className="text-ide-label uppercase text-muted-foreground tracking-wider">Files</span>
        </div>

        {/* Toolbar */}
        <div className="px-2">
          <ProjectToolbar
            projectId={projectId}
            onCollapseAll={() => fileTreeRef.current?.collapseAll()}
            onNewFile={() => fileTreeRef.current?.createFile()}
            onNewFolder={() => fileTreeRef.current?.createFolder()}
          />
        </div>

        {/* File tree -- fills remaining space via flex-1 + fillFlexParent on Tree */}
        <div className="flex-1 overflow-hidden">
          <TooltipProvider>
            <FileTree
              ref={fileTreeRef}
              projectId={projectId}
              rootPath={project.rootPath}
              onFileOpen={handleFileOpen}
            />
          </TooltipProvider>
        </div>
      </div>

      {/* Git tab */}
      <div
        className="flex-1 flex flex-col overflow-hidden"
        style={{ display: activeSidebarTab === 'git' ? 'flex' : 'none' }}
      >
        <GitPanel projectPath={project.rootPath} />
      </div>

      {/* Search tab */}
      <div
        className="flex-1 flex flex-col overflow-hidden"
        style={{ display: activeSidebarTab === 'search' ? 'flex' : 'none' }}
      >
        <SearchPanel projectId={projectId} />
      </div>
    </div>
  );
};
