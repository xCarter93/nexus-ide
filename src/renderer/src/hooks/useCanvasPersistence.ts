import { useEffect, useRef, useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useAppStore } from '@renderer/stores';

const STORAGE_KEY = 'canvas-state';
const DEFAULT_DEBOUNCE_MS = 1000;

/**
 * Hook that persists canvas state (nodes, edges, viewport) to SQLite via the
 * IPC bridge, with debounced saves and automatic restore on mount.
 *
 * Must be called inside a ReactFlowProvider (needs useReactFlow).
 *
 * Subscribes to Zustand store changes (nodes, edges, viewport) so saves fire
 * for both React Flow callbacks AND programmatic mutations (addNode, removeNode).
 *
 * Restore waits for Zustand persist hydration to complete first, avoiding a
 * race where rehydration would overwrite restored canvas data with empty defaults.
 */
export function useCanvasPersistence(debounceMs = DEFAULT_DEBOUNCE_MS) {
  const rfInstance = useReactFlow();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const restoredRef = useRef(false);
  const setNodes = useAppStore((s) => s.setNodes);
  const setEdges = useAppStore((s) => s.setEdges);
  const setViewport = useAppStore((s) => s.setViewport);

  const save = useCallback(async () => {
    if (!rfInstance) return;
    const flow = rfInstance.toObject();
    console.log('[canvas-persist] SAVE', { nodes: flow.nodes.length, edges: flow.edges.length, viewport: flow.viewport });
    // SqliteStore.set() already calls JSON.stringify, so pass the object directly
    await window.nexus.invoke('store:set', STORAGE_KEY, flow);
    console.log('[canvas-persist] SAVE complete');
  }, [rfInstance]);

  const scheduleSave = useCallback(() => {
    if (!restoredRef.current) return; // Don't save until restore completes
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(save, debounceMs);
  }, [save, debounceMs]);

  const restore = useCallback(async () => {
    try {
      console.log('[canvas-persist] RESTORE starting...');
      const raw = await window.nexus.invoke('store:get', STORAGE_KEY);
      console.log('[canvas-persist] RESTORE raw:', typeof raw, raw);
      if (raw == null) {
        console.log('[canvas-persist] RESTORE: no saved state found');
        return;
      }
      const flow = typeof raw === 'string' ? JSON.parse(raw) : raw;
      console.log('[canvas-persist] RESTORE parsed:', { nodes: flow.nodes?.length, edges: flow.edges?.length, viewport: flow.viewport });
      if (flow.nodes) setNodes(flow.nodes);
      if (flow.edges) setEdges(flow.edges);
      if (flow.viewport) setViewport(flow.viewport);
      console.log('[canvas-persist] RESTORE complete');
    } catch (err) {
      console.error('Failed to restore canvas state:', err);
    } finally {
      restoredRef.current = true;
    }
  }, [setNodes, setEdges, setViewport]);

  // Restore after Zustand persist hydration completes to avoid race condition
  // where rehydration overwrites restored canvas state with empty defaults
  useEffect(() => {
    if (useAppStore.persist.hasHydrated()) {
      restore();
    } else {
      const unsub = useAppStore.persist.onFinishHydration(() => {
        restore();
        unsub();
      });
      return unsub;
    }
  }, [restore]);

  // Subscribe to store changes for nodes/edges/viewport and auto-save.
  // This catches programmatic mutations (addNode, removeNode, onConnect)
  // that don't trigger React Flow's onNodesChange callback.
  useEffect(() => {
    const unsub = useAppStore.subscribe(
      (state, prevState) => {
        if (!restoredRef.current) return;
        if (
          state.nodes !== prevState.nodes ||
          state.edges !== prevState.edges ||
          state.viewport !== prevState.viewport
        ) {
          scheduleSave();
        }
      },
    );
    return unsub;
  }, [scheduleSave]);

  // Cleanup: flush pending save on unmount (only if restore has completed)
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (restoredRef.current) save();
    };
  }, [save]);

  return { save, scheduleSave, restore };
}
