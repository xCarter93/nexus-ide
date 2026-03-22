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
  addNode: (type: string, position: { x: number; y: number }) => string;
  addProjectToCanvas: (projectId: string, name: string, position: { x: number; y: number }) => void;
  removeNode: (id: string) => void;
  selectNodes: (ids: string[]) => void;
  setViewport: (viewport: { x: number; y: number; zoom: number }) => void;
  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;
}

export const createCanvasSlice: StateCreator<AppStore, [], [], CanvasSlice> = (set) => ({
  nodes: [],
  edges: [],
  selectedNodeIds: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  onNodesChange: (changes) =>
    set((state) => ({ nodes: applyNodeChanges(changes, state.nodes) })),

  onEdgesChange: (changes) =>
    set((state) => ({ edges: applyEdgeChanges(changes, state.edges) })),

  onConnect: (connection) =>
    set((state) => ({ edges: addEdge({ ...connection, type: 'bezier' }, state.edges) })),

  addNode: (type, position) => {
    const id = nanoid();
    const newNode: Node = {
      id,
      type,
      position,
      data: { label: type.charAt(0).toUpperCase() + type.slice(1) + ' Node' },
    };
    set((state) => ({ nodes: [...state.nodes, newNode] }));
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

  selectNodes: (ids) => set({ selectedNodeIds: ids }),
  setViewport: (viewport) => set({ viewport }),
  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),
});
