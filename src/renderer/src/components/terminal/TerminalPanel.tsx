import { type FC, useCallback, useMemo, useRef } from 'react';
import { useAppStore } from '@renderer/stores';
import { getOrCreateTerminal, disposeTerminal } from '@renderer/hooks/useTerminal';
import { XTermView } from './XTermView';
import { TerminalTabBar } from './TerminalTabBar';

interface TerminalPanelProps {
  projectId: string;
}

export const TerminalPanel: FC<TerminalPanelProps> = ({ projectId }) => {
  const allSessions = useAppStore((s) => s.sessions);
  const activeSessionId = useAppStore((s) => s.activeSessionId);
  const sessions = useMemo(
    () => Object.values(allSessions).filter((t) => t.projectId === projectId),
    [allSessions, projectId],
  );
  const spawnedRef = useRef<Set<string>>(new Set());

  const activeSession =
    activeSessionId && sessions.find((s) => s.id === activeSessionId)
      ? activeSessionId
      : sessions[0]?.id ?? null;

  const handleNewSession = useCallback(() => {
    const store = useAppStore.getState();
    const project = store.openProjects.find((p) => p.id === projectId);
    const cwd = project?.rootPath ?? '/';
    store.createTerminalSession(projectId, cwd);
    store.setTerminalPanelVisible(true);
  }, [projectId]);

  const handleCloseSession = useCallback(
    (sessionId: string) => {
      disposeTerminal(sessionId);
      useAppStore.getState().killTerminalSession(sessionId);
      spawnedRef.current.delete(sessionId);
    },
    [],
  );

  const handleSelectSession = useCallback((sessionId: string) => {
    useAppStore.getState().setActiveSession(sessionId);
  }, []);

  const handleReady = useCallback(
    (sessionId: string, cols: number, rows: number) => {
      if (!spawnedRef.current.has(sessionId)) {
        const store = useAppStore.getState();
        const session = store.sessions[sessionId];
        if (session) {
          window.nexus.invoke('pty:spawn', sessionId, session.cwd, cols, rows);
          spawnedRef.current.add(sessionId);
        }
      }
    },
    [],
  );

  // Empty state
  if (sessions.length === 0) {
    return (
      <div className="h-full bg-card flex flex-col">
        <TerminalTabBar
          projectId={projectId}
          sessions={sessions}
          activeSessionId={activeSession}
          onSelectSession={handleSelectSession}
          onCloseSession={handleCloseSession}
          onNewSession={handleNewSession}
        />
        <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground gap-2">
          <p className="text-ide-heading font-semibold">No terminal sessions</p>
          <p className="text-ide-body">
            Click + or run &apos;New Terminal&apos; from the command palette to open a shell.
          </p>
        </div>
      </div>
    );
  }

  const terminalEntry = activeSession ? getOrCreateTerminal(activeSession) : null;

  return (
    <div className="h-full bg-card flex flex-col">
      <TerminalTabBar
        projectId={projectId}
        sessions={sessions}
        activeSessionId={activeSession}
        onSelectSession={handleSelectSession}
        onCloseSession={handleCloseSession}
        onNewSession={handleNewSession}
      />
      <div className="flex-1 overflow-hidden">
        {activeSession && terminalEntry && (
          <XTermView
            key={activeSession}
            sessionId={activeSession}
            terminal={terminalEntry.terminal}
            fitAddon={terminalEntry.fitAddon}
            onReady={(cols, rows) => handleReady(activeSession, cols, rows)}
            onFocus={() => terminalEntry.terminal.focus()}
          />
        )}
      </div>
    </div>
  );
};
