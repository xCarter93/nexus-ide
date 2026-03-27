/**
 * Module-level active session tracking.
 * Manages AbortController lifecycle per agent session.
 * Survives React unmount/remount (module-level Map pattern, consistent with terminal instances).
 */

const activeSessions = new Map<string, AbortController>();

/**
 * Get or create an AbortController for a session.
 * If a session already has an active controller, abort it first (prevents race conditions
 * when two messages are sent quickly for the same session).
 */
export function getOrCreateSession(sessionId: string): AbortController {
  const existing = activeSessions.get(sessionId);
  if (existing) {
    existing.abort();
  }
  const controller = new AbortController();
  activeSessions.set(sessionId, controller);
  return controller;
}

/**
 * Abort a specific session. Returns true if the session was found and aborted.
 */
export function abortSession(sessionId: string): boolean {
  const controller = activeSessions.get(sessionId);
  if (controller) {
    controller.abort();
    activeSessions.delete(sessionId);
    return true;
  }
  return false;
}

/**
 * Remove a session from tracking without aborting.
 * Called in finally blocks after stream completes normally.
 */
export function removeSession(sessionId: string): void {
  activeSessions.delete(sessionId);
}

/**
 * Abort all active sessions. Called on app quit (before-quit event)
 * and on app reload.
 */
export function abortAllSessions(): void {
  for (const [sessionId, controller] of activeSessions) {
    console.log(`[session-manager] Aborting session ${sessionId}`);
    controller.abort();
  }
  activeSessions.clear();
}

/**
 * Check if a session is currently active (has a live AbortController).
 */
export function isSessionActive(sessionId: string): boolean {
  return activeSessions.has(sessionId);
}

/**
 * Get the number of currently active sessions.
 */
export function getActiveSessionCount(): number {
  return activeSessions.size;
}
