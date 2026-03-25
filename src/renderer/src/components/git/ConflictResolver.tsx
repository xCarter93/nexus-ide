/**
 * ConflictResolver -- per-hunk merge conflict resolution UI.
 *
 * Parses git conflict markers (<<<<<<< / ======= / >>>>>>>) from file content,
 * presents each conflict hunk with Accept Mine / Accept Both / Accept Theirs buttons,
 * and writes the resolved file back to disk when all hunks are resolved.
 *
 * Layout:
 * - 40px header: file icon + path + close button
 * - Status bar: "N of M conflicts resolved"
 * - Scrollable list of conflict hunks with resolution buttons
 * - "Apply Resolution" button at bottom (enabled when all resolved)
 */
import { useState, useCallback, useMemo } from 'react';
import { Button } from '@renderer/components/ui/button';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import { AlertTriangle, CheckCircle, X } from 'lucide-react';
import { FileIcon } from '@renderer/components/project/FileIcon';

// --- Conflict parser ---

interface ConflictHunk {
  id: string;
  startLine: number;
  mine: string;     // content between <<<<<<< and =======
  theirs: string;   // content between ======= and >>>>>>>
}

interface ParsedContent {
  hunks: ConflictHunk[];
  segments: ContentSegment[];
}

type ContentSegment =
  | { type: 'text'; content: string }
  | { type: 'conflict'; hunkId: string };

function parseConflicts(content: string): ParsedContent {
  const lines = content.split('\n');
  const hunks: ConflictHunk[] = [];
  const segments: ContentSegment[] = [];
  let hunkCount = 0;

  let i = 0;
  let currentText: string[] = [];

  while (i < lines.length) {
    if (lines[i].startsWith('<<<<<<<')) {
      // Flush any accumulated text
      if (currentText.length > 0) {
        segments.push({ type: 'text', content: currentText.join('\n') });
        currentText = [];
      }

      const startLine = i + 1; // 1-indexed
      const mineLines: string[] = [];
      const theirsLines: string[] = [];
      let inMine = true;

      i++; // skip <<<<<<< line

      while (i < lines.length) {
        if (lines[i].startsWith('=======')) {
          inMine = false;
          i++;
          continue;
        }
        if (lines[i].startsWith('>>>>>>>')) {
          break;
        }
        if (inMine) {
          mineLines.push(lines[i]);
        } else {
          theirsLines.push(lines[i]);
        }
        i++;
      }

      hunkCount++;
      const hunkId = `conflict-${hunkCount}`;

      hunks.push({
        id: hunkId,
        startLine,
        mine: mineLines.join('\n'),
        theirs: theirsLines.join('\n'),
      });

      segments.push({ type: 'conflict', hunkId });

      i++; // skip >>>>>>> line
    } else {
      currentText.push(lines[i]);
      i++;
    }
  }

  // Flush remaining text
  if (currentText.length > 0) {
    segments.push({ type: 'text', content: currentText.join('\n') });
  }

  return { hunks, segments };
}

function buildResolvedContent(
  parsed: ParsedContent,
  resolutions: Record<string, 'mine' | 'theirs' | 'both'>,
  hunks: ConflictHunk[],
): string {
  const parts: string[] = [];

  for (const segment of parsed.segments) {
    if (segment.type === 'text') {
      parts.push(segment.content);
    } else {
      const hunk = hunks.find((h) => h.id === segment.hunkId);
      const resolution = resolutions[segment.hunkId];
      if (!hunk || !resolution) continue;

      switch (resolution) {
        case 'mine':
          parts.push(hunk.mine);
          break;
        case 'theirs':
          parts.push(hunk.theirs);
          break;
        case 'both':
          parts.push(hunk.mine);
          parts.push(hunk.theirs);
          break;
      }
    }
  }

  return parts.join('\n');
}

// --- Component ---

interface ConflictResolverProps {
  filePath: string;
  projectPath: string;
  content: string;
  onResolved: () => void;
  onClose: () => void;
}

