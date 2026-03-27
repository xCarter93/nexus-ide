import { type StateCreator } from 'zustand';
import { nanoid } from 'nanoid';
import {
  type Node,
  type Edge,
  type NodeChange,
  type EdgeChange,
  type Connection,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
} from '@xyflow/react';
import { getNextLinearPosition, computeIsolateBounds } from '@renderer/lib/isolate-bounds';
import type { AppStore } from './index';

export interface CanvasSlice {
  // State
  nodes: Node[];
  edges: Edge[];
  selectedNodeIds: string[];
  viewport: { x: number; y: number; zoom: number };

  // React Flow change handlers
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  onConnect: (connection: Connection) => void;

  // Custom actions
  addNode: (type: string, position: { x: number; y: number }, extraData?: Record<string, unknown>) => string;
  addNodeToIsolate: (type: string, projectId: string, extraData?: Record<string, unknown>) => string;
  addProjectToCanvas: (projectId: string, name: string, position: { x: number; y: number }) => void;
  removeNode: (id: string) => void;
  shiftSiblingsForResize: (nodeId: string, widthDelta: number) => void;
  selectNodes: (ids: string[]) => void;
  setViewport: (viewport: { x: number; y: number; zoom: number }) => void;
  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;

  // Orchestration panel
  orchestrationPanelAgentId: string | null;
  setOrchestrationPanelAgentId: (id: string | null) => void;
}

/**
 * Detect nodes connected to multiple project isolates.
 * For each such node: remove it from its current parent, create a sharedIsolate
 * container at the node's absolute position, and re-parent the node inside it.
 */
function detectAndCreateSharedIsolates(
  nodes: Node[],
  edges: Edge[]
): { nodes: Node[]; edges: Edge[] } {
  let updatedNodes = [...nodes];
  const updatedEdges = [...edges];

  // Find all non-isolate, non-card nodes (agent, editor, terminal, browser)
  const candidateNodes = updatedNodes.filter(
    (n) =>
      n.type !== 'projectIsolate' &&
      n.type !== 'sharedIsolate' &&
      n.type !== 'projectCard'
  );

  for (const candidate of candidateNodes) {
    // Find all edges connected to this node
    const connectedEdges = updatedEdges.filter(
      (e) => e.source === candidate.id || e.target === candidate.id
    );

    // For each connected node, find which projectIsolate it belongs to
    const projectIsolateIds = new Set<string>();
    const projectNames: string[] = [];

    for (const edge of connectedEdges) {
      const otherId = edge.source === candidate.id ? edge.target : edge.source;
      const otherNode = updatedNodes.find((n) => n.id === otherId);
      if (!otherNode) continue;

      // Check if the other node is inside a projectIsolate
      if (otherNode.parentId) {
        const parent = updatedNodes.find((n) => n.id === otherNode.parentId);
        if (parent?.type === 'projectIsolate') {
          if (!projectIsolateIds.has(parent.id)) {
            projectIsolateIds.add(parent.id);
            projectNames.push(parent.data.label as string);
          }
        }
      }
      // Also check if the other node IS a projectIsolate
      if (otherNode.type === 'projectIsolate') {
        if (!projectIsolateIds.has(otherNode.id)) {
          projectIsolateIds.add(otherNode.id);
          projectNames.push(otherNode.data.label as string);
        }
      }
    }

    // If connected to 2+ distinct project isolates, wrap in sharedIsolate
    if (projectIsolateIds.size >= 2) {
      const sharedId = `shared-${candidate.id}`;

      // Skip if already in a sharedIsolate
      if (candidate.parentId) {
        const currentParent = updatedNodes.find((n) => n.id === candidate.parentId);
        if (currentParent?.type === 'sharedIsolate') continue;
      }

      // Compute absolute position of candidate
      let absX = candidate.position.x;
      let absY = candidate.position.y;
      if (candidate.parentId) {
        const parent = updatedNodes.find((n) => n.id === candidate.parentId);
        if (parent) {
          absX += parent.position.x;
          absY += parent.position.y;
        }
      }

      // Create sharedIsolate container at the candidate's absolute position (with padding offset)
      const sharedIsolate: Node = {
        id: sharedId,
        type: 'sharedIsolate',
        position: { x: absX - 24, y: absY - 30 },
        data: {
          label: 'Shared',
          projects: projectNames,
        },
        style: { width: 260, height: 160, minWidth: 260, minHeight: 160 },
      };

      // Re-parent candidate into sharedIsolate, remove from old parent
      updatedNodes = updatedNodes.map((n) =>
        n.id === candidate.id
          ? {
              ...n,
              parentId: sharedId,
              position: { x: 24, y: 30 },
              extent: 'parent' as const,
              expandParent: true,
            }
          : n
      );

      // Insert sharedIsolate BEFORE the candidate (React Flow requires parent before child)
      const candidateIdx = updatedNodes.findIndex((n) => n.id === candidate.id);
      updatedNodes.splice(candidateIdx, 0, sharedIsolate);
    }
  }

  return { nodes: updatedNodes, edges: updatedEdges };
}

