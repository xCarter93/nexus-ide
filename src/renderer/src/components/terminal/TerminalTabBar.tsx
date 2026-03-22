import { type FC, useCallback } from 'react';
import { ExternalLink, Terminal, X, Plus } from 'lucide-react';
import type { TerminalSession } from '@renderer/stores/terminal.slice';

interface TerminalTabBarProps {
  projectId: string;
  sessions: TerminalSession[];
  activeSessionId: string | null;
  onSelectSession: (sessionId: string) => void;
  onCloseSession: (sessionId: string) => void;
  onNewSession: () => void;
}

export const TerminalTabBar: FC<TerminalTabBarProps> = ({
  sessions,
  activeSessionId,
  onSelectSession,
  onCloseSession,
  onNewSession,
}) => {
  return (
    <div className="h-9 flex items-center bg-card border-b border-border shrink-0">
      <div className="flex items-center flex-1 overflow-x-auto">
        {sessions.map((session) => {
          const isActive = session.id === activeSessionId;
          return (
            <button
              key={session.id}
              className={`group flex items-center gap-1 px-2 h-9 text-ide-label hover:bg-accent transition-colors ${
                isActive
                  ? 'text-foreground border-b-2 border-primary'
                  : 'text-muted-foreground'
              }`}
              onClick={() => onSelectSession(session.id)}
            >
              <Terminal className="h-3 w-3 shrink-0" />
              <span className="truncate">{session.title}</span>
              <span
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground ml-1 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  window.nexus.invoke('pty:pop-out', session.id, session.title);
                }}
                title="Pop out terminal"
              >
                <ExternalLink className="h-3 w-3" />
              </span>
              <span
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground ml-0.5 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseSession(session.id);
                }}
                title="Close terminal"
              >
                <X className="h-3 w-3" />
              </span>
            </button>
          );
        })}
      </div>
      <button
        className="flex items-center justify-center h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-accent shrink-0"
        onClick={onNewSession}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
