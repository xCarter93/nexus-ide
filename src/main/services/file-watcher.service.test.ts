import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { FileWatcherService } from './file-watcher.service';

describe('FileWatcherService', () => {
  let service: FileWatcherService;
  let testDir: string;

  beforeEach(() => {
    service = new FileWatcherService();
    testDir = join(tmpdir(), `nexus-watcher-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(async () => {
    await service.stopAll();
    rmSync(testDir, { recursive: true, force: true });
  });

  it('starts and stops watcher without error', async () => {
    const sendEvent = vi.fn();
    await service.startWatching('test-project', testDir, sendEvent);
    await service.stopWatching('test-project');
    expect(sendEvent).not.toThrow; // just verifying no crash
  });

  it('detects new file creation and sends batched event', async () => {
    const sendEvent = vi.fn();
    await service.startWatching('test-project', testDir, sendEvent);

    // Wait for watcher to be ready
    await new Promise(r => setTimeout(r, 500));

    writeFileSync(join(testDir, 'new-file.txt'), 'hello');

    // Wait for debounced flush (200ms buffer + margin)
    await new Promise(r => setTimeout(r, 1000));

    expect(sendEvent).toHaveBeenCalledWith(
      'test-project',
      expect.arrayContaining([
        expect.objectContaining({ type: 'add', path: expect.stringContaining('new-file.txt') })
      ])
    );
  });

  it('ignores node_modules and .git directories', async () => {
    mkdirSync(join(testDir, 'node_modules'), { recursive: true });
    mkdirSync(join(testDir, '.git'), { recursive: true });
    const sendEvent = vi.fn();
    await service.startWatching('test-project', testDir, sendEvent);
    await new Promise(r => setTimeout(r, 500));

    writeFileSync(join(testDir, 'node_modules', 'ignored.js'), '');
    writeFileSync(join(testDir, '.git', 'ignored.txt'), '');
    await new Promise(r => setTimeout(r, 1000));

    // sendEvent should NOT have been called for ignored dirs
    const calls = sendEvent.mock.calls;
    const allEvents = calls.flatMap(c => c[1]);
    const ignoredEvents = allEvents.filter((e: any) =>
      e.path.includes('node_modules') || e.path.includes('.git')
    );
    expect(ignoredEvents.length).toBe(0);
  });
});
