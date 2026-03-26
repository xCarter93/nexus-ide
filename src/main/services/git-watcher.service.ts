import chokidar from 'chokidar';
import { join } from 'path';
import { EventEmitter } from 'events';

/**
 * Watches both .git internals (index, HEAD) AND working tree files for changes,
 * emitting debounced 'status-changed' events. The git-internal watcher catches
 * stage/commit/checkout; the working-tree watcher catches file edits/saves.
 */
export class GitWatcher extends EventEmitter {
  private gitWatcher: chokidar.FSWatcher | null = null;
  private treeWatcher: chokidar.FSWatcher | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private readonly projectPath: string;
  private readonly gitDebounceMs: number;
  private readonly treeDebounceMs: number;

  constructor(projectPath: string, gitDebounceMs = 100, treeDebounceMs = 500) {
    super();
    this.projectPath = projectPath;
    this.gitDebounceMs = gitDebounceMs;
    this.treeDebounceMs = treeDebounceMs;
  }

  start(): void {
    if (this.gitWatcher) return; // Already watching

    // Watch .git internals — fires on stage, commit, checkout, rebase
    const gitIndex = join(this.projectPath, '.git', 'index');
    const gitHead = join(this.projectPath, '.git', 'HEAD');

    this.gitWatcher = chokidar.watch([gitIndex, gitHead], {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 50,
        pollInterval: 25,
      },
      usePolling: false,
      followSymlinks: false,
    });

    this.gitWatcher.on('change', () => {
      this.scheduleEmit(this.gitDebounceMs);
    });

    // Watch working tree — fires on file edits/saves/creates/deletes
    this.treeWatcher = chokidar.watch(this.projectPath, {
      persistent: true,
      ignoreInitial: true,
      ignored: [
        /(^|[/\\])\./,         // dotfiles/dotdirs (.git, .env, etc.)
        '**/node_modules/**',
        '**/dist/**',
        '**/build/**',
        '**/.next/**',
        '**/coverage/**',
      ],
      depth: 10,
      usePolling: false,
      followSymlinks: false,
    });

    this.treeWatcher.on('all', () => {
      this.scheduleEmit(this.treeDebounceMs);
    });
  }

  private scheduleEmit(debounceMs: number): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      this.emit('status-changed', { projectPath: this.projectPath });
    }, debounceMs);
  }

  async dispose(): Promise<void> {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.gitWatcher) {
      await this.gitWatcher.close();
      this.gitWatcher = null;
    }
    if (this.treeWatcher) {
      await this.treeWatcher.close();
      this.treeWatcher = null;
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
