import { useCallback } from 'react';
import { useAppStore } from '@renderer/stores';
import type { FileEntry } from '@nexus-ide/shared';

// Inline path helpers since we're in renderer (no Node path module)
function pathJoin(...parts: string[]): string {
  return parts.join('/').replace(/\/+/g, '/');
}

export function useFileTree(projectId: string) {
  const setTreeData = useAppStore((s) => s.setTreeData);
  const updateTreeChildren = useAppStore((s) => s.updateTreeChildren);
  const addExpandedFolder = useAppStore((s) => s.addExpandedFolder);
  const removeExpandedFolder = useAppStore((s) => s.removeExpandedFolder);
  const showHiddenFiles = useAppStore((s) => s.showHiddenFiles[projectId] ?? true);

  const loadRootEntries = useCallback(async (rootPath: string) => {
    // Register root so assertValidPath allows access (needed after app restart).
    // Fire-and-forget — it just adds to an in-memory Set on the main process.
    window.nexus.invoke('fs:register-root', rootPath);
    const entries = await window.nexus.invoke('fs:readdir', rootPath);
    setTreeData(projectId, filterHidden(entries, showHiddenFiles));
  }, [projectId, setTreeData, showHiddenFiles]);

  const loadChildren = useCallback(async (folderPath: string) => {
    const entries = await window.nexus.invoke('fs:readdir', folderPath);
    updateTreeChildren(projectId, folderPath, filterHidden(entries, showHiddenFiles));
    addExpandedFolder(projectId, folderPath);
  }, [projectId, updateTreeChildren, addExpandedFolder, showHiddenFiles]);

  const collapseFolder = useCallback((folderPath: string) => {
    removeExpandedFolder(projectId, folderPath);
  }, [projectId, removeExpandedFolder]);

  const handleCreate = useCallback(async (parentPath: string, type: 'file' | 'folder', name: string) => {
    if (type === 'folder') {
      await window.nexus.invoke('fs:mkdir', parentPath, name);
    } else {
      await window.nexus.invoke('fs:create-file', pathJoin(parentPath, name));
    }
    // Refresh parent to show new entry
    await loadChildren(parentPath);
  }, [loadChildren]);

  const handleRename = useCallback(async (oldPath: string, newName: string) => {
    const parentDir = oldPath.substring(0, oldPath.lastIndexOf('/'));
    const newPath = pathJoin(parentDir, newName);
    await window.nexus.invoke('fs:rename', oldPath, newPath);
    // Refresh parent
    await loadChildren(parentDir);
  }, [loadChildren]);

  const handleDelete = useCallback(async (filePath: string) => {
    await window.nexus.invoke('fs:trash', filePath);
    // Tree will update via watcher, or we can refresh parent
    const parentDir = filePath.substring(0, filePath.lastIndexOf('/'));
    await loadChildren(parentDir);
  }, [loadChildren]);

  const handleMove = useCallback(async (srcPath: string, destDir: string) => {
    await window.nexus.invoke('fs:move', srcPath, destDir);
    // Refresh both source parent and dest
    const srcParent = srcPath.substring(0, srcPath.lastIndexOf('/'));
    await loadChildren(srcParent);
    await loadChildren(destDir);
  }, [loadChildren]);

  return {
    loadRootEntries,
    loadChildren,
    collapseFolder,
    handleCreate,
    handleRename,
    handleDelete,
    handleMove,
  };
}

function filterHidden(entries: FileEntry[], showHidden: boolean): FileEntry[] {
  if (showHidden) return entries;
  return entries.filter((e) => !e.name.startsWith('.'));
}
