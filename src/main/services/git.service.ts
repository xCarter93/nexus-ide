import simpleGit, { type SimpleGit } from 'simple-git';
import type { GitStatus, ChangedFile, BranchInfo, CommitInfo, FileDiffContents, GitFileStatus, CommitFileDiff, CommitDiffResult } from '@nexus-ide/shared';
import { readFile } from 'fs/promises';
import { extname, isAbsolute, join, relative } from 'path';

// Timeout tiers for different operation types
const GIT_TIMEOUTS = {
  LOCAL: 30_000,    // 30s for local operations
  NETWORK: 120_000, // 2min for push/pull
  LONG: 300_000,    // 5min for clone/large operations
};

// Per-worktree mutex locks to serialize concurrent git operations
const operationLocks = new Map<string, Promise<void>>();

/**
 * Create a simple-git instance configured for the given worktree path.
 */
function createGitInstance(worktreePath: string, timeout = GIT_TIMEOUTS.LOCAL): SimpleGit {
  return simpleGit({
    baseDir: worktreePath,
    binary: 'git',
    maxConcurrentProcesses: 6,
    timeout: { block: timeout },
  });
}

/**
 * Per-worktree mutex: serializes git operations on the same repository
 * to prevent concurrent access issues.
 */
async function withGitLock<T>(worktreePath: string, operation: () => Promise<T>): Promise<T> {
  // Wait for any existing operation on this worktree to complete
  const existing = operationLocks.get(worktreePath);
  if (existing) {
    try {
      await existing;
    } catch {
      // Previous operation failed, but we still proceed
    }
  }

  let resolve!: () => void;
  const lockPromise = new Promise<void>((r) => {
    resolve = r;
  });
  operationLocks.set(worktreePath, lockPromise);

  try {
    return await operation();
  } finally {
    resolve();
    // Only delete if this is still our lock (no race with newer operations)
    if (operationLocks.get(worktreePath) === lockPromise) {
      operationLocks.delete(worktreePath);
    }
  }
}

// Map file extension to Monaco language ID
const LANG_MAP: Record<string, string> = {
  '.ts': 'typescript',
  '.tsx': 'typescriptreact',
  '.js': 'javascript',
  '.jsx': 'javascriptreact',
  '.json': 'json',
  '.md': 'markdown',
  '.css': 'css',
  '.scss': 'scss',
  '.less': 'less',
  '.html': 'html',
  '.xml': 'xml',
  '.py': 'python',
  '.rs': 'rust',
  '.go': 'go',
  '.java': 'java',
  '.c': 'c',
  '.cpp': 'cpp',
  '.h': 'c',
  '.hpp': 'cpp',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.toml': 'toml',
  '.sh': 'shellscript',
  '.bash': 'shellscript',
  '.zsh': 'shellscript',
  '.sql': 'sql',
  '.graphql': 'graphql',
  '.svg': 'xml',
};

function detectLanguage(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  return LANG_MAP[ext] ?? 'plaintext';
}

/**
 * Map simple-git status file codes to our GitFileStatus type.
 */
function mapFileStatus(index: string, workingDir: string): { staged: GitFileStatus | null; unstaged: GitFileStatus | null } {
  const mapCode = (code: string): GitFileStatus | null => {
    switch (code) {
      case 'M': return 'modified';
      case 'A': return 'added';
      case 'D': return 'deleted';
      case 'R': return 'renamed';
      case '?': return 'untracked';
      case 'U': return 'conflict';
      case '!': return 'ignored';
      case 'C': return 'added'; // copied
      case ' ': return null;
      default: return null;
    }
  };

  return {
    staged: mapCode(index),
    unstaged: mapCode(workingDir),
  };
}

// ---- Public API ----

export async function isGitRepo(projectPath: string): Promise<boolean> {
  const git = createGitInstance(projectPath);
  return git.checkIsRepo();
}

export async function initRepo(projectPath: string): Promise<void> {
  const git = createGitInstance(projectPath);
  await git.init();
}

export async function getGitStatus(projectPath: string): Promise<GitStatus> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    const status = await git.status();

    const staged: ChangedFile[] = [];
    const unstaged: ChangedFile[] = [];

    for (const file of status.files) {
      const { staged: stagedStatus, unstaged: unstagedStatus } = mapFileStatus(file.index, file.working_dir);

      if (stagedStatus) {
        staged.push({
          path: file.path,
          status: stagedStatus,
          ...(stagedStatus === 'renamed' && file.path.includes(' -> ')
            ? { oldPath: file.path.split(' -> ')[0], path: file.path.split(' -> ')[1] }
            : {}),
        } as ChangedFile);
      }

      if (unstagedStatus) {
        unstaged.push({
          path: file.path,
          status: unstagedStatus,
          ...(unstagedStatus === 'renamed' && file.path.includes(' -> ')
            ? { oldPath: file.path.split(' -> ')[0], path: file.path.split(' -> ')[1] }
            : {}),
        } as ChangedFile);
      }
    }

    return {
      branch: status.current,
      staged,
      unstaged,
      ahead: status.ahead,
      behind: status.behind,
      isClean: status.isClean(),
      hasConflicts: status.conflicted.length > 0,
    };
  });
}

