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
      scrollback: 1000,
      cursorBlink: true,
      theme: {
        background: '#0f1117',
        foreground: '#f5f5f5',
        cursor: '#f5f5f5',
        cursorAccent: '#0f1117',
        selectionBackground: '#2d4f7c66',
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