export function ConflictResolver({
  filePath,
  projectPath,
  content,
  onResolved,
  onClose,
}: ConflictResolverProps) {
  const parsed = useMemo(() => parseConflicts(content), [content]);
  const [resolutions, setResolutions] = useState<Record<string, 'mine' | 'theirs' | 'both'>>({});
  const [applying, setApplying] = useState(false);

  const fileName = filePath.split('/').pop() ?? filePath;
  const resolvedCount = Object.keys(resolutions).length;
  const totalCount = parsed.hunks.length;
  const allResolved = resolvedCount === totalCount && totalCount > 0;

  const resolveHunk = useCallback((hunkId: string, resolution: 'mine' | 'theirs' | 'both') => {
    setResolutions((prev) => ({ ...prev, [hunkId]: resolution }));
  }, []);

  const handleApply = useCallback(async () => {
    if (!allResolved) return;
    setApplying(true);
    try {
      const resolvedContent = buildResolvedContent(parsed, resolutions, parsed.hunks);
      await window.nexus.invoke('fs:write-file', filePath, resolvedContent);
      // Stage the resolved file
      await window.nexus.invoke('git:stage', projectPath, [filePath]);
      onResolved();
    } catch (err) {
      console.error('Failed to apply conflict resolution:', err);
    } finally {
      setApplying(false);
    }
  }, [allResolved, parsed, resolutions, filePath, projectPath, onResolved]);

  return (
    <div className="flex flex-col h-full">
      {/* Header: 40px */}
      <div className="flex items-center justify-between px-3 h-[40px] min-h-[40px] border-b border-border/50 bg-card/50">
        <div className="flex items-center gap-2 min-w-0">
          <FileIcon name={fileName} isDirectory={false} />
          <span className="text-[13px] text-foreground truncate" title={filePath}>
            {filePath}
          </span>
          <span className="text-[11px] text-muted-foreground ml-1">(conflicts)</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
            title="Close conflict resolver"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Status bar */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/30 bg-card/30">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-yellow-500" />
          <span className="text-ide-body text-muted-foreground">
            {resolvedCount} of {totalCount} conflicts resolved
          </span>
        </div>
      </div>

      {/* Conflict hunks */}
      <ScrollArea className="flex-1 min-h-0">
        <div className="p-3 space-y-4">
          {parsed.hunks.map((hunk) => {
            const resolution = resolutions[hunk.id];
            const isResolved = resolution !== undefined;

            return (
              <div
                key={hunk.id}
                className="border border-border/50 rounded-md overflow-hidden"
              >
                {/* Hunk header */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-card/50 border-b border-border/30">
                  {isResolved ? (
                    <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />
                  )}
                  <span className="text-ide-body text-muted-foreground">
                    Conflict at line {hunk.startLine}
                  </span>
                  {isResolved && (
                    <span className="text-[11px] text-green-500 ml-auto">
                      {resolution === 'mine' ? 'Accepted Mine' : resolution === 'theirs' ? 'Accepted Theirs' : 'Accepted Both'}
                    </span>
                  )}
                </div>

                {/* Conflict content */}
                <div className="grid grid-cols-2 divide-x divide-border/30">
                  {/* Mine (current) */}
                  <div className="p-0">
                    <div className="px-2 py-1 text-[11px] text-muted-foreground bg-card/30 border-b border-border/20">
                      Current (Mine)
                    </div>
                    <pre className="px-2 py-1.5 text-[13px] font-mono text-foreground whitespace-pre-wrap break-all overflow-x-auto max-h-[200px] overflow-y-auto bg-green-950/10">
                      {hunk.mine || '(empty)'}
                    </pre>
                  </div>

                  {/* Theirs (incoming) */}
                  <div className="p-0">
                    <div className="px-2 py-1 text-[11px] text-muted-foreground bg-card/30 border-b border-border/20">
                      Incoming (Theirs)
                    </div>
                    <pre className="px-2 py-1.5 text-[13px] font-mono text-foreground whitespace-pre-wrap break-all overflow-x-auto max-h-[200px] overflow-y-auto bg-blue-950/10">
                      {hunk.theirs || '(empty)'}
                    </pre>
                  </div>
                </div>

                {/* Resolution buttons */}
                {!isResolved && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-card/30 border-t border-border/30">
                    <Button
                      variant="default"
                      className="h-7 text-[12px] px-3"
                      onClick={() => resolveHunk(hunk.id, 'mine')}
                    >
                      Accept Mine
                    </Button>
                    <Button
                      variant="outline"
                      className="h-7 text-[12px] px-3"
                      onClick={() => resolveHunk(hunk.id, 'both')}
                    >
                      Accept Both
                    </Button>
                    <Button
                      variant="secondary"
                      className="h-7 text-[12px] px-3"
                      onClick={() => resolveHunk(hunk.id, 'theirs')}
                    >
                      Accept Theirs
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>

      {/* Apply button */}
      <div className="px-3 py-2 border-t border-border/50 bg-card/50">
        <Button
          variant="default"
          className="w-full"
          disabled={!allResolved || applying}
          onClick={handleApply}
        >
          {applying ? 'Applying...' : 'Apply Resolution'}
        </Button>
      </div>
    </div>
  );
}
