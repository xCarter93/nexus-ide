import { watch, type FSWatcher } from 'chokidar';
import { readFile } from 'fs/promises';
import { join, relative, basename } from 'path';
import ignore, { type Ignore } from 'ignore';
import type { WatchEvent } from '@nexus-ide/shared';

// Hardcoded directory names to ignore for performance
const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  'coverage',
  '__pycache__',
  'venv',
  '.venv',
  '.cache',
  '.turbo',
  'out',
]);

const IGNORED_FILES = new Set(['.DS_Store']);

export class FileWatcherService {
  private watchers = new Map<string, FSWatcher>();
  private pendingEvents = new Map<string, WatchEvent[]>();
  private debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();

  async startWatching(
    projectId: string,
    rootPath: string,
    sendEvent: (projectId: string, events: WatchEvent[]) => void
  ): Promise<void> {
    // Stop existing watcher for this project if any
    await this.stopWatching(projectId);

    // Parse .gitignore
    let ig: Ignore | null = null;
    try {
      const gitignoreContent = await readFile(join(rootPath, '.gitignore'), 'utf-8');
      ig = ignore().add(gitignoreContent);
    } catch {
      // No .gitignore, that's fine
    }

    const watcher = watch(rootPath, {
      ignored: (filePath: string) => {
        const rel = relative(rootPath, filePath);
        if (!rel || rel === '.') return false;

        // Check each path segment against hardcoded ignore lists
        const segments = rel.split('/');
        for (const seg of segments) {
          if (IGNORED_DIRS.has(seg)) return true;
        }
        if (IGNORED_FILES.has(basename(filePath))) return true;

        // Check .gitignore patterns
        if (ig) {
          try {
            return ig.ignores(rel);
          } catch {
            return false;
          }
        }
        return false;
      },
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 50 },
    });

    watcher.on('all', (eventType, filePath) => {
      const event: WatchEvent = {
        type: eventType as WatchEvent['type'],
        path: filePath,
      };
      this.bufferEvent(projectId, event, sendEvent);
    });

    // Wait for watcher to be ready
    await new Promise<void>((resolve) => {
      watcher.on('ready', resolve);
    });

    this.watchers.set(projectId, watcher);
  }

  private bufferEvent(
    projectId: string,
    event: WatchEvent,
    sendEvent: (projectId: string, events: WatchEvent[]) => void
  ): void {
    const events = this.pendingEvents.get(projectId) ?? [];
    events.push(event);
    this.pendingEvents.set(projectId, events);

    // Debounce: flush after 200ms of quiet
    const existing = this.debounceTimers.get(projectId);
    if (existing) clearTimeout(existing);

    this.debounceTimers.set(
      projectId,
      setTimeout(() => {
        const batch = this.pendingEvents.get(projectId) ?? [];
        this.pendingEvents.delete(projectId);
        this.debounceTimers.delete(projectId);
        if (batch.length > 0) {
          sendEvent(projectId, batch);
        }
      }, 200)
    );
  }

  async stopWatching(projectId: string): Promise<void> {
    const timer = this.debounceTimers.get(projectId);
    if (timer) clearTimeout(timer);
    this.debounceTimers.delete(projectId);
    this.pendingEvents.delete(projectId);

    const watcher = this.watchers.get(projectId);
    if (watcher) {
      await watcher.close();
      this.watchers.delete(projectId);
    }
  }

  async stopAll(): Promise<void> {
    const ids = [...this.watchers.keys()];
    await Promise.all(ids.map((id) => this.stopWatching(id)));
  }
}
