import { ipcMain, shell } from 'electron';

export function registerShellHandlers(): void {
  ipcMain.handle('shell:open-external', async (_event, url: string) => {
    await shell.openExternal(url);
  });
}

export function cleanupShellHandlers(): void {
  ipcMain.removeHandler('shell:open-external');
}
