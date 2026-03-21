export interface FileEntry {
  id: string; // absolute path as unique ID
  name: string; // file/folder display name
  isDirectory: boolean;
  children?: FileEntry[] | null; // null = not yet loaded, undefined = not a dir, [] = empty dir
}

export interface FileStat {
  size: number;
  isDirectory: boolean;
  isFile: boolean;
  modifiedMs: number;
  createdMs: number;
}

export interface WatchEvent {
  type: 'add' | 'addDir' | 'change' | 'unlink' | 'unlinkDir';
  path: string;
}

export interface ProjectInfo {
  id: string; // nanoid
  rootPath: string; // absolute path to project root
  name: string; // folder name (last path segment)
  openedAt: number; // Date.now() when opened
}
