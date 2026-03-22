import * as pty from 'node-pty';
import os from 'os';

interface PtySession {
  pty: pty.IPty;
  alreadyExited: boolean;
}

export class PtyService {
  private sessions = new Map<string, PtySession>();

  spawn(
    sessionId: string,
    cwd: string,
    cols: number,
    rows: number,
    onData: (data: string) => void,
    onExit: (exitCode: number) => void,
  ): void {
    // Kill existing session with same ID if any
    if (this.sessions.has(sessionId)) {
      this.kill(sessionId);
    }

    const shell =
      process.env.SHELL || (os.platform() === 'win32' ? 'powershell.exe' : '/bin/zsh');

    const ptyProcess = pty.spawn(shell, [], {
      name: 'xterm-256color',
      cols,
      rows,
      cwd,
      env: { ...process.env } as Record<string, string>,
    });

    const session: PtySession = { pty: ptyProcess, alreadyExited: false };
    this.sessions.set(sessionId, session);

    ptyProcess.onData(onData);
    ptyProcess.onExit(({ exitCode }) => {
      session.alreadyExited = true;
      onExit(exitCode);
    });
  }

  write(sessionId: string, data: string): void {
    this.sessions.get(sessionId)?.pty.write(data);
  }

  resize(sessionId: string, cols: number, rows: number): void {
    const session = this.sessions.get(sessionId);
    if (session && !session.alreadyExited) {
      session.pty.resize(cols, rows);
    }
  }

  kill(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      if (!session.alreadyExited) {
        session.pty.kill();
      }
      this.sessions.delete(sessionId);
    }
  }

  killAll(): void {
    for (const [id] of this.sessions) {
      this.kill(id);
    }
  }
}
