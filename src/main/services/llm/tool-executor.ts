import { readFile, readdir } from 'fs/promises';
import { resolve, normalize } from 'path';
import { BrowserWindow, type WebContents } from 'electron';
import { isMcpTool, executeMcpTool } from '../mcp/mcp-tool-bridge';
import { createAgentWorktree, getActiveWorktree } from '../git-worktree.service';

export interface ToolContext {
  projectRoots: Map<string, string>; // nodeId -> rootPath
  terminalSessionIds: string[];      // connected terminal session IDs
  commandAllowlist: string[];        // patterns for auto-approval
  sessionId?: string;                // agent session ID
  worktreePath?: string;             // if set, remap write paths to worktree
}

export interface ToolExecutionResult {
  result: string;
  requiresApproval?:
    | { type: 'command'; command: string }
    | { type: 'write_file'; filePath: string; original: string; modified: string };
}

/**
 * Resolve a relative path against the first available project root.
 * Returns the absolute path. Throws if path escapes the root.
 */
function resolveProjectPath(relativePath: string, context: ToolContext): string {
  const roots = Array.from(context.projectRoots.values());
  if (roots.length === 0) {
    throw new Error('No project roots available. Connect an agent to a project node first.');
  }

  const root = roots[0];
  const resolved = resolve(root, normalize(relativePath));

  // Security: prevent path traversal outside project root
  if (!resolved.startsWith(root)) {
    throw new Error(`Path "${relativePath}" escapes the project root.`);
  }

  return resolved;
}

/**
 * Lazily ensure a worktree exists for the agent session.
 * Called on first write operation -- reads don't need a worktree.
 */
async function ensureWorktree(context: ToolContext): Promise<string | undefined> {
  if (!context.sessionId) return undefined;

  const existing = getActiveWorktree(context.sessionId);
  if (existing) {
    context.worktreePath = existing.worktreePath;
    return existing.worktreePath;
  }

  // Lazy creation: only when first write happens
  const roots = Array.from(context.projectRoots.values());
  if (roots.length === 0) return undefined;

  const wt = await createAgentWorktree(roots[0], context.sessionId);
  context.worktreePath = wt;

  // Notify renderer that a worktree was created so it can show review UI
  const wtInfo = getActiveWorktree(context.sessionId);
  if (wtInfo) {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('agent:worktree-created', {
        sessionId: context.sessionId,
        branchName: wtInfo.branchName,
        worktreePath: wtInfo.worktreePath,
      });
    }
  }

  return wt;
}

/**
 * Remap a path from main project root to worktree root.
 */
function remapToWorktree(absPath: string, context: ToolContext): string {
  if (!context.worktreePath) return absPath;

  const roots = Array.from(context.projectRoots.values());
  if (roots.length === 0) return absPath;

  const root = roots[0];
  if (absPath.startsWith(root)) {
    return context.worktreePath + absPath.slice(root.length);
  }
  return absPath;
}

/**
 * Check if a command matches any pattern in the allowlist.
 * Supports simple prefix matching: a pattern matches if the command starts with it.
 */
function isCommandAllowed(command: string, allowlist: string[]): boolean {
  const trimmed = command.trim();
  return allowlist.some((pattern) => {
    // Exact match
    if (trimmed === pattern) return true;
    // Prefix match (e.g. "npm " matches "npm install")
    if (pattern.endsWith(' ') && trimmed.startsWith(pattern)) return true;
    // startsWith match for patterns without trailing space
    if (trimmed.startsWith(pattern + ' ') || trimmed === pattern) return true;
    return false;
  });
}

const MAX_FILE_SIZE = 100 * 1024; // 100KB

export async function executeToolCall(
  toolName: string,
  args: Record<string, unknown>,
  context: ToolContext,
  _webContents: WebContents,
): Promise<ToolExecutionResult> {
  // Route MCP tool calls before checking built-in tools
  if (isMcpTool(toolName)) {
    return executeMcpTool(toolName, args);
  }

  switch (toolName) {
    case 'list_files': {
      const relativePath = (args.path as string) ?? '.';
      const absPath = resolveProjectPath(relativePath, context);

      const entries = await readdir(absPath, { withFileTypes: true });
      const sorted = entries.sort((a, b) => {
        if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      const listing = sorted
        .map((e) => `${e.isDirectory() ? '[dir]' : '[file]'} ${e.name}`)
        .join('\n');
      return { result: listing || '(empty directory)' };
    }

    case 'read_file': {
      const relativePath = args.path as string;
      if (!relativePath) {
        return { result: 'Error: path argument is required.' };
      }

      const absPath = resolveProjectPath(relativePath, context);
      const content = await readFile(absPath, 'utf-8');

      if (content.length > MAX_FILE_SIZE) {
        const truncated = content.slice(0, MAX_FILE_SIZE);
        return {
          result: `${truncated}\n\n--- File truncated at 100KB (${content.length} bytes total) ---`,
        };
      }

      return { result: content };
    }

    case 'write_file': {
      const relativePath = args.path as string;
      const newContent = args.content as string;
      if (!relativePath || newContent === undefined) {
        return { result: 'Error: path and content arguments are required.' };
      }

      // Ensure worktree exists for agent writes
      await ensureWorktree(context);

      const absPath = resolveProjectPath(relativePath, context);
      // Remap write path to worktree if agent session
      const writePath = remapToWorktree(absPath, context);

      // Read current file content (if exists) for diff review
      let original = '';
      try {
        original = await readFile(absPath, 'utf-8');
      } catch {
        // File doesn't exist yet -- that's fine
      }

      return {
        result: 'pending_review',
        requiresApproval: {
          type: 'write_file',
          filePath: writePath,
          original,
          modified: newContent,
        },
      };
    }

    case 'read_terminal': {
      // Placeholder: full terminal buffer access is complex. Return helpful message.
      return {
        result:
          'Terminal output reading is available via connected terminal nodes. Buffer access will be implemented in a future update.',
      };
    }

    case 'execute_command': {
      const command = args.command as string;
      if (!command) {
        return { result: 'Error: command argument is required.' };
      }

      if (context.terminalSessionIds.length === 0) {
        return {
          result:
            'Error: No terminal sessions connected. Connect the agent to a terminal node first.',
        };
      }

      // Ensure worktree exists for agent command execution
      await ensureWorktree(context);

      // Check allowlist
      if (isCommandAllowed(command, context.commandAllowlist)) {
        // Auto-approved: execute via pty service
        // If worktree is active, prefix with cd to worktree path
        const { getPtyService } = await import('../../ipc/pty.handlers');
        const ptyService = getPtyService();
        const termSessionId = context.terminalSessionIds[0];
        if (ptyService) {
          if (context.worktreePath) {
            ptyService.write(termSessionId, `cd ${context.worktreePath} && ${command}\n`);
          } else {
            ptyService.write(termSessionId, command + '\n');
          }
        }
        return { result: `Command executed: ${command}` };
      }

      // Requires manual approval
      return {
        result: 'pending_approval',
        requiresApproval: { type: 'command', command },
      };
    }

    default:
      return { result: `Unknown tool: ${toolName}` };
  }
}
