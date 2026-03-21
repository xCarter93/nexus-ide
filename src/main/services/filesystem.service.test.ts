import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdirSync, writeFileSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { FilesystemService } from './filesystem.service';

describe('FilesystemService', () => {
  let service: FilesystemService;
  let testDir: string;

  beforeEach(() => {
    service = new FilesystemService();
    testDir = join(tmpdir(), `nexus-test-${Date.now()}`);
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  describe('readdir', () => {
    it('returns sorted FileEntry[] with folders first then files alphabetically', async () => {
      writeFileSync(join(testDir, 'zebra.ts'), '');
      writeFileSync(join(testDir, 'alpha.ts'), '');
      mkdirSync(join(testDir, 'beta-dir'));
      mkdirSync(join(testDir, 'alpha-dir'));
      const entries = await service.readdir(testDir);
      expect(entries.map(e => e.name)).toEqual(['alpha-dir', 'beta-dir', 'alpha.ts', 'zebra.ts']);
      expect(entries[0].isDirectory).toBe(true);
      expect(entries[2].isDirectory).toBe(false);
      expect(entries[0].id).toBe(join(testDir, 'alpha-dir'));
    });

    it('returns empty children array for directories (expandable in tree)', async () => {
      mkdirSync(join(testDir, 'subdir'));
      const entries = await service.readdir(testDir);
      const dir = entries.find(e => e.name === 'subdir');
      expect(dir?.children).toEqual([]);
    });
  });

  describe('mkdir', () => {
    it('creates directory and returns FileEntry', async () => {
      const entry = await service.mkdir(testDir, 'new-folder');
      expect(entry.name).toBe('new-folder');
      expect(entry.isDirectory).toBe(true);
      expect(entry.id).toBe(join(testDir, 'new-folder'));
    });
  });

  describe('rename', () => {
    it('renames a file', async () => {
      writeFileSync(join(testDir, 'old.txt'), 'content');
      await service.rename(join(testDir, 'old.txt'), join(testDir, 'new.txt'));
      expect(await service.exists(join(testDir, 'new.txt'))).toBe(true);
      expect(await service.exists(join(testDir, 'old.txt'))).toBe(false);
    });
  });

  describe('move', () => {
    it('moves a file into a destination directory', async () => {
      writeFileSync(join(testDir, 'file.txt'), 'content');
      mkdirSync(join(testDir, 'dest'));
      await service.move(join(testDir, 'file.txt'), join(testDir, 'dest'));
      expect(await service.exists(join(testDir, 'dest', 'file.txt'))).toBe(true);
      expect(await service.exists(join(testDir, 'file.txt'))).toBe(false);
    });
  });

  describe('exists', () => {
    it('returns true for existing file', async () => {
      writeFileSync(join(testDir, 'exists.txt'), '');
      expect(await service.exists(join(testDir, 'exists.txt'))).toBe(true);
    });
    it('returns false for missing file', async () => {
      expect(await service.exists(join(testDir, 'missing.txt'))).toBe(false);
    });
  });

  describe('stat', () => {
    it('returns FileStat for a file', async () => {
      writeFileSync(join(testDir, 'stat.txt'), 'hello');
      const stat = await service.stat(join(testDir, 'stat.txt'));
      expect(stat.isFile).toBe(true);
      expect(stat.isDirectory).toBe(false);
      expect(stat.size).toBeGreaterThan(0);
      expect(stat.modifiedMs).toBeGreaterThan(0);
    });
  });

  describe('validatePath', () => {
    it('allows paths within allowed roots', () => {
      expect(service.validatePath(join(testDir, 'sub/file.ts'), [testDir])).toBe(true);
    });
    it('blocks paths outside allowed roots', () => {
      expect(service.validatePath('/etc/passwd', [testDir])).toBe(false);
    });
    it('blocks path traversal attempts', () => {
      expect(service.validatePath(join(testDir, '../../etc/passwd'), [testDir])).toBe(false);
    });
  });
});
