import { useRef, useCallback, useState, useEffect } from 'react';
import { Tree, type TreeApi } from 'react-arborist';
import { toast } from 'sonner';
import type { FileEntry } from '@nexus-ide/shared';
import { FileTreeNode } from './FileTreeNode';
import { FileContextMenu } from './FileContextMenu';
import { useFileTree } from '@renderer/hooks/useFileTree';
import { useFileWatcher } from '@renderer/hooks/useFileWatcher';
import { useAppStore } from '@renderer/stores';

interface FileTreeProps {
  projectId: string;
  rootPath: string;
}

export function FileTree({ projectId, rootPath }: FileTreeProps) {
  const treeRef = useRef<TreeApi<FileEntry>>(null);
  const treeData = useAppStore((s) => s.treeData[projectId] ?? []);
  const {
    loadRootEntries,
    loadChildren,
    collapseFolder,
    handleCreate,
    handleRename,
    handleDelete,
    handleMove,
  } = useFileTree(projectId);

  // Load root entries on mount
  useEffect(() => {
    loadRootEntries(rootPath);
  }, [rootPath, loadRootEntries]);

  // Subscribe to watcher
  useFileWatcher(projectId, rootPath);

  // Context menu state
  const [contextTarget, setContextTarget] = useState<{ path: string; isDirectory: boolean } | null>(null);

  const onToggle = useCallback(async (id: string) => {
    // id is the full path. If opening, load children
    const node = treeRef.current?.get(id);
    if (node && !node.isOpen) {
      collapseFolder(id);
    } else {
      await loadChildren(id);
    }
  }, [loadChildren, collapseFolder]);

  // Delete with deferred trash and undo toast (per user decision)
  const handleDeleteWithUndo = useCallback((filePath: string) => {
    const fileName = filePath.split('/').pop() || filePath;
    let cancelled = false;

    toast(`Deleted "${fileName}"`, {
      action: {
        label: 'Undo',
        onClick: () => { cancelled = true; },
      },
      duration: 5000,
      onDismiss: () => {
        if (!cancelled) {
          handleDelete(filePath);
        }
      },
      onAutoClose: () => {
        if (!cancelled) {
          handleDelete(filePath);
        }
      },
    });
  }, [handleDelete]);

  return (
    <FileContextMenu
      filePath={contextTarget?.path ?? null}
      isDirectory={contextTarget?.isDirectory ?? false}
      onNewFile={() => {
        treeRef.current?.createLeaf();
      }}
      onNewFolder={() => {
        treeRef.current?.createInternal();
      }}
      onRename={() => {
        const focused = treeRef.current?.focusedNode;
        if (focused) focused.edit();
      }}
      onDelete={() => {
        if (contextTarget?.path) handleDeleteWithUndo(contextTarget.path);
      }}
      onCopyPath={() => {
        if (contextTarget?.path) navigator.clipboard.writeText(contextTarget.path);
      }}
      onRevealInFinder={() => {
        // Future: add 'fs:reveal' IPC channel for shell.showItemInFolder
      }}
    >
      <div
        className="nodrag nowheel overflow-auto"
        style={{ height: 400 }}
        onContextMenu={() => {
          const focused = treeRef.current?.focusedNode;
          if (focused) {
            setContextTarget({ path: focused.data.id, isDirectory: focused.data.isDirectory });
          } else {
            setContextTarget(null);
          }
        }}
      >
        <Tree<FileEntry>
          ref={treeRef}
          data={treeData}
          width={384}
          height={400}
          rowHeight={28}
          indent={16}
          openByDefault={false}
          onToggle={onToggle}
          onCreate={({ parentId, type }) => {
            const parentPath = parentId ?? rootPath;
            const name = type === 'internal' ? 'new-folder' : 'new-file';
            handleCreate(parentPath, type === 'internal' ? 'folder' : 'file', name);
            return null;
          }}
          onRename={({ id, name }) => {
            handleRename(id, name);
          }}
          onDelete={({ ids }) => {
            ids.forEach((id) => handleDeleteWithUndo(id));
          }}
          onMove={({ dragIds, parentId }) => {
            const destDir = parentId ?? rootPath;
            dragIds.forEach((srcPath) => handleMove(srcPath, destDir));
          }}
        >
          {FileTreeNode}
        </Tree>
      </div>
    </FileContextMenu>
  );
}
