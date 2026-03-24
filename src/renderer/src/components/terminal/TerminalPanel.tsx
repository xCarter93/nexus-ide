import { type FC, useCallback, useMemo } from 'react';
import { Terminal } from 'lucide-react';
import { useAppStore } from '@renderer/stores';
import { getOrCreateTerminal, disposeTerminal } from '@renderer/hooks/useTerminal';
import { XTermView } from './XTermView';
import { TerminalTabBar } from './TerminalTabBar';

// Module-level set survives component unmount/remount (mode switches)
const spawnedSessions = new Set<string>();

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
      spawnedSessions.delete(sessionId);
    },
    [],
  );

  const handleSelectSession = useCallback((sessionId: string) => {
    useAppStore.getState().setActiveSession(sessionId);
  }, []);

  const handleReady = useCallback(
    (sessionId: string, cols: number, rows: number) => {
      if (!spawnedSessions.has(sessionId)) {
        const store = useAppStore.getState();
        const session = store.sessions[sessionId];
        if (session) {
          window.nexus.invoke('pty:spawn', sessionId, session.cwd, cols, rows);
          spawnedSessions.add(sessionId);
        }
      }
    },
    [],
  );

  // Empty state
  if (sessions.length === 0) {
    return (
      <div className="h-full bg-[#1a1b23] flex flex-col">
        <TerminalTabBar
          projectId={projectId}
          sessions={sessions}
          activeSessionId={activeSession}
          onSelectSession={handleSelectSession}
          onCloseSession={handleCloseSession}
          onNewSession={handleNewSession}
        />
        <div className="flex-1 flex flex-col items-center justify-center gap-2">
          <Terminal className="h-8 w-8 text-muted-foreground/30" />
          <p className="text-ide-body text-muted-foreground/60">No terminal sessions</p>
          <p className="text-ide-label text-muted-foreground/40">
            Click + or press <kbd className="px-1 py-0.5 rounded bg-white/[0.06] text-muted-foreground/60 text-[10px]">Cmd+Shift+P</kbd> &rarr; New Terminal
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-[#1a1b23] flex flex-col">
      <TerminalTabBar
        projectId={projectId}
        sessions={sessions}
        activeSessionId={activeSession}
        onSelectSession={handleSelectSession}
        onCloseSession={handleCloseSession}
        onNewSession={handleNewSession}
      />
      <div className="flex-1 overflow-hidden relative">
        {sessions.map((session) => {
          const entry = getOrCreateTerminal(session.id);
          const isActive = session.id === activeSession;
          return (
            <div
              key={session.id}
              className="absolute inset-0"
              style={{ display: isActive ? 'block' : 'none' }}
            >
              <XTermView
                sessionId={session.id}
                terminal={entry.terminal}
                fitAddon={entry.fitAddon}
                onReady={(cols, rows) => handleReady(session.id, cols, rows)}
                onFocus={() => entry.terminal.focus()}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
