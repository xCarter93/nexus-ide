import simpleGit from 'simple-git';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';

interface CheckpointPayload {
  messageId: string;
  indexTree: string;
  worktreeTree: string;
  createdAt: number;
}

/**
 * Create a rollback checkpoint for the given message.
 * Captures both the git index state and the full working tree state
 * as orphan commits under refs/checkpoints/{messageId}.
 *
 * @param worktreePath - Path to the agent's git worktree (or main repo)
 * @param messageId - The message ID (or sdkMessageUuid) to key the checkpoint to
 */
export async function createRollbackCheckpoint(
  worktreePath: string,
  messageId: string,
): Promise<void> {
  const git = simpleGit(worktreePath);

  // 1. Capture current git index tree
  const indexTree = (await git.raw(['write-tree'])).trim();

  // 2. Create temp index for full worktree state (includes untracked files)
  let tempDir: string | null = null;
  try {
    tempDir = await mkdtemp(join(tmpdir(), 'nexus-checkpoint-'));
    const gitWithTempIndex = simpleGit(worktreePath).env({
      GIT_INDEX_FILE: join(tempDir, 'index'),
    });
    await gitWithTempIndex.raw(['add', '-A']);
    const worktreeTree = (await gitWithTempIndex.raw(['write-tree'])).trim();

    // 3. Store as orphan commit under refs/checkpoints/
    const payload: CheckpointPayload = {
      messageId,
      indexTree,
      worktreeTree,
      createdAt: Date.now(),
    };
    const commitHash = (
      await git.raw([
        '-c',
        'user.name=NexusCheckpoint',
        '-c',
        'user.email=checkpoint@nexus.local',
        'commit-tree',
        worktreeTree,
        '-m',
        JSON.stringify(payload),
      ])
    ).trim();

    await git.raw(['update-ref', `refs/checkpoints/${messageId}`, commitHash]);
  } finally {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

/**
 * Apply a rollback checkpoint, restoring file state to the checkpoint.
 * Uses retry logic (3 attempts, 200ms delay) for robustness.
 *
 * @param worktreePath - Path to the agent's git worktree
 * @param messageId - The message ID to roll back to
 * @returns Success/failure result
 */
export async function applyRollbackCheckpoint(
  worktreePath: string,
  messageId: string,
): Promise<{ success: boolean; error?: string }> {
  const git = simpleGit(worktreePath);
  const ref = `refs/checkpoints/${messageId}`;

  // 1. Read checkpoint payload
  let payload: CheckpointPayload;
  try {
    const commitMessage = (await git.raw(['log', '-1', '--format=%B', ref])).trim();
    payload = JSON.parse(commitMessage);
  } catch {
    return { success: false, error: `Checkpoint ${messageId} not found` };
  }

  // 2. Apply with retry (3 attempts, 200ms delay)
  const MAX_ATTEMPTS = 3;
  const RETRY_DELAY = 200;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      // Restore worktree state
      await git.raw(['read-tree', payload.worktreeTree]);
      await git.raw(['checkout-index', '-a', '-f']);
      await git.raw(['clean', '-fd']);

      // Restore index state
      await git.raw(['read-tree', payload.indexTree]);

      return { success: true };
    } catch (error) {
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY));
        continue;
      }
      return {
        success: false,
        error: `Rollback failed after ${MAX_ATTEMPTS} attempts: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  return { success: false, error: 'Unexpected: exhausted retry loop' };
}

/**
 * Delete a rollback checkpoint ref.
 */
export async function deleteRollbackCheckpoint(
  worktreePath: string,
  messageId: string,
): Promise<void> {
  const git = simpleGit(worktreePath);
  try {
    await git.raw(['update-ref', '-d', `refs/checkpoints/${messageId}`]);
  } catch {
    // Ref may not exist -- ignore
  }
}

/**
 * List all checkpoint message IDs for a worktree.
 */
export async function listCheckpoints(worktreePath: string): Promise<string[]> {
  const git = simpleGit(worktreePath);
  try {
    const refs = (
      await git.raw(['for-each-ref', '--format=%(refname:short)', 'refs/checkpoints/'])
    ).trim();
    if (!refs) return [];
    return refs.split('\n').map((ref) => ref.replace('checkpoints/', ''));
  } catch {
    return [];
  }
}
