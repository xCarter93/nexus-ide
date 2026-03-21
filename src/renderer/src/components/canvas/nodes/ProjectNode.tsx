import { type NodeProps } from '@xyflow/react';
import { FolderOpen } from 'lucide-react';
import { memo, useEffect, useRef, useState } from 'react';
import { TooltipProvider } from '@renderer/components/ui/tooltip';
import { BaseNode } from './BaseNode';
import { FileTree, type FileTreeHandle } from '@renderer/components/project/FileTree';
import { ProjectToolbar } from '@renderer/components/project/ProjectToolbar';
import { ProjectErrorState } from '@renderer/components/project/ProjectErrorState';
import { useAppStore } from '@renderer/stores';

function ProjectNodeComponent({ id, data, selected }: NodeProps) {
  const projectId = data.projectId as string | undefined;
  const rootPath = data.rootPath as string | undefined;
  const removeNode = useAppStore((s) => s.removeNode);
  const [folderExists, setFolderExists] = useState(true);
  const fileTreeRef = useRef<FileTreeHandle>(null);

  const title = rootPath ? (rootPath as string).split('/').pop() || 'Project' : 'Project Node';

  // Check if folder exists
  useEffect(() => {
    if (!rootPath) return;
    window.nexus.invoke('fs:exists', rootPath as string).then(setFolderExists);
  }, [rootPath]);

  const handleRelocate = async () => {
    const newPath = await window.nexus.invoke('fs:open-folder-dialog');
    if (newPath) {
      useAppStore.getState().setNodes(
        useAppStore.getState().nodes.map((n) =>
          n.id === id ? { ...n, data: { ...n.data, rootPath: newPath } } : n
        )
      );
    }
  };

  // No project assigned yet -- empty state
  if (!projectId || !rootPath) {
    return (
      <BaseNode
        icon={<FolderOpen className="h-4 w-4" />}
        title="Project Node"
        headerColor="oklch(0.65 0.17 155)"
        selected={!!selected}
      >
        <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
          <p className="text-ide-body text-muted-foreground">No folder selected</p>
          <p className="text-ide-label text-muted-foreground">
            Click &quot;Open Project&quot; in the toolbar or use Cmd+O to open a folder.
          </p>
        </div>
      </BaseNode>
    );
  }

  // Folder not found
  if (!folderExists) {
    return (
      <BaseNode
        icon={<FolderOpen className="h-4 w-4" />}
        title={title}
        headerColor="oklch(0.65 0.17 155)"
        selected={!!selected}
      >
        <ProjectErrorState
          path={rootPath as string}
          onRelocate={handleRelocate}
          onRemove={() => removeNode(id)}
        />
      </BaseNode>
    );
  }

  return (
    <TooltipProvider>
      <BaseNode
        icon={<FolderOpen className="h-4 w-4" />}
        title={title}
        headerColor="oklch(0.65 0.17 155)"
        selected={!!selected}
      >
        <ProjectToolbar
          projectId={projectId as string}
          onCollapseAll={() => fileTreeRef.current?.collapseAll()}
          onNewFile={() => fileTreeRef.current?.createFile()}
          onNewFolder={() => fileTreeRef.current?.createFolder()}
        />
        <FileTree
          ref={fileTreeRef}
          projectId={projectId as string}
          rootPath={rootPath as string}
        />
      </BaseNode>
    </TooltipProvider>
  );
}

export const ProjectNode = memo(ProjectNodeComponent);
