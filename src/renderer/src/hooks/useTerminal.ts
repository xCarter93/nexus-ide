import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { useEffect } from 'react';

const terminalInstances = new Map<string, { terminal: Terminal; fitAddon: FitAddon }>();

export function getOrCreateTerminal(
  sessionId: string,
): { terminal: Terminal; fitAddon: FitAddon } {
  let entry = terminalInstances.get(sessionId);
  if (!entry) {
    const terminal = new Terminal({
      fontFamily: 'Menlo, Monaco, "Courier New", monospace',
      fontSize: 13,
      scrollback: 5000,
      cursorBlink: true,
      cursorStyle: 'bar',
      theme: {
        background: '#1a1b23',
        foreground: '#d4d4d8',
        cursor: '#7dd3fc',
        cursorAccent: '#1a1b23',
        selectionBackground: '#38567a55',
        selectionForeground: '#f0f0f0',
        black: '#1a1b23',
        red: '#f87171',
        green: '#4ade80',
        yellow: '#facc15',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: '#d4d4d8',
        brightBlack: '#52525b',
        brightRed: '#fca5a5',
        brightGreen: '#86efac',
        brightYellow: '#fde68a',
        brightBlue: '#93c5fd',
        brightMagenta: '#d8b4fe',
        brightCyan: '#67e8f9',
        brightWhite: '#fafafa',
      },
    });
    const fitAddon = new FitAddon();
    terminal.loadAddon(fitAddon);
    terminal.loadAddon(new WebLinksAddon());
    entry = { terminal, fitAddon };
    terminalInstances.set(sessionId, entry);
  }
  return entry;
}

export function disposeTerminal(sessionId: string): void {
  const entry = terminalInstances.get(sessionId);
  if (entry) {
    entry.terminal.dispose();
    terminalInstances.delete(sessionId);
  }
}

export function useTerminalIpc(sessionId: string): void {
  useEffect(() => {
    const entry = terminalInstances.get(sessionId);
    if (!entry) return;

    const unsubData = window.nexus.on('pty:data', (payload) => {
      if (payload.sessionId === sessionId) {
        entry.terminal.write(payload.data);
      }
    });

    const unsubExit = window.nexus.on('pty:exit', (payload) => {
      if (payload.sessionId === sessionId) {
        entry.terminal.write('\r\n[Process exited]\r\n');
      }
    });

    const disposable = entry.terminal.onData((data) => {
      window.nexus.invoke('pty:write', sessionId, data);
    });

    return () => {
      unsubData();
      unsubExit();
      disposable.dispose();
    };
  }, [sessionId]);
}
