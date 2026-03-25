import { readFile } from 'fs/promises';
import { join, resolve, normalize } from 'path';
import { FilesystemService } from '../filesystem.service';
import { PtyService } from '../pty.service';
import type { WebContents } from 'electron';

export interface ToolContext {
  projectRoots: Map<string, string>; // nodeId -> rootPath
  terminalSessionIds: string[];      // connected terminal session IDs
  commandAllowlist: string[];        // patterns for auto-approval
}

export interface ToolExecutionResult {
  result: string;
  requiresApproval?:
    | { type: 'command'; command: string }
    | { type: 'write_file'; filePath: string; original: string; modified: string };
}

// Service singletons -- injected once at module init
let _filesystemService: FilesystemService | null = null;
let _ptyService: PtyService | null = null;

export function initToolExecutorServices(fs: FilesystemService, pty: PtyService): void {
  _filesystemService = fs;
  _ptyService = pty;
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
  switch (toolName) {
    case 'list_files': {
      const relativePath = (args.path as string) ?? '.';
      const absPath = resolveProjectPath(relativePath, context);

      if (!_filesystemService) {
        throw new Error('FilesystemService not initialized');
      }

      const entries = await _filesystemService.readdir(absPath);
      const listing = entries
        .map((e) => `${e.isDirectory ? '[dir]' : '[file]'} ${e.name}`)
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

      const absPath = resolveProjectPath(relativePath, context);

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
          filePath: absPath,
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

      // Check allowlist
      if (isCommandAllowed(command, context.commandAllowlist)) {
        // Auto-approved: execute immediately
        if (_ptyService) {
          const sessionId = context.terminalSessionIds[0];
          _ptyService.write(sessionId, command + '\n');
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
