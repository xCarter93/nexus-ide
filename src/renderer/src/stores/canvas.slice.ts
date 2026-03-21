import { type StateCreator } from 'zustand';
import { nanoid } from 'nanoid';
import type { AppStore } from './index';

export interface CanvasSlice {
  // State
  nodes: Record<string, { id: string; type: string; position: { x: number; y: number }; data: Record<string, unknown> }>;
  edges: Record<string, { id: string; fromNodeId: string; toNodeId: string; type: string }>;
  selectedNodeIds: string[];
  viewport: { x: number; y: number; zoom: number };

  // Actions
  addNode: (type: string, position: { x: number; y: number }) => string;
  removeNode: (id: string) => void;
  selectNodes: (ids: string[]) => void;
  setViewport: (viewport: { x: number; y: number; zoom: number }) => void;
}

export const createCanvasSlice: StateCreator<AppStore, [], [], CanvasSlice> = (set) => ({
  nodes: {},
  edges: {},
  selectedNodeIds: [],
  viewport: { x: 0, y: 0, zoom: 1 },

  addNode: (type, position) => {
    const id = nanoid();
    set((state) => ({
      nodes: { ...state.nodes, [id]: { id, type, position, data: {} } },
    }));
    return id;
  },
  removeNode: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.nodes;
      return { nodes: rest };
    }),
  selectNodes: (ids) => set({ selectedNodeIds: ids }),
  setViewport: (viewport) => set({ viewport }),
});