export async function stageFile(projectPath: string, filePaths: string[]): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.add(filePaths);
  });
}

export async function unstageFile(projectPath: string, filePaths: string[]): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.reset(['HEAD', '--', ...filePaths]);
  });
}

export async function stageAll(projectPath: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.add('.');
  });
}

export async function unstageAll(projectPath: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.reset(['HEAD']);
  });
}

export async function commitChanges(projectPath: string, message: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.commit(message);
  });
}

export async function pushBranch(projectPath: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath, GIT_TIMEOUTS.NETWORK);
    try {
      await git.push();
    } catch (err) {
      // If no upstream, push with --set-upstream to origin
      if (err instanceof Error && err.message.includes('has no upstream branch')) {
        const branch = (await git.branchLocal()).current;
        await git.push(['--set-upstream', 'origin', branch]);
      } else {
        throw err;
      }
    }
  });
}

export async function pullBranch(projectPath: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath, GIT_TIMEOUTS.NETWORK);
    try {
      await git.pull();
    } catch (err) {
      // If no tracking info, provide a clear error instead of raw git output
      if (err instanceof Error && err.message.includes('no tracking information')) {
        throw new Error('This branch has no remote tracking branch. Push first to set up tracking.');
      }
      throw err;
    }
  });
}

export async function getBranches(projectPath: string): Promise<BranchInfo> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);

    const localResult = await git.branchLocal();
    const remoteResult = await git.branch(['-r']);

    const branches: BranchInfo['branches'] = [];

    for (const name of localResult.all) {
      branches.push({
        name,
        isRemote: false,
        lastCommitDate: undefined,
      });
    }

    for (const name of remoteResult.all) {
      // Skip HEAD pointer refs like "origin/HEAD -> origin/main"
      if (name.includes('->')) continue;
      branches.push({
        name,
        isRemote: true,
        lastCommitDate: undefined,
      });
    }

    return {
      current: localResult.current || null,
      branches,
    };
  });
}

export async function checkoutBranch(projectPath: string, branch: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.checkout(branch);
  });
}

export async function createBranch(projectPath: string, branchName: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.checkoutLocalBranch(branchName);
  });
}

export async function getLog(projectPath: string, limit: number): Promise<CommitInfo[]> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    try {
      const log = await git.log({
        maxCount: limit,
        format: {
          hash: '%H',
          abbreviatedHash: '%h',
          message: '%s',
          author: '%an',
          date: '%aI',
          refs: '%D',
          parentHashes: '%P',
        },
      });

      return log.all.map((entry) => ({
        hash: entry.hash,
        abbreviatedHash: entry.abbreviatedHash,
        message: entry.message,
        author: entry.author,
        date: entry.date,
        refs: entry.refs,
        parentHashes: entry.parentHashes ? entry.parentHashes.split(' ').filter(Boolean) : [],
      }));
    } catch (err) {
      // Empty repos (no commits yet) throw "does not have any commits yet"
      if (err instanceof Error && err.message.includes('does not have any commits yet')) {
        return [];
      }
      throw err;
    }
  });
}

export async function getDiff(projectPath: string, filePath: string): Promise<FileDiffContents> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    // filePath may be relative (from git status) or absolute
    const gitPath = isAbsolute(filePath)
      ? relative(projectPath, filePath).replace(/\\/g, '/')
      : filePath.replace(/\\/g, '/');
    const fullPath = isAbsolute(filePath)
      ? filePath
      : join(projectPath, filePath);

    let original = '';
    try {
      original = await git.show([`HEAD:${gitPath}`]);
    } catch {
      // New file (not in HEAD), original is empty
    }

    let modified = '';
    try {
      modified = await readFile(fullPath, 'utf-8');
    } catch {
      // Deleted file, modified is empty
    }

    return {
      original,
      modified,
      language: detectLanguage(filePath),
    };
  });
}

export async function getCommitDiff(projectPath: string, commitHash: string): Promise<CommitDiffResult> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    // Get commit message
    const message = (await git.raw(['log', '-1', '--format=%s', commitHash])).trim();
    // Get list of changed files with status
    const diffSummary = await git.diffSummary([`${commitHash}~1`, commitHash]);
    const files: CommitFileDiff[] = [];
    for (const file of diffSummary.files) {
      const filePath = file.file;
      let original = '';
      let modified = '';
      try { original = await git.show([`${commitHash}~1:${filePath}`]); } catch { /* new file */ }
      try { modified = await git.show([`${commitHash}:${filePath}`]); } catch { /* deleted file */ }
      const lang = detectLanguage(filePath);
      const insertions = 'insertions' in file ? file.insertions : 0;
      const status = insertions > 0 && !original ? 'added' as const : !modified ? 'deleted' as const : 'modified' as const;
      files.push({ filePath, original, modified, language: lang, status });
    }
    return { hash: commitHash, message, files };
  });
}

export async function undoLastAction(projectPath: string): Promise<void> {
  return withGitLock(projectPath, async () => {
    const git = createGitInstance(projectPath);
    await git.reset(['--soft', 'HEAD~1']);
  });
}