export const createCanvasSlice: StateCreator<AppStore, [], [], CanvasSlice> = (set, get) => ({
  nodes: [],
  edges: [],
  selectedNodeIds: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  onNodesChange: (changes) =>
    set((state) => ({ nodes: applyNodeChanges(changes, state.nodes) })),

  onEdgesChange: (changes) =>
    set((state) => ({ edges: applyEdgeChanges(changes, state.edges) })),

  onConnect: (connection) =>
    set((state) => {
      const newEdges = addEdge({ ...connection, type: 'bezier' }, state.edges);
      let newNodes = [...state.nodes];

      // Edge-based isolate adoption:
      // If one end of the connection is inside a projectIsolate and the other is not,
      // adopt the outside node into the isolate.
      const sourceNode = newNodes.find((n) => n.id === connection.source);
      const targetNode = newNodes.find((n) => n.id === connection.target);
      if (!sourceNode || !targetNode) return { edges: newEdges };

      const sourceIsolate = sourceNode.parentId
        ? newNodes.find((n) => n.id === sourceNode.parentId && n.type === 'projectIsolate')
        : null;
      const targetIsolate = targetNode.parentId
        ? newNodes.find((n) => n.id === targetNode.parentId && n.type === 'projectIsolate')
        : null;

      // Only adopt if exactly one side is in an isolate and the other is free-floating
      if (sourceIsolate && !targetIsolate && !targetNode.parentId) {
        // Adopt target into source's isolate
        const siblings = newNodes.filter((n) => n.parentId === sourceIsolate.id);
        const nextPos = getNextLinearPosition(siblings);
        newNodes = newNodes.map((n) =>
          n.id === targetNode.id
            ? {
                ...n,
                parentId: sourceIsolate.id,
                position: nextPos,
                extent: 'parent' as const,
                expandParent: true,
              }
            : n
        );
      } else if (targetIsolate && !sourceIsolate && !sourceNode.parentId) {
        // Adopt source into target's isolate
        const siblings = newNodes.filter((n) => n.parentId === targetIsolate.id);
        const nextPos = getNextLinearPosition(siblings);
        newNodes = newNodes.map((n) =>
          n.id === sourceNode.id
            ? {
                ...n,
                parentId: targetIsolate.id,
                position: nextPos,
                extent: 'parent' as const,
                expandParent: true,
              }
            : n
        );
      }

      const shared = detectAndCreateSharedIsolates(newNodes, newEdges);
      return { nodes: shared.nodes, edges: shared.edges };
    }),

  addNode: (type, position, extraData) => {
    const id = nanoid();
    const newNode: Node = {
      id,
      type,
      position,
      data: { label: type.charAt(0).toUpperCase() + type.slice(1) + ' Node', ...extraData },
    };
    set((state) => ({ nodes: [...state.nodes, newNode] }));
    return id;
  },

  addNodeToIsolate: (type, projectId, extraData) => {
    const id = nanoid();
    set((state) => {
      const isolate = state.nodes.find(
        (n) => n.type === 'projectIsolate' && n.data.projectId === projectId,
      );

      if (!isolate) {
        // No isolate found — fall back to free-floating node
        const newNode: Node = {
          id,
          type,
          position: { x: 100 + Math.random() * 200, y: 100 + Math.random() * 200 },
          data: { label: type.charAt(0).toUpperCase() + type.slice(1) + ' Node', projectId, ...extraData },
        };
        return { nodes: [...state.nodes, newNode] };
      }

      const siblings = state.nodes.filter((n) => n.parentId === isolate.id);
      const nextPos = getNextLinearPosition(siblings);

      const newNode: Node = {
        id,
        type,
        position: nextPos,
        parentId: isolate.id,
        extent: 'parent' as const,
        expandParent: true,
        data: { label: type.charAt(0).toUpperCase() + type.slice(1) + ' Node', projectId, ...extraData },
      };

      // Connect to the last sibling (left-to-right: right-source → left-target)
      const lastSibling = siblings[siblings.length - 1];
      const newEdges = lastSibling
        ? [
            ...state.edges,
            {
              id: `e-${lastSibling.id}-${id}`,
              source: lastSibling.id,
              sourceHandle: 'right-source',
              target: id,
              targetHandle: 'left-target',
              type: 'bezier',
            },
          ]
        : state.edges;

      return { nodes: [...state.nodes, newNode], edges: newEdges };
    });

    return id;
  },

  addProjectToCanvas: (projectId, name, position) => {
    const isolateId = `isolate-${projectId}`;
    const cardId = `card-${projectId}`;

    const isolateNode: Node = {
      id: isolateId,
      type: 'projectIsolate',
      position,
      data: { label: name, projectId },
      style: { width: 260, height: 160, minWidth: 260, minHeight: 160 },
    };

    const cardNode: Node = {
      id: cardId,
      type: 'projectCard',
      position: { x: 24, y: 30 },
      parentId: isolateId,
      extent: 'parent' as const,
      expandParent: true,
      draggable: false,
      data: { label: name, projectId },
    };

    // CRITICAL: Parent (isolateNode) must appear before child (cardNode) in array
    set((state) => ({
      nodes: [...state.nodes, isolateNode, cardNode],
    }));
  },

  removeNode: (id) =>
    set((state) => ({
      nodes: state.nodes.filter((n) => n.id !== id),
      edges: state.edges.filter((e) => e.source !== id && e.target !== id),
    })),

  shiftSiblingsForResize: (nodeId, widthDelta) => {
    let parentId: string | undefined;

    set((state) => {
      const node = state.nodes.find((n) => n.id === nodeId);
      if (!node || !node.parentId) return state;

      parentId = node.parentId;
      const currentW = node.measured?.width ?? 200;
      const targetW = currentW + widthDelta;
      const targetH = widthDelta > 0 ? 400 : 80;
      const nodeRight = node.position.x + currentW;

      const updatedNodes = state.nodes.map((n) => {
        if (n.id === nodeId) {
          return { ...n, measured: { width: targetW, height: targetH } };
        }
        if (n.parentId === node.parentId && n.position.x >= nodeRight - 1) {
          return { ...n, position: { ...n.position, x: n.position.x + widthDelta } };
        }
        return n;
      });

      const isolate = updatedNodes.find((n) => n.id === node.parentId);
      if (isolate) {
        const children = updatedNodes.filter((n) => n.parentId === isolate.id);
        const bounds = computeIsolateBounds(children);
        return {
          nodes: updatedNodes.map((n) =>
            n.id === isolate.id
              ? { ...n, style: { ...n.style, width: bounds.width, height: bounds.height, minWidth: bounds.width, minHeight: bounds.height } }
              : n,
          ),
        };
      }

      return { nodes: updatedNodes };
    });

    // React Flow's onNodesChange may overwrite our `measured` update with
    // stale dimensions before recalculateIsolateBounds runs, re-expanding
    // the isolate. Schedule a post-render correction after RF has re-measured.
    if (parentId) {
      const isolateId = parentId;
      requestAnimationFrame(() => {
        const nodes = get().nodes;
        const isolate = nodes.find((n) => n.id === isolateId);
        if (!isolate) return;
        const children = nodes.filter((n) => n.parentId === isolateId);
        const bounds = computeIsolateBounds(children);
        const curW = (isolate.style?.width as number) ?? 0;
        const curH = (isolate.style?.height as number) ?? 0;
        if (Math.abs(bounds.width - curW) > 1 || Math.abs(bounds.height - curH) > 1) {
          set((state) => ({
            nodes: state.nodes.map((n) =>
              n.id === isolateId
                ? { ...n, style: { ...n.style, width: bounds.width, height: bounds.height, minWidth: bounds.width, minHeight: bounds.height } }
                : n,
            ),
          }));
        }
      });
    }
  },

  selectNodes: (ids) => set({ selectedNodeIds: ids }),
  setViewport: (viewport) => set({ viewport }),
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),

  // Orchestration panel
  orchestrationPanelAgentId: null,
  setOrchestrationPanelAgentId: (id) => set({ orchestrationPanelAgentId: id }),
});
