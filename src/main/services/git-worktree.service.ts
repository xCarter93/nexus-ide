/**
 * Git worktree lifecycle management for agent sessions.
 *
 * Each agent gets an isolated worktree for writes, preventing conflicts
 * between parallel agents and the user's working tree. Worktrees are
 * created lazily on first write and cleaned up on session end, discard,
 * or after successful merge-back.
 */
import { execFile } from 'child_process';
import { promisify } from 'util';
import { join, basename } from 'path';
import { mkdir, rm, readFile } from 'fs/promises';
import { existsSync, readdirSync } from 'fs';
import simpleGit from 'simple-git';
import { homedir } from 'os';
import { executeWorktreeSetup } from './llm/worktree-setup';

const execFileAsync = promisify(execFile);
const WORKTREE_BASE = join(homedir(), '.nexus', 'worktrees');

interface WorktreeInfo {
  mainRepoPath: string;
  worktreePath: string;
  branchName: string;
}

/** Active worktrees keyed by sessionId */
const activeWorktrees = new Map<string, WorktreeInfo>();

/**
 * Create a git worktree for an agent session.
 * Branch naming: nexus/agent-{sessionId}, based off current HEAD.
 */
export async function createAgentWorktree(
  mainRepoPath: string,
  sessionId: string,
): Promise<string> {
  const worktreePath = join(WORKTREE_BASE, basename(mainRepoPath), sessionId);
  const branchName = `nexus/agent-${sessionId}`;

  // Create parent directory
  await mkdir(join(worktreePath, '..'), { recursive: true });

  // Get current HEAD commit
  const git = simpleGit({ baseDir: mainRepoPath, binary: 'git', timeout: { block: 30_000 } });
  const currentHead = (await git.revparse(['HEAD'])).trim();

  // Create worktree with a new branch based on current HEAD
  await execFileAsync(
    'git',
    ['-C', mainRepoPath, 'worktree', 'add', worktreePath, '-b', branchName, currentHead],
    { timeout: 120_000 },
  );

  activeWorktrees.set(sessionId, { mainRepoPath, worktreePath, branchName });

  // Run worktree setup scripts (e.g. npm install, env copy) after creation
  const setupResult = await executeWorktreeSetup(worktreePath, mainRepoPath);
  if (setupResult.errors.length > 0) {
    console.warn('[git-worktree] Setup script errors:', setupResult.errors);
  }

  return worktreePath;
}

/**
 * Remove an agent's worktree and its branch.
 */
export async function removeAgentWorktree(sessionId: string): Promise<void> {
  const info = activeWorktrees.get(sessionId);
  if (!info) return;

  const { mainRepoPath, worktreePath, branchName } = info;

  // Try git worktree remove; fall back to manual cleanup
  try {
    await execFileAsync(
      'git',
      ['-C', mainRepoPath, 'worktree', 'remove', '--force', worktreePath],
      { timeout: 30_000 },
    );
  } catch {
    // Manual cleanup
    await rm(worktreePath, { recursive: true, force: true });
    try {
      await execFileAsync('git', ['-C', mainRepoPath, 'worktree', 'prune'], { timeout: 30_000 });
    } catch {
      // Best effort
    }
  }

  // Try to delete the branch
  try {
    await execFileAsync('git', ['-C', mainRepoPath, 'branch', '-D', branchName], {
      timeout: 30_000,
    });
  } catch {
    // Branch may already be gone
  }

  activeWorktrees.delete(sessionId);
}

/**
 * Get a diff of all changes in the agent's worktree vs the base commit.
 */
