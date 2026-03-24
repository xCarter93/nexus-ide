import { useEffect, useRef } from 'react';
import type { Terminal } from '@xterm/xterm';
import type { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { useTerminalIpc } from '@renderer/hooks/useTerminal';

interface XTermViewProps {
  sessionId: string;
  terminal: Terminal;
  fitAddon: FitAddon;
  onReady?: (cols: number, rows: number) => void;
  onFocus?: () => void;
}

export function XTermView({
  sessionId,
  terminal,
  fitAddon,
  onReady,
  onFocus,
}: XTermViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  useTerminalIpc(sessionId);

  useEffect(() => {
    if (!containerRef.current) return;

    // xterm.js Terminal.open() no-ops if already opened (checks _coreBrowserService).
    // Detect already-opened terminal and reattach its DOM element instead.
    const alreadyOpened = (terminal as any)._core?._coreBrowserService;
    if (alreadyOpened && terminal.element) {
      containerRef.current.appendChild(terminal.element);
    } else {
      terminal.open(containerRef.current);
    }

    fitAddon.fit();
    onReady?.(terminal.cols, terminal.rows);

    const ro = new ResizeObserver(() => {
      // Guard against zero-dimension containers (e.g. display:none tabs).
      // Calling fit() at 0x0 corrupts the terminal buffer.
      const el = containerRef.current;
      if (!el || el.clientWidth === 0 || el.clientHeight === 0) return;
      fitAddon.fit();
      window.nexus.invoke('pty:resize', sessionId, terminal.cols, terminal.rows);
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      // Do NOT dispose terminal here -- it outlives the container
    };
  }, [terminal, fitAddon, sessionId]);

  return (
    <div
      ref={containerRef}
      className="h-full w-full"
      onClick={onFocus}
    />
  );
}
