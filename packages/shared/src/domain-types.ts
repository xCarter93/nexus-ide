// Shared domain types used across main, preload, and renderer

export interface NodeData {
  id: string;
  type: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  data: Record<string, unknown>;
}

export interface EdgeData {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  type: string;
}

export interface WorkspaceState {
  nodes: NodeData[];
  edges: EdgeData[];
  viewport: { x: number; y: number; zoom: number };
}
