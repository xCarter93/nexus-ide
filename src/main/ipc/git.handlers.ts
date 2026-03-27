import { ipcMain, BrowserWindow } from 'electron';
import {
  isGitRepo,
  initRepo,
  getGitStatus,
  stageFile,
  unstageFile,
  stageAll,
  unstageAll,
  commitChanges,
  pushBranch,
  pullBranch,
  getBranches,
  checkoutBranch,
  createBranch,
  getLog,
  getDiff,
  undoLastAction,
  getCommitDiff,
} from '../services/git.service';
import {
  startGitWatcher,
  stopGitWatcher,
  stopAllGitWatchers,
} from '../services/git-watcher.service';

/**
 * Register all git IPC handlers.
 * Follows the same pattern as filesystem.handlers.ts — uses
 * BrowserWindow.getAllWindows() for broadcasting events.
 */
export function registerGitHandlers(): void {
  // --- Read-only operations ---

  ipcMain.handle('git:is-repo', async (_event, projectPath: string) => {
    try {
      return await isGitRepo(projectPath);
    } catch (err) {
      throw new Error(`Failed to check if path is a git repo: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:status', async (_event, projectPath: string) => {
    try {
      return await getGitStatus(projectPath);
    } catch (err) {
      throw new Error(`Failed to get git status: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:branches', async (_event, projectPath: string) => {
    try {
      return await getBranches(projectPath);
    } catch (err) {
      throw new Error(`Failed to get branches: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:log', async (_event, projectPath: string, limit: number) => {
    try {
      return await getLog(projectPath, limit);
    } catch (err) {
      throw new Error(`Failed to get git log: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:diff', async (_event, projectPath: string, filePath: string) => {
    try {
      return await getDiff(projectPath, filePath);
    } catch (err) {
      throw new Error(`Failed to get diff: ${(err as Error).message}`);
    }
  });

  // --- Mutating operations ---

  ipcMain.handle('git:init', async (_event, projectPath: string) => {
    try {
      await initRepo(projectPath);
    } catch (err) {
      throw new Error(`Failed to initialize git repo: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:stage', async (_event, projectPath: string, filePaths: string[]) => {
    try {
      await stageFile(projectPath, filePaths);
    } catch (err) {
      throw new Error(`Failed to stage files: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:unstage', async (_event, projectPath: string, filePaths: string[]) => {
    try {
      await unstageFile(projectPath, filePaths);
    } catch (err) {
      throw new Error(`Failed to unstage files: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:stage-all', async (_event, projectPath: string) => {
    try {
      await stageAll(projectPath);
    } catch (err) {
      throw new Error(`Failed to stage all files: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:unstage-all', async (_event, projectPath: string) => {
    try {
      await unstageAll(projectPath);
    } catch (err) {
      throw new Error(`Failed to unstage all files: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:commit', async (_event, projectPath: string, message: string) => {
    try {
      await commitChanges(projectPath, message);
    } catch (err) {
      throw new Error(`Failed to commit: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:push', async (_event, projectPath: string) => {
    try {
      await pushBranch(projectPath);
    } catch (err) {
      throw new Error(`Failed to push: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:pull', async (_event, projectPath: string) => {
    try {
      await pullBranch(projectPath);
    } catch (err) {
      throw new Error(`Failed to pull: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:checkout', async (_event, projectPath: string, branch: string) => {
    try {
      await checkoutBranch(projectPath, branch);
    } catch (err) {
      throw new Error(`Failed to checkout branch: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:create-branch', async (_event, projectPath: string, branchName: string) => {
    try {
      await createBranch(projectPath, branchName);
    } catch (err) {
      throw new Error(`Failed to create branch: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:undo', async (_event, projectPath: string) => {
    try {
      await undoLastAction(projectPath);
    } catch (err) {
      throw new Error(`Failed to undo last action: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:commit-diff', async (_event, projectPath: string, commitHash: string) => {
    try {
      return await getCommitDiff(projectPath, commitHash);
    } catch (err) {
      throw new Error(`commit-diff failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  });

  // --- Watcher management ---

  ipcMain.handle('git:watch', async (_event, projectPath: string) => {
    try {
      const watcher = startGitWatcher(projectPath);

      // Forward status-changed events to all renderer windows
      watcher.on('status-changed', (data: { projectPath: string }) => {
        for (const win of BrowserWindow.getAllWindows()) {
          if (!win.isDestroyed()) {
            win.webContents.send('git:status-changed', { projectPath: data.projectPath });
          }
        }
      });
    } catch (err) {
      throw new Error(`Failed to start git watcher: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('git:unwatch', async (_event, projectPath: string) => {
    try {
      stopGitWatcher(projectPath);
    } catch (err) {
      throw new Error(`Failed to stop git watcher: ${(err as Error).message}`);
    }
  });
}

/**
 * Clean up all git handlers and watchers.
 * Called on app quit.
 */
export function cleanupGitHandlers(): void {
  stopAllGitWatchers();

  // Remove all git IPC handlers
  ipcMain.removeHandler('git:is-repo');
  ipcMain.removeHandler('git:init');
  ipcMain.removeHandler('git:status');
  ipcMain.removeHandler('git:stage');
  ipcMain.removeHandler('git:unstage');
  ipcMain.removeHandler('git:stage-all');
  ipcMain.removeHandler('git:unstage-all');
  ipcMain.removeHandler('git:commit');
  ipcMain.removeHandler('git:push');
  ipcMain.removeHandler('git:pull');
  ipcMain.removeHandler('git:branches');
  ipcMain.removeHandler('git:checkout');
  ipcMain.removeHandler('git:create-branch');
  ipcMain.removeHandler('git:diff');
  ipcMain.removeHandler('git:log');
  ipcMain.removeHandler('git:undo');
  ipcMain.removeHandler('git:commit-diff');
  ipcMain.removeHandler('git:watch');
  ipcMain.removeHandler('git:unwatch');
}
