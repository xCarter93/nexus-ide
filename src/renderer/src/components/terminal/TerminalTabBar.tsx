import { type FC } from 'react';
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
    <div className="h-8 flex items-center bg-[#1a1b23] border-b border-white/[0.06] shrink-0 px-1 gap-0.5">
      <span className="text-ide-label text-muted-foreground/60 uppercase tracking-wider px-2 shrink-0 select-none">
        Terminal
      </span>
      <div className="flex items-center flex-1 overflow-x-auto gap-0.5">
        {sessions.map((session) => {
          const isActive = session.id === activeSessionId;
          return (
            <button
              key={session.id}
              className={`group flex items-center gap-1.5 px-2 h-6 rounded-[var(--radius-sm)] text-ide-label transition-colors ${
                isActive
                  ? 'bg-white/[0.08] text-foreground'
                  : 'text-muted-foreground hover:bg-white/[0.04] hover:text-foreground/80'
              }`}
              onClick={() => onSelectSession(session.id)}
            >
              <Terminal className="h-3 w-3 shrink-0" />
              <span className="truncate">{session.title}</span>
              <span
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground ml-0.5 cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  window.nexus.invoke('pty:pop-out', session.id, session.title);
                }}
                title="Pop out terminal"
              >
                <ExternalLink className="h-2.5 w-2.5" />
              </span>
              <span
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseSession(session.id);
                }}
                title="Close terminal"
              >
                <X className="h-2.5 w-2.5" />
              </span>
            </button>
          );
        })}
      </div>
      <button
        className="flex items-center justify-center h-6 w-6 rounded-[var(--radius-sm)] text-muted-foreground hover:text-foreground hover:bg-white/[0.06] shrink-0 transition-colors"
        onClick={onNewSession}
        title="New terminal"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
