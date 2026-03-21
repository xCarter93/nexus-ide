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
 * Restore waits for Zustand persist hydration to complete first, avoiding a
 * race where rehydration would overwrite restored canvas data with empty defaults.
 */
export function useCanvasPersistence(debounceMs = DEFAULT_DEBOUNCE_MS) {
  const rfInstance = useReactFlow();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const setNodes = useAppStore((s) => s.setNodes);
  const setEdges = useAppStore((s) => s.setEdges);
  const setViewport = useAppStore((s) => s.setViewport);

  const save = useCallback(async () => {
    if (!rfInstance) return;
    const flow = rfInstance.toObject();
    // SqliteStore.set() already calls JSON.stringify, so pass the object directly
    await window.nexus.invoke('store:set', STORAGE_KEY, flow);
  }, [rfInstance]);

  const scheduleSave = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(save, debounceMs);
  }, [save, debounceMs]);

  const restore = useCallback(async () => {
    try {
      const raw = await window.nexus.invoke('store:get', STORAGE_KEY);
      if (raw == null) return;
      const flow = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (flow.nodes) setNodes(flow.nodes);
      if (flow.edges) setEdges(flow.edges);
      if (flow.viewport) setViewport(flow.viewport);
    } catch (err) {
      console.error('Failed to restore canvas state:', err);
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

  // Cleanup: flush pending save on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      save();
    };
  }, [save]);

  return { save, scheduleSave, restore };
}
