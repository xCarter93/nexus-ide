import { useEffect } from 'react';
import { useAppStore } from '@renderer/stores';

export function useFileWatcher(projectId: string, rootPath: string) {
  const setTreeData = useAppStore((s) => s.setTreeData);
  const showHiddenFiles = useAppStore((s) => s.showHiddenFiles[projectId] ?? true);

  useEffect(() => {
    if (!projectId || !rootPath) return;

    // Start watching
    window.nexus.invoke('fs:watch', projectId, rootPath);

    // Listen for change events
    const unsubscribe = window.nexus.on('fs:changed', (data) => {
      if (data.projectId === projectId) {
        // On any change, refresh root entries
        // A more granular approach would refresh only affected subtrees,
        // but full refresh is simple and correct for MVP
        window.nexus.invoke('fs:readdir', rootPath).then((entries) => {
          const filtered = showHiddenFiles
            ? entries
            : entries.filter((e) => !e.name.startsWith('.'));
          setTreeData(projectId, filtered);
        });
      }
    });

    return () => {
      unsubscribe();
      window.nexus.invoke('fs:unwatch', projectId);
    };
  }, [projectId, rootPath, setTreeData, showHiddenFiles]);
}
