import { useEffect } from 'react';
import { useAppStore } from '@renderer/stores';

/**
 * Syncs EditorNode lifecycle on the canvas with tab state:
 * - Creates an EditorNode when the first tab is opened for a project
 * - Removes the EditorNode when all tabs are closed for a project
 */
export function useEditorNodeSync(projectId: string | null): void {
  const tabs = useAppStore((s) => s.tabs);
  const nodes = useAppStore((s) => s.nodes);

  useEffect(() => {
    if (!projectId) return;

    const projectTabs = Object.values(tabs).filter((t) => t.projectId === projectId);
    const editorNodeId = `editor-${projectId}`;
    const editorNodeExists = nodes.some((n) => n.id === editorNodeId);

    if (projectTabs.length > 0 && !editorNodeExists) {
      // Find the project's isolate to use as parent
      const isolateNode = nodes.find(
        (n) => n.type === 'projectIsolate' && n.id.includes(projectId)
      );
      if (isolateNode) {
        const currentNodes = useAppStore.getState().nodes;
        useAppStore.getState().setNodes([
          ...currentNodes,
          {
            id: editorNodeId,
            type: 'editor',
            position: { x: 220, y: 10 },
            parentId: isolateNode.id,
            extent: 'parent' as const,
            expandParent: true,
            data: { label: 'Editor', projectId },
          },
        ]);
      }
    } else if (projectTabs.length === 0 && editorNodeExists) {
      // Remove editor node when no tabs are open
      const currentNodes = useAppStore.getState().nodes;
      useAppStore.getState().setNodes(currentNodes.filter((n) => n.id !== editorNodeId));
    }
  }, [projectId, tabs, nodes]);
}
