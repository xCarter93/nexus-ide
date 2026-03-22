import { ipcMain, BrowserWindow } from 'electron';
import { PtyService } from '../services/pty.service';

let ptyService: PtyService;

function getWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
}

export function registerPtyHandlers(): void {
  ptyService = new PtyService();

  ipcMain.handle(
    'pty:spawn',
    async (_event, sessionId: string, cwd: string, cols: number, rows: number) => {
      const win = getWindow();
      ptyService.spawn(
        sessionId,
        cwd,
        cols,
        rows,
        (data) => {
          win?.webContents.send('pty:data', { sessionId, data });
        },
        (exitCode) => {
          win?.webContents.send('pty:exit', { sessionId, exitCode });
        },
      );
    },
  );

  ipcMain.handle('pty:write', async (_event, sessionId: string, data: string) => {
    ptyService.write(sessionId, data);
  });

  ipcMain.handle(
    'pty:resize',
    async (_event, sessionId: string, cols: number, rows: number) => {
      ptyService.resize(sessionId, cols, rows);
    },
  );

  ipcMain.handle('pty:kill', async (_event, sessionId: string) => {
    ptyService.kill(sessionId);
  });
}

export function cleanupPtyHandlers(): void {
  ptyService?.killAll();
}
