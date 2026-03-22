import { useRef, useCallback, useState, useEffect, useImperativeHandle, forwardRef } from 'react';
import { Tree, type TreeApi } from 'react-arborist';
import { toast } from 'sonner';
import type { FileEntry } from '@nexus-ide/shared';
import { FileTreeNode } from './FileTreeNode';
import { FileContextMenu } from './FileContextMenu';
import { useFileTree } from '@renderer/hooks/useFileTree';
import { useFileWatcher } from '@renderer/hooks/useFileWatcher';
import { useAppStore } from '@renderer/stores';

export interface FileTreeHandle {
  collapseAll: () => void;
  createFile: () => void;
  createFolder: () => void;
}

interface FileTreeProps {
  projectId: string;
  rootPath: string;
  onFileOpen?: (filePath: string, isDoubleClick: boolean) => void;
}

const EMPTY_TREE: FileEntry[] = [];

export const FileTree = forwardRef<FileTreeHandle, FileTreeProps>(function FileTree({ projectId, rootPath, onFileOpen }, ref) {
  const treeRef = useRef<TreeApi<FileEntry> | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 384, height: 400 });
  const treeData = useAppStore((s) => s.treeData[projectId] ?? EMPTY_TREE);

  // Observe container size so Tree fills available space
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setDimensions({ width, height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const {
    loadRootEntries,
    loadChildren,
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

  // Keep a stable ref to loadChildren to avoid stale closures in onToggle
  const loadChildrenRef = useRef(loadChildren);
  loadChildrenRef.current = loadChildren;

  // Handle folder toggle — load children when a folder is opened
  const onToggle = useCallback(async (id: string) => {
    // Skip react-arborist's internal root node
    if (!id.startsWith('/')) return;
    const tree = treeRef.current;
    if (!tree) return;
    // After react-arborist dispatches, isOpen reflects the NEW state
    if (tree.isOpen(id)) {
      try {
        await loadChildrenRef.current(id);
      } catch (err) {
        console.error('Failed to load children for', id, err);
      }
    }
  }, []);

  // Expose imperative methods to parent
  useImperativeHandle(ref, () => ({
    collapseAll: () => treeRef.current?.closeAll(),
    createFile: () => treeRef.current?.createLeaf(),
    createFolder: () => treeRef.current?.createInternal(),
  }));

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
        ref={containerRef}
        className="nodrag nowheel h-full w-full"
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
          width={dimensions.width}
          height={dimensions.height}
          rowHeight={28}
          indent={16}
          openByDefault={false}
          disableEdit={true}
          onToggle={onToggle}
          onSelect={(nodes) => {
            // Single-click: open as preview (file nodes only)
            if (onFileOpen && nodes.length === 1) {
              const node = nodes[0];
              if (node && node.isLeaf) {
                onFileOpen(node.data.id, false);
              }
            }
          }}
          onActivate={(node) => {
            // Double-click/Enter: open as persistent tab (file nodes only)
            if (onFileOpen && node.isLeaf) {
              onFileOpen(node.data.id, true);
            }
          }}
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
});
