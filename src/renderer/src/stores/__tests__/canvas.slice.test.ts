import { describe, it, expect, beforeEach } from 'vitest';
import { create, type StateCreator } from 'zustand';
import { createCanvasSlice, type CanvasSlice } from '../canvas.slice';

// Create a test-local store using only the canvas slice.
// We cast the StateCreator to work with CanvasSlice alone,
// since in tests we only exercise canvas slice functionality.
function createTestStore() {
  const sliceCreator = createCanvasSlice as unknown as StateCreator<CanvasSlice>;
  return create<CanvasSlice>()(sliceCreator);
}

describe('canvas.slice', () => {
  let store: ReturnType<typeof createTestStore>;

  beforeEach(() => {
    store = createTestStore();
  });

  it('has empty initial state', () => {
    const state = store.getState();
    expect(state.nodes).toEqual([]);
    expect(state.edges).toEqual([]);
    expect(state.selectedNodeIds).toEqual([]);
    expect(state.viewport).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it('addNode creates a node with correct type, position, and generated id', () => {
    store.getState().addNode('editor', { x: 100, y: 200 });
    const nodes = store.getState().nodes;
    expect(nodes).toHaveLength(1);
    expect(nodes[0].type).toBe('editor');
    expect(nodes[0].position).toEqual({ x: 100, y: 200 });
    expect(nodes[0].data).toEqual({ label: 'Editor Node' });
    expect(nodes[0].id).toBeTruthy();
  });

  it('addNode returns the node id', () => {
    const id = store.getState().addNode('terminal', { x: 50, y: 50 });
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);
    expect(store.getState().nodes[0].id).toBe(id);
  });

  it('removeNode removes the node from the array', () => {
    const id = store.getState().addNode('project', { x: 0, y: 0 });
    expect(store.getState().nodes).toHaveLength(1);
    store.getState().removeNode(id);
    expect(store.getState().nodes).toHaveLength(0);
  });

  it('removeNode also removes edges connected to that node', () => {
    const id1 = store.getState().addNode('editor', { x: 0, y: 0 });
    const id2 = store.getState().addNode('terminal', { x: 200, y: 0 });
    // Add an edge by using onConnect
    store.getState().onConnect({
      source: id1,
      target: id2,
      sourceHandle: null,
      targetHandle: null,
    });
    expect(store.getState().edges).toHaveLength(1);
    // Remove node1 -- edge should also be removed
    store.getState().removeNode(id1);
    expect(store.getState().nodes).toHaveLength(1);
    expect(store.getState().edges).toHaveLength(0);
  });

  it('onNodesChange applies position changes to nodes array', () => {
    const id = store.getState().addNode('agent', { x: 0, y: 0 });
    store.getState().onNodesChange([
      {
        type: 'position',
        id,
        position: { x: 300, y: 400 },
      },
    ]);
    expect(store.getState().nodes[0].position).toEqual({ x: 300, y: 400 });
  });

  it('onEdgesChange applies removal changes to edges array', () => {
    const id1 = store.getState().addNode('editor', { x: 0, y: 0 });
    const id2 = store.getState().addNode('terminal', { x: 200, y: 0 });
    store.getState().onConnect({
      source: id1,
      target: id2,
      sourceHandle: null,
      targetHandle: null,
    });
    const edgeId = store.getState().edges[0].id;
    store.getState().onEdgesChange([{ type: 'remove', id: edgeId }]);
    expect(store.getState().edges).toHaveLength(0);
  });

  it('onConnect adds a new edge between two nodes', () => {
    const id1 = store.getState().addNode('editor', { x: 0, y: 0 });
    const id2 = store.getState().addNode('browser', { x: 200, y: 0 });
    store.getState().onConnect({
      source: id1,
      target: id2,
      sourceHandle: null,
      targetHandle: null,
    });
    const edges = store.getState().edges;
    expect(edges).toHaveLength(1);
    expect(edges[0].source).toBe(id1);
    expect(edges[0].target).toBe(id2);
    expect(edges[0].type).toBe('smoothstep');
  });

  it('setViewport updates viewport state', () => {
    store.getState().setViewport({ x: 10, y: 20, zoom: 2 });
    expect(store.getState().viewport).toEqual({ x: 10, y: 20, zoom: 2 });
  });

  it('selectNodes updates selectedNodeIds', () => {
    store.getState().selectNodes(['a', 'b', 'c']);
    expect(store.getState().selectedNodeIds).toEqual(['a', 'b', 'c']);
  });

  it('setNodes replaces the nodes array', () => {
    store.getState().addNode('editor', { x: 0, y: 0 });
    store.getState().setNodes([]);
    expect(store.getState().nodes).toEqual([]);
  });

  it('setEdges replaces the edges array', () => {
    store.getState().setEdges([
      { id: 'e1', source: 'a', target: 'b', type: 'smoothstep' },
    ]);
    expect(store.getState().edges).toHaveLength(1);
    expect(store.getState().edges[0].id).toBe('e1');
  });
});
