import { getOrCreateTerminal } from '@renderer/hooks/useTerminal';
import { XTermView } from './XTermView';

interface PopOutTerminalProps {
  sessionId: string;
}

/**
 * Standalone terminal view rendered in a pop-out BrowserWindow.
 * Connects to an existing PTY session via IPC -- does NOT re-spawn the PTY.
 * Scrollback from before pop-out is not visible (acceptable for v1).
 */
export function PopOutTerminal({ sessionId }: PopOutTerminalProps) {
  const { terminal, fitAddon } = getOrCreateTerminal(sessionId);

  return (
    <div className="h-screen w-screen bg-[#0f1117]">
      <XTermView
        sessionId={sessionId}
        terminal={terminal}
        fitAddon={fitAddon}
        onReady={() => {
          // PTY is already spawned by the main window -- just focus
          terminal.focus();
        }}
      />
    </div>
  );
}
