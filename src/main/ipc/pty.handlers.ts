import { ipcMain, BrowserWindow } from 'electron';
import { join } from 'path';
import { is } from '@electron-toolkit/utils';
import { PtyService } from '../services/pty.service';

let ptyService: PtyService;

export function getPtyService(): PtyService | null {
  return ptyService ?? null;
}

function getWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
}

/** Broadcast an IPC event to all open BrowserWindows */
function broadcastToAllWindows(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(channel, payload);
  }
}

export function registerPtyHandlers(): void {
  ptyService = new PtyService();

  ipcMain.handle(
    'pty:spawn',
    async (_event, sessionId: string, cwd: string, cols: number, rows: number) => {
      ptyService.spawn(
        sessionId,
        cwd,
        cols,
        rows,
        (data) => {
          broadcastToAllWindows('pty:data', { sessionId, data });
        },
        (exitCode) => {
          broadcastToAllWindows('pty:exit', { sessionId, exitCode });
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

  ipcMain.handle('pty:pop-out', async (_event, sessionId: string, title: string) => {
    const mainWindow = getWindow();
    if (!mainWindow) return;

    // Get the renderer URL from the main window and append query params
    const mainUrl = mainWindow.webContents.getURL();
    const url = new URL(mainUrl);
    url.searchParams.set('mode', 'terminal');
    url.searchParams.set('sessionId', sessionId);

    const popOut = new BrowserWindow({
      width: 700,
      height: 500,
      title: `Terminal: ${title}`,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });

    // In dev, the main URL is the dev server URL; in prod, it's a file:// URL
    if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
      const devUrl = new URL(process.env['ELECTRON_RENDERER_URL']);
      devUrl.searchParams.set('mode', 'terminal');
      devUrl.searchParams.set('sessionId', sessionId);
      popOut.loadURL(devUrl.toString());
    } else {
      popOut.loadURL(url.toString());
    }
  });
}

export function cleanupPtyHandlers(): void {
  ptyService?.killAll();
}
