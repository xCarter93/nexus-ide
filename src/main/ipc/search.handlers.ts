import { ipcMain } from 'electron';
import type { SearchOptions, Replacement } from '@nexus-ide/shared';
import { searchProject, replaceInFiles, cancelSearch } from '../services/search.service';

/**
 * Register all search IPC handlers.
 * Follows the same pattern as git.handlers.ts.
 */
export function registerSearchHandlers(): void {
  ipcMain.handle(
    'search:query',
    async (_event, projectPaths: string[], query: string, options: SearchOptions) => {
      try {
        return await searchProject(projectPaths, query, options);
      } catch (err) {
        throw new Error(`Search failed: ${(err as Error).message}`);
      }
    },
  );

  ipcMain.handle('search:replace', async (_event, replacements: Replacement[]) => {
    try {
      return await replaceInFiles(replacements);
    } catch (err) {
      throw new Error(`Replace failed: ${(err as Error).message}`);
    }
  });

  ipcMain.handle('search:cancel', async () => {
    cancelSearch();
  });
}

/**
 * Clean up all search handlers.
 * Called on app quit.
 */
export function cleanupSearchHandlers(): void {
  cancelSearch();
  ipcMain.removeHandler('search:query');
  ipcMain.removeHandler('search:replace');
  ipcMain.removeHandler('search:cancel');
}
