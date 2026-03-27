import type { AgentMessage, AgentChangedFile } from '@nexus-ide/shared';

/**
 * Extract changed files from agent messages by scanning tool call results.
 * Looks for write_file, edit_file, create_file, delete_file tool calls.
 *
 * Done in-memory during streaming (instant feedback), can be validated
 * against git status when idle.
 */
export function extractChangedFiles(messages: AgentMessage[]): AgentChangedFile[] {
  const fileMap = new Map<string, AgentChangedFile>();

  for (const msg of messages) {
    if (msg.role !== 'tool_result' && msg.role !== 'assistant') continue;
    if (!msg.toolName || !msg.toolArgs) continue;

    const toolName = msg.toolName;
    let args: Record<string, unknown>;
    try {
      args = JSON.parse(msg.toolArgs);
    } catch {
      continue;
    }

    const filePath = (args.file_path ?? args.filePath ?? args.path ?? '') as string;
    if (!filePath) continue;

    const displayPath = getDisplayPath(filePath);

    if (toolName === 'write_file' || toolName === 'create_file') {
      const content = (args.content ?? '') as string;
      const lines = content.split('\n').length;
      const existing = fileMap.get(filePath);
      if (existing) {
        existing.linesAdded += lines;
        existing.changeType = 'modified';
      } else {
        fileMap.set(filePath, {
          path: filePath,
          displayPath,
          changeType: 'added',
          linesAdded: lines,
          linesRemoved: 0,
        });
      }
    } else if (toolName === 'edit_file') {
      const existing = fileMap.get(filePath);
      // Estimate changes from edit args
      const oldContent = (args.old_str ?? args.oldText ?? '') as string;
      const newContent = (args.new_str ?? args.newText ?? '') as string;
      const removed = oldContent ? oldContent.split('\n').length : 0;
      const added = newContent ? newContent.split('\n').length : 0;

      if (existing) {
        existing.linesAdded += added;
        existing.linesRemoved += removed;
        existing.changeType = 'modified';
      } else {
        fileMap.set(filePath, {
          path: filePath,
          displayPath,
          changeType: 'modified',
          linesAdded: added,
          linesRemoved: removed,
        });
      }
    } else if (toolName === 'delete_file') {
      fileMap.set(filePath, {
        path: filePath,
        displayPath,
        changeType: 'deleted',
        linesAdded: 0,
        linesRemoved: 0,
      });
    }
  }

  return Array.from(fileMap.values());
}

/**
 * Strip worktree prefix from file paths for display.
 * Handles:
 * - Worktree paths: strip worktree prefix
 * - Absolute paths with known project root: strip root prefix
 * - Relative paths: return as-is
 */
export function getDisplayPath(
  filePath: string,
  worktreePath?: string,
  projectRoot?: string,
): string {
  let result = filePath;

  // Strip worktree prefix
  if (worktreePath && result.startsWith(worktreePath)) {
    result = result.slice(worktreePath.length);
    if (result.startsWith('/')) result = result.slice(1);
  }

  // Strip project root prefix
  if (projectRoot && result.startsWith(projectRoot)) {
    result = result.slice(projectRoot.length);
    if (result.startsWith('/')) result = result.slice(1);
  }

  return result || filePath;
}
