import { rgPath } from '@vscode/ripgrep';
import { spawn, ChildProcess } from 'child_process';
import { readFile, writeFile } from 'fs/promises';
import type { SearchOptions, SearchMatch, Replacement } from '@nexus-ide/shared';

let activeSearch: ChildProcess | null = null;

/**
 * Search across project directories using ripgrep.
 * Results are returned as flat SearchMatch[]; grouping is done on the renderer side.
 */
export async function searchProject(
  projectPaths: string[],
  query: string,
  options: SearchOptions,
): Promise<SearchMatch[]> {
  // Cancel any in-flight search
  cancelSearch();

  if (!query) return [];

  const args: string[] = ['--json', '--line-number', '--column'];

  if (!options.caseSensitive) args.push('--ignore-case');
  if (!options.regex) args.push('--fixed-strings');
  if (options.wholeWord) args.push('--word-regexp');
  if (options.includeGlob) {
    args.push('--glob', options.includeGlob);
  }
  if (options.excludeGlob) {
    args.push('--glob', `!${options.excludeGlob}`);
  }

  // Separator, then query, then search paths
  args.push('--', query, ...projectPaths);

  return new Promise<SearchMatch[]>((resolve, reject) => {
    const child = spawn(rgPath, args);
    activeSearch = child;

    const results: SearchMatch[] = [];
    let buffer = '';

    child.stdout.on('data', (chunk: Buffer) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      // Keep the last (possibly incomplete) line in the buffer
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.type === 'match') {
            const submatch = parsed.data.submatches?.[0];
            results.push({
              file: parsed.data.path.text,
              line: parsed.data.line_number,
              column: submatch?.start ?? 0,
              matchLength: (submatch?.end ?? 0) - (submatch?.start ?? 0),
              lineText: parsed.data.lines.text.trimEnd(),
            });
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    });

    child.on('close', (code) => {
      activeSearch = null;

      // Process any remaining buffer content
      if (buffer.trim()) {
        try {
          const parsed = JSON.parse(buffer);
          if (parsed.type === 'match') {
            const submatch = parsed.data.submatches?.[0];
            results.push({
              file: parsed.data.path.text,
              line: parsed.data.line_number,
              column: submatch?.start ?? 0,
              matchLength: (submatch?.end ?? 0) - (submatch?.start ?? 0),
              lineText: parsed.data.lines.text.trimEnd(),
            });
          }
        } catch {
          // Ignore
        }
      }

      // Exit code 0 = matches found, 1 = no matches (not an error), 2+ = error
      if (code === 0 || code === 1) {
        resolve(results);
      } else {
        reject(new Error(`Ripgrep exited with code ${code}`));
      }
    });

    child.on('error', (err) => {
      activeSearch = null;
      reject(err);
    });
  });
}

/**
 * Apply replacements to files.
 * Replacements are applied bottom-to-top within each file to preserve line/column positions.
 */
export async function replaceInFiles(
  replacements: Replacement[],
): Promise<{ filesModified: number; replacementsApplied: number }> {
  // Group replacements by file
  const byFile = new Map<string, Replacement[]>();
  for (const r of replacements) {
    const list = byFile.get(r.file) ?? [];
    list.push(r);
    byFile.set(r.file, list);
  }

  let filesModified = 0;
  let replacementsApplied = 0;

  for (const [filePath, fileReplacements] of byFile) {
    const content = await readFile(filePath, 'utf-8');
    const lines = content.split('\n');

    // Sort bottom-to-top, then right-to-left (to preserve positions)
    const sorted = [...fileReplacements].sort((a, b) => {
      if (a.line !== b.line) return b.line - a.line;
      return b.column - a.column;
    });

    for (const r of sorted) {
      // Lines are 1-based, columns are 0-based
      const lineIdx = r.line - 1;
      if (lineIdx < 0 || lineIdx >= lines.length) continue;

      const line = lines[lineIdx];
      lines[lineIdx] =
        line.substring(0, r.column) +
        r.replacement +
        line.substring(r.column + r.matchLength);

      replacementsApplied++;
    }

    await writeFile(filePath, lines.join('\n'), 'utf-8');
    filesModified++;
  }

  return { filesModified, replacementsApplied };
}

/**
 * Cancel any in-flight ripgrep search.
 */
export function cancelSearch(): void {
  if (activeSearch) {
    activeSearch.kill();
    activeSearch = null;
  }
}
