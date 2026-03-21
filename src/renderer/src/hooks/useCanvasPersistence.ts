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
    await window.nexus.invoke('store:set', STORAGE_KEY, JSON.stringify(flow));
  }, [rfInstance]);

  const scheduleSave = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(save, debounceMs);
  }, [save, debounceMs]);

  const restore = useCallback(async () => {
    try {
      const raw = await window.nexus.invoke('store:get', STORAGE_KEY);
      if (raw == null) return;
      const flow = JSON.parse(String(raw));
      if (flow.nodes) setNodes(flow.nodes);
      if (flow.edges) setEdges(flow.edges);
      if (flow.viewport) setViewport(flow.viewport);
    } catch (err) {
      console.error('Failed to restore canvas state:', err);
    }
  }, [setNodes, setEdges, setViewport]);

  // Restore on mount
  useEffect(() => {
    restore();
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
