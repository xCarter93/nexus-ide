export type GitFileStatus = 'modified' | 'added' | 'deleted' | 'untracked' | 'renamed' | 'conflict' | 'ignored';

export interface ChangedFile {
  path: string;
  status: GitFileStatus;
  oldPath?: string; // for renames
}

export interface GitStatus {
  branch: string | null;
  staged: ChangedFile[];
  unstaged: ChangedFile[];
  ahead: number;
  behind: number;
  isClean: boolean;
  hasConflicts: boolean;
}

export interface BranchInfo {
  current: string | null;
  branches: { name: string; isRemote: boolean; lastCommitDate?: string }[];
}

export interface CommitInfo {
  hash: string;
  abbreviatedHash: string;
  message: string;
  author: string;
  date: string; // ISO string
  refs: string; // branch/tag refs
  parentHashes: string[]; // for branch graph
}

export interface FileDiffContents {
  original: string; // HEAD version
  modified: string; // working tree version
  language: string; // Monaco language ID
}

export interface CommitFileDiff {
  filePath: string;
  original: string;
  modified: string;
  language: string;
  status: 'added' | 'modified' | 'deleted';
}

export interface CommitDiffResult {
  hash: string;
  message: string;
  files: CommitFileDiff[];
}
