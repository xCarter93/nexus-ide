/**
 * QueueProcessor -- Headless component that processes all agent session queues globally.
 *
 * Subscribes to session state changes and processes queued messages when sessions are ready
 * (not streaming, not executing tools). Uses the existing processQueue helper from useAgent
 * with a 1-second delay between items.
 *
 * Mount at AppShell level. Returns null (no DOM output).
 */
import { useEffect, useRef } from 'react';
import { useAppStore } from '@renderer/stores';
import { processQueue as processSessionQueue } from '@renderer/hooks/useAgent';

const QUEUE_PROCESS_DELAY = 1000; // 1 second between processing items

export function QueueProcessor() {
  const processingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const checkAllQueues = () => {
      const state = useAppStore.getState();
      for (const [sessionId, session] of Object.entries(state.agentSessions)) {
        if (!session.messageQueue?.length) continue;
        if (processingRef.current.has(sessionId)) continue;
        // Only process when session is ready (not streaming, not in error, not awaiting approval)
        if (
          session.status === 'streaming' ||
          session.status === 'tool_executing' ||
          session.status === 'error' ||
          session.status === 'awaiting_approval'
        )
          continue;

        try {
          processingRef.current.add(sessionId);
          processSessionQueue(sessionId);
        } catch (err) {
          console.error(`[QueueProcessor] Error processing queue for ${sessionId}:`, err);
        } finally {
          processingRef.current.delete(sessionId);
        }

        // Re-check after delay for remaining items
        setTimeout(checkAllQueues, QUEUE_PROCESS_DELAY);
        return; // Process one session at a time, then re-check
      }
    };

    // Subscribe to session state changes
    const unsub = useAppStore.subscribe((state, prevState) => {
      // Build fingerprints to detect queue/status changes
      const fingerprint = (s: typeof state) =>
        Object.entries(s.agentSessions)
          .map(([id, sess]) => `${id}:${sess.messageQueue?.length ?? 0}:${sess.status}`)
          .join(',');

      if (fingerprint(state) !== fingerprint(prevState)) {
        // Debounce slightly to avoid rapid re-checks
        setTimeout(checkAllQueues, 100);
      }
    });

    return unsub;
  }, []);

  return null;
}