export async function getWorktreeDiff(
  sessionId: string,
): Promise<{ files: { path: string; original: string; modified: string; status: string }[] }> {
  const info = activeWorktrees.get(sessionId);
  if (!info) return { files: [] };

  const { mainRepoPath, worktreePath } = info;

  // Get changed files in the worktree (both staged and unstaged vs HEAD)
  const git = simpleGit({ baseDir: worktreePath, binary: 'git', timeout: { block: 30_000 } });

  // First, stage all changes so we can diff against HEAD
  await git.add('.');
  const diffSummary = await git.diffSummary(['--cached', '--name-status']);

  const files: { path: string; original: string; modified: string; status: string }[] = [];

  for (const file of diffSummary.files) {
    const filePath = file.file;

    // Map status
    let status = 'M';
    if ('insertions' in file && file.insertions > 0 && file.deletions === 0) {
      // Heuristic: could be new file
    }

    // Read original from main repo HEAD
    let original = '';
    try {
      const mainGit = simpleGit({
        baseDir: mainRepoPath,
        binary: 'git',
        timeout: { block: 30_000 },
      });
      original = await mainGit.show([`HEAD:${filePath}`]);
    } catch {
      // New file -- original is empty
      status = 'A';
    }

    // Read modified from worktree
    let modified = '';
    try {
      modified = await readFile(join(worktreePath, filePath), 'utf-8');
    } catch {
      // Deleted file
      status = 'D';
    }

    files.push({ path: filePath, original, modified, status });
  }

  return { files };
}

/**
 * Merge the agent's worktree branch back into the main branch.
 * Uses --no-ff to preserve merge commit for traceability.
 */
export async function mergeWorktreeBack(sessionId: string): Promise<void> {
  const info = activeWorktrees.get(sessionId);
  if (!info) return;

  const { mainRepoPath, branchName, worktreePath } = info;

  // Commit any pending changes in the worktree first
  const wtGit = simpleGit({ baseDir: worktreePath, binary: 'git', timeout: { block: 30_000 } });
  const wtStatus = await wtGit.status();
  if (!wtStatus.isClean()) {
    await wtGit.add('.');
    await wtGit.commit('Agent work');
  }

  // Merge into main repo
  const git = simpleGit({ baseDir: mainRepoPath, binary: 'git', timeout: { block: 30_000 } });
  await git.merge([branchName, '--no-ff', '-m', `Merge agent work from ${branchName}`]);

  // Cleanup worktree
  await removeAgentWorktree(sessionId);
}

/**
 * Get active worktree info for a session.
 */
export function getActiveWorktree(
  sessionId: string,
): { worktreePath: string; branchName: string } | undefined {
  const info = activeWorktrees.get(sessionId);
  if (!info) return undefined;
  return { worktreePath: info.worktreePath, branchName: info.branchName };
}

/**
 * Clean up orphaned worktree directories on app startup.
 * Scans WORKTREE_BASE for directories that are not tracked by any git repo.
 */
export async function cleanupOrphanedWorktrees(): Promise<void> {
  if (!existsSync(WORKTREE_BASE)) return;

  try {
    const projects = readdirSync(WORKTREE_BASE, { withFileTypes: true });
    for (const projectDir of projects) {
      if (!projectDir.isDirectory()) continue;

      const projectWorktreePath = join(WORKTREE_BASE, projectDir.name);
      const sessions = readdirSync(projectWorktreePath, { withFileTypes: true });

      for (const sessionDir of sessions) {
        if (!sessionDir.isDirectory()) continue;

        const orphanPath = join(projectWorktreePath, sessionDir.name);
        console.log('[worktree] Cleaning up orphaned worktree:', orphanPath);

        try {
          await rm(orphanPath, { recursive: true, force: true });
        } catch {
          // Best effort cleanup
        }
      }

      // Remove project dir if now empty
      try {
        const remaining = readdirSync(projectWorktreePath);
        if (remaining.length === 0) {
          await rm(projectWorktreePath, { recursive: true, force: true });
        }
      } catch {
        // Best effort
      }
    }

    // Prune worktree references in any repos that might reference these
    // (we don't know the repos, so this is best-effort -- actual prune
    // happens when a repo is next used via git.service.ts)
  } catch (err) {
    console.error('[worktree] Error during orphan cleanup:', err);
  }
}
