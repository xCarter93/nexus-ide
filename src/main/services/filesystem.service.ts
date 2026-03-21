import { readdir, mkdir, rename as fsRename, stat as fsStat, access } from 'fs/promises';
import { join, resolve, basename } from 'path';
import type { FileEntry, FileStat } from '@nexus-ide/shared';

export class FilesystemService {
  async readdir(dirPath: string): Promise<FileEntry[]> {
    const entries = await readdir(dirPath, { withFileTypes: true });
    const fileEntries: FileEntry[] = entries.map((entry) => ({
      id: join(dirPath, entry.name),
      name: entry.name,
      isDirectory: entry.isDirectory(),
      children: entry.isDirectory() ? null : undefined,
    }));

    // Sort: folders first, then files, alphabetical within each group
    return fileEntries.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  }

  async mkdir(dirPath: string, name: string): Promise<FileEntry> {
    const fullPath = join(dirPath, name);
    await mkdir(fullPath, { recursive: false });
    return { id: fullPath, name, isDirectory: true, children: null };
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    await fsRename(oldPath, newPath);
  }

  async move(srcPath: string, destDir: string): Promise<void> {
    const fileName = basename(srcPath);
    const destPath = join(destDir, fileName);
    await fsRename(srcPath, destPath);
  }

  async exists(filePath: string): Promise<boolean> {
    try {
      await access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async stat(filePath: string): Promise<FileStat> {
    const s = await fsStat(filePath);
    return {
      size: s.size,
      isDirectory: s.isDirectory(),
      isFile: s.isFile(),
      modifiedMs: s.mtimeMs,
      createdMs: s.birthtimeMs,
    };
  }

  validatePath(requestedPath: string, allowedRoots: string[]): boolean {
    const resolved = resolve(requestedPath);
    return allowedRoots.some((root) => resolved.startsWith(resolve(root)));
  }
}
