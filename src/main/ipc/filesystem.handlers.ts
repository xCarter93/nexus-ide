import { ipcMain, dialog, shell, BrowserWindow } from 'electron';
import { readFile, writeFile } from 'fs/promises';
import { FilesystemService } from '../services/filesystem.service';
import { FileWatcherService } from '../services/file-watcher.service';
import type { WatchEvent } from '@nexus-ide/shared';

let filesystemService: FilesystemService;
let fileWatcherService: FileWatcherService;
const openProjectRoots: Set<string> = new Set();

function getWindow(): BrowserWindow | null {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0] ?? null;
}

function assertValidPath(requestedPath: string): void {
  if (!filesystemService.validatePath(requestedPath, [...openProjectRoots])) {
    throw new Error(`Access denied: path outside open projects — ${requestedPath}`);
  }
}

export function registerFilesystemHandlers(): void {
  filesystemService = new FilesystemService();
  fileWatcherService = new FileWatcherService();

  ipcMain.handle('fs:open-folder-dialog', async () => {
    const win = getWindow();
    if (!win) return null;
    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Open Project Folder',
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const folderPath = result.filePaths[0];
    openProjectRoots.add(folderPath);
    return folderPath;
  });

  ipcMain.handle('fs:register-root', async (_event, rootPath: string) => {
    openProjectRoots.add(rootPath);
  });

  ipcMain.handle('fs:readdir', async (_event, dirPath: string) => {
    assertValidPath(dirPath);
    return filesystemService.readdir(dirPath);
  });

  ipcMain.handle('fs:mkdir', async (_event, dirPath: string, name: string) => {
    assertValidPath(dirPath);
    return filesystemService.mkdir(dirPath, name);
  });

  ipcMain.handle('fs:create-file', async (_event, filePath: string) => {
    assertValidPath(filePath);
    await writeFile(filePath, '', 'utf-8');
  });

  ipcMain.handle('fs:read-file', async (_event, filePath: string) => {
    assertValidPath(filePath);
    return readFile(filePath, 'utf-8');
  });

  ipcMain.handle('fs:write-file', async (_event, filePath: string, content: string) => {
    assertValidPath(filePath);
    await writeFile(filePath, content, 'utf-8');
  });

  ipcMain.handle('fs:rename', async (_event, oldPath: string, newPath: string) => {
    assertValidPath(oldPath);
    assertValidPath(newPath);
    return filesystemService.rename(oldPath, newPath);
  });

  ipcMain.handle('fs:trash', async (_event, filePath: string) => {
    assertValidPath(filePath);
    await shell.trashItem(filePath);
  });

  ipcMain.handle('fs:move', async (_event, srcPath: string, destDir: string) => {
    assertValidPath(srcPath);
    assertValidPath(destDir);
    return filesystemService.move(srcPath, destDir);
  });

  ipcMain.handle('fs:exists', async (_event, filePath: string) => {
    assertValidPath(filePath);
    return filesystemService.exists(filePath);
  });

  ipcMain.handle('fs:stat', async (_event, filePath: string) => {
    assertValidPath(filePath);
    return filesystemService.stat(filePath);
  });

  ipcMain.handle('fs:watch', async (_event, projectId: string, rootPath: string) => {
    openProjectRoots.add(rootPath);
    const win = getWindow();
    await fileWatcherService.startWatching(
      projectId,
      rootPath,
      (pid: string, events: WatchEvent[]) => {
        if (win && !win.isDestroyed()) {
          win.webContents.send('fs:changed', { projectId: pid, events });
        }
      }
    );
  });

  ipcMain.handle('fs:unwatch', async (_event, projectId: string) => {
    await fileWatcherService.stopWatching(projectId);
  });
}

export function cleanupFilesystemHandlers(): void {
  fileWatcherService?.stopAll();
}

/** Exposed for testing -- add a root without opening a dialog */
export function addProjectRoot(rootPath: string): void {
  openProjectRoots.add(rootPath);
}
