import { useEffect, useRef } from 'react';
import { useAppStore } from '@renderer/stores';
import { getNextLinearPosition } from '@renderer/lib/isolate-bounds';

/**
 * Syncs EditorNode lifecycle on the canvas with tab state:
 * - Creates an EditorNode when the first tab is opened for a project
 * - Removes the EditorNode when all tabs are closed for a project
 */
export function useEditorNodeSync(projectId: string | null): void {
  const tabs = useAppStore((s) => s.tabs);
  const suppressRef = useRef(false);

  useEffect(() => {
    if (!projectId) return;
    if (suppressRef.current) {
      suppressRef.current = false;
      return;
    }

    const projectTabs = Object.values(tabs).filter((t) => t.projectId === projectId);
    const editorNodeId = `editor-${projectId}`;
    const nodes = useAppStore.getState().nodes;
    const editorNodeExists = nodes.some((n) => n.id === editorNodeId);

    if (projectTabs.length > 0 && !editorNodeExists) {
      const isolateNode = nodes.find(
        (n) => n.type === 'projectIsolate' && n.id.includes(projectId)
      );
      if (isolateNode) {
        const siblings = nodes.filter((n) => n.parentId === isolateNode.id);
        const position = getNextLinearPosition(siblings);
        suppressRef.current = true;
        useAppStore.getState().setNodes([
          ...nodes,
          {
            id: editorNodeId,
            type: 'editor',
            position,
            parentId: isolateNode.id,
            extent: 'parent' as const,
            expandParent: true,
            data: { label: 'Editor', projectId },
          },
        ]);

        // Auto-create edge from project card to new editor node
        const cardId = `card-${projectId}`;
        const currentEdges = useAppStore.getState().edges;
        useAppStore.getState().setEdges([
          ...currentEdges,
          {
            id: `edge-${cardId}-${editorNodeId}`,
            source: cardId,
            target: editorNodeId,
            type: 'bezier',
            sourceHandle: 'right-source',
            targetHandle: 'left-target',
          },
        ]);
      }
    } else if (projectTabs.length === 0 && editorNodeExists) {
      suppressRef.current = true;
      // Remove editor node and its edges
      const currentEdges = useAppStore.getState().edges;
      useAppStore.getState().setEdges(
        currentEdges.filter((e) => e.source !== editorNodeId && e.target !== editorNodeId)
      );
      useAppStore.getState().setNodes(nodes.filter((n) => n.id !== editorNodeId));
    }
  }, [projectId, tabs]);
}
