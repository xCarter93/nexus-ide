import { type FC, useRef, useCallback } from 'react';
import { TooltipProvider } from '@renderer/components/ui/tooltip';
import { BackToCanvas } from './BackToCanvas';
import { FileTree, type FileTreeHandle } from '@renderer/components/project/FileTree';
import { ProjectToolbar } from '@renderer/components/project/ProjectToolbar';
import { useAppStore } from '@renderer/stores';

const LANG_MAP: Record<string, string> = {
  ts: 'typescript', tsx: 'typescriptreact', js: 'javascript', jsx: 'javascriptreact',
  json: 'json', css: 'css', scss: 'scss', less: 'less',
  html: 'html', htm: 'html', md: 'markdown', py: 'python',
  rs: 'rust', go: 'go', java: 'java', c: 'c', cpp: 'cpp',
  yml: 'yaml', yaml: 'yaml', toml: 'toml', xml: 'xml',
  sh: 'shell', bash: 'shell', zsh: 'shell',
  sql: 'sql', graphql: 'graphql', svg: 'xml',
};

interface IDESidebarProps {
  projectId: string;
}

export const IDESidebar: FC<IDESidebarProps> = ({ projectId }) => {
  const fileTreeRef = useRef<FileTreeHandle>(null);
  const project = useAppStore((s) => s.openProjects.find((p) => p.id === projectId));

  const handleFileOpen = useCallback(
    (filePath: string, isDoubleClick: boolean) => {
      const ext = filePath.split('.').pop()?.toLowerCase() ?? '';
      const language = LANG_MAP[ext] ?? 'plaintext';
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
  );
};
