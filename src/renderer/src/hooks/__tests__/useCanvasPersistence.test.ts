import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

// ---- Mocks ----

const mockInvoke = vi.fn();

// Mock window.nexus IPC bridge
Object.defineProperty(window, 'nexus', {
  value: { invoke: mockInvoke },
  writable: true,
});

// Mock useReactFlow from @xyflow/react
const mockToObject = vi.fn().mockReturnValue({
  nodes: [
    { id: 'n1', type: 'project', position: { x: 100, y: 200 }, data: { label: 'Test' } },
  ],
  edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
  viewport: { x: 0, y: 0, zoom: 1 },
});

vi.mock('@xyflow/react', () => ({
  useReactFlow: () => ({
    toObject: mockToObject,
  }),
}));

// Mock Zustand store -- we spy on setNodes/setEdges/setViewport
const mockSetNodes = vi.fn();
const mockSetEdges = vi.fn();
const mockSetViewport = vi.fn();

vi.mock('@renderer/stores', () => {
  const storeFn = (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      setNodes: mockSetNodes,
      setEdges: mockSetEdges,
      setViewport: mockSetViewport,
    });
  storeFn.persist = {
    hasHydrated: () => true,
    onFinishHydration: (cb: () => void) => {
      cb();
      return () => {};
    },
  };
  storeFn.subscribe = () => () => {};
  return { useAppStore: storeFn };
});

// Import hook after mocks are set up
import { useCanvasPersistence } from '../useCanvasPersistence';

describe('useCanvasPersistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInvoke.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('save() calls store:set with canvas-state key and flow object', async () => {
    mockInvoke.mockResolvedValue(undefined);

    const { result } = renderHook(() => useCanvasPersistence(500));

    await act(async () => {
      await result.current.save();
    });

    const setCall = mockInvoke.mock.calls.find((c) => c[0] === 'store:set');
    expect(setCall).toBeDefined();
    expect(setCall![1]).toBe('canvas-state');

    // save() passes the object directly (SqliteStore.set handles serialization)
    const savedData = setCall![2];
    expect(savedData.nodes).toHaveLength(1);
    expect(savedData.nodes[0].id).toBe('n1');
    expect(savedData.edges).toHaveLength(1);
    expect(savedData.viewport).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it('restore() calls store:get and populates store with parsed state', async () => {
    const storedState = JSON.stringify({
      nodes: [{ id: 'restored-n1', type: 'editor', position: { x: 50, y: 50 }, data: {} }],
      edges: [{ id: 'restored-e1', source: 'a', target: 'b' }],
      viewport: { x: 10, y: 20, zoom: 2 },
    });
    mockInvoke.mockImplementation(async (channel: string) => {
      if (channel === 'store:get') return storedState;
      return undefined;
    });

    const { result } = renderHook(() => useCanvasPersistence(500));

    await act(async () => {
      await result.current.restore();
    });

    expect(mockInvoke).toHaveBeenCalledWith('store:get', 'canvas-state');
    expect(mockSetNodes).toHaveBeenCalledWith([
      { id: 'restored-n1', type: 'editor', position: { x: 50, y: 50 }, data: {} },
    ]);
    expect(mockSetEdges).toHaveBeenCalledWith([
      { id: 'restored-e1', source: 'a', target: 'b' },
    ]);
    expect(mockSetViewport).toHaveBeenCalledWith({ x: 10, y: 20, zoom: 2 });
  });

  it('restore() with null stored value does not crash or update store', async () => {
    mockInvoke.mockResolvedValue(null);

    const { result } = renderHook(() => useCanvasPersistence(500));

    // Clear mocks from mount restore attempt
    mockSetNodes.mockClear();
    mockSetEdges.mockClear();
    mockSetViewport.mockClear();

    await act(async () => {
      await result.current.restore();
    });

    expect(mockSetNodes).not.toHaveBeenCalled();
    expect(mockSetEdges).not.toHaveBeenCalled();
    expect(mockSetViewport).not.toHaveBeenCalled();
  });

  it('scheduleSave() debounces multiple calls into one save after delay', async () => {
    vi.useFakeTimers();
    mockInvoke.mockResolvedValue(undefined);

    const { result } = renderHook(() => useCanvasPersistence(500));

    // Wait for restore to complete (sets restoredRef so scheduleSave works)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // Clear any restore calls from mount
    mockInvoke.mockClear();

    act(() => {
      result.current.scheduleSave();
      result.current.scheduleSave();
      result.current.scheduleSave();
    });

    // Before timeout, no save should have been called
    expect(mockInvoke).not.toHaveBeenCalledWith('store:set', expect.anything(), expect.anything());

    // Advance past debounce
    await act(async () => {
      vi.advanceTimersByTime(600);
    });

    // Should have called save exactly once
    const setCalls = mockInvoke.mock.calls.filter((c) => c[0] === 'store:set');
    expect(setCalls).toHaveLength(1);
  });

  it('save() passes rfInstance.toObject() data directly without double-serialization', async () => {
    mockInvoke.mockResolvedValue(undefined);

    const { result } = renderHook(() => useCanvasPersistence(500));

    await act(async () => {
      await result.current.save();
    });

    expect(mockToObject).toHaveBeenCalled();

    const setCall = mockInvoke.mock.calls.find((c) => c[0] === 'store:set');
    expect(setCall).toBeDefined();

    // Should be an object, not a JSON string
    const savedData = setCall![2];
    expect(typeof savedData).toBe('object');
    expect(savedData).toEqual({
      nodes: [{ id: 'n1', type: 'project', position: { x: 100, y: 200 }, data: { label: 'Test' } }],
      edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
      viewport: { x: 0, y: 0, zoom: 1 },
    });
  });
});
