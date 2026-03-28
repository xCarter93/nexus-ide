/**
 * Worktree setup script executor.
 * Reads .nexus/worktree.json (or .cursor/worktrees.json) from the main repo
 * and executes setup commands in the newly created worktree directory.
 *
 * Config format:
 * {
 *   "setup-worktree": ["npm install", "cp .env.example .env"],
 *   "setup-worktree-unix": [...],    // Optional platform-specific
 *   "setup-worktree-windows": [...]   // Optional platform-specific
 * }
 *
 * Generic "setup-worktree" takes priority over platform-specific keys.
 * Commands run with ROOT_WORKTREE_PATH env var pointing to main repo.
 * 5-minute timeout per command. Individual failures don't abort setup.
 */
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile } from 'fs/promises';
import { join } from 'path';

const execAsync = promisify(exec);

interface WorktreeConfig {
  'setup-worktree'?: string[] | string;
  'setup-worktree-unix'?: string[] | string;
  'setup-worktree-windows'?: string[] | string;
}

interface WorktreeSetupResult {
  success: boolean;
  commandsRun: number;
  errors: string[];
}

export async function executeWorktreeSetup(
  worktreePath: string,
  mainRepoPath: string,
): Promise<WorktreeSetupResult> {
  // Try .nexus/worktree.json first, then .cursor/worktrees.json
  let config: WorktreeConfig | null = null;
  for (const configFile of [
    join(mainRepoPath, '.nexus', 'worktree.json'),
    join(mainRepoPath, '.cursor', 'worktrees.json'),
  ]) {
    try {
      config = JSON.parse(await readFile(configFile, 'utf-8'));
      break;
    } catch {
      // File doesn't exist or invalid JSON -- try next
    }
  }

  if (!config) {
    return { success: true, commandsRun: 0, errors: [] };
  }

  // Resolve commands: generic > platform-specific
  const commands =
    config['setup-worktree'] ??
    (process.platform === 'win32'
      ? config['setup-worktree-windows']
      : config['setup-worktree-unix']) ??
    [];
  const commandList = Array.isArray(commands) ? commands : [commands];
  const errors: string[] = [];
  let commandsRun = 0;

  for (const cmd of commandList) {
    if (!cmd.trim()) continue;
    try {
      await execAsync(cmd, {
        cwd: worktreePath,
        env: { ...process.env, ROOT_WORKTREE_PATH: mainRepoPath },
        timeout: 300_000, // 5 minutes per command
      });
      commandsRun++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[worktree-setup] Command failed: ${cmd} -- ${message}`);
      errors.push(`${cmd}: ${message}`);
      // Continue -- don't abort on individual failure
    }
  }

  return { success: errors.length === 0, commandsRun, errors };
}
