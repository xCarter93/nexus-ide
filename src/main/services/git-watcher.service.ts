import chokidar from 'chokidar';
import { join } from 'path';
import { EventEmitter } from 'events';

/**
 * Watches .git/index and .git/HEAD for changes and emits debounced
 * 'status-changed' events. Uses only 2 file descriptors per project
 * (not the entire tree).
 */
export class GitWatcher extends EventEmitter {
  private watcher: chokidar.FSWatcher | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private readonly projectPath: string;
  private readonly debounceMs: number;

  constructor(projectPath: string, debounceMs = 100) {
    super();
    this.projectPath = projectPath;
    this.debounceMs = debounceMs;
  }

  start(): void {
    if (this.watcher) return; // Already watching

    const gitIndex = join(this.projectPath, '.git', 'index');
    const gitHead = join(this.projectPath, '.git', 'HEAD');

    this.watcher = chokidar.watch([gitIndex, gitHead], {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 50,
        pollInterval: 25,
      },
      usePolling: false,
      followSymlinks: false,
    });

    this.watcher.on('change', () => {
      // Debounce rapid .git file changes (e.g., during rebase or merge)
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }
      this.debounceTimer = setTimeout(() => {
        this.debounceTimer = null;
        this.emit('status-changed', { projectPath: this.projectPath });
      }, this.debounceMs);
    });
  }

  async dispose(): Promise<void> {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
    this.removeAllListeners();
  }
}

// Singleton registry: one watcher per project path
export const gitWatcherRegistry = new Map<string, GitWatcher>();

/**
 * Start a git watcher for the given project path.
 * Returns existing watcher if already running.
 */
export function startGitWatcher(projectPath: string): GitWatcher {
  let watcher = gitWatcherRegistry.get(projectPath);
  if (watcher) return watcher;

  watcher = new GitWatcher(projectPath);
  watcher.start();
  gitWatcherRegistry.set(projectPath, watcher);
  return watcher;
}

/**
 * Stop and dispose the git watcher for the given project path.
 */
export function stopGitWatcher(projectPath: string): void {
  const watcher = gitWatcherRegistry.get(projectPath);
  if (watcher) {
    watcher.dispose();
    gitWatcherRegistry.delete(projectPath);
  }
}

/**
 * Stop and dispose all active git watchers.
 */
export function stopAllGitWatchers(): void {
  for (const watcher of gitWatcherRegistry.values()) {
    watcher.dispose();
  }
  gitWatcherRegistry.clear();
}
