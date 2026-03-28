/**
 * AgentStatusCard -- Displays streaming state and changed file summary between
 * the message list and input area. Hidden when idle with no changes.
 *
 * States:
 * - Streaming, no changes: "Generating..." with animated dots + Stop button
 * - Streaming, has changes: "Generating... | N files +X -Y" + Stop button + expandable file list
 * - Idle, has changes: "N files +X -Y" + Review Changes button + expandable file list
 * - Idle, no changes: returns null
 */
import { useState } from 'react';
import { Square, ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import type { AgentChangedFile } from '@nexus-ide/shared';

export interface AgentStatusCardProps {
  sessionId: string;
  isStreaming: boolean;
  changedFiles: AgentChangedFile[];
  onStop: () => void;
  onReviewChanges: () => void;
  onFileClick: (filePath: string) => void;
}

function changeTypeBadge(changeType: AgentChangedFile['changeType']) {
  switch (changeType) {
    case 'added':
      return (
        <span className="font-mono text-[10px] shrink-0" style={{ color: 'oklch(0.75 0.15 160)' }}>
          [A]
        </span>
      );
    case 'modified':
      return (
        <span className="font-mono text-[10px] shrink-0" style={{ color: 'oklch(0.75 0.15 55)' }}>
          [M]
        </span>
      );
    case 'deleted':
      return (
        <span className="font-mono text-[10px] shrink-0" style={{ color: 'oklch(0.65 0.2 25)' }}>
          [D]
        </span>
      );
  }
}

export function AgentStatusCard({
  isStreaming,
  changedFiles,
  onStop,
  onReviewChanges,
  onFileClick,
}: AgentStatusCardProps) {
  const [expanded, setExpanded] = useState(false);

  const hasChanges = changedFiles.length > 0;

  // Idle with no changes: hidden
  if (!isStreaming && !hasChanges) return null;

  const totalAdded = changedFiles.reduce((sum, f) => sum + f.linesAdded, 0);
  const totalRemoved = changedFiles.reduce((sum, f) => sum + f.linesRemoved, 0);

  return (
    <div className="rounded-lg bg-card border p-3 my-2">
      {/* Status row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm">
          {/* Expand toggle (only when files exist) */}
          {hasChanges && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-muted-foreground hover:text-foreground shrink-0"
            >
              {expanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          {/* Streaming indicator */}
          {isStreaming && (
            <span className="flex items-center gap-1 text-muted-foreground">
              Generating
              <span className="inline-flex gap-0.5">
                <span className="animate-pulse h-1 w-1 rounded-full bg-current" style={{ animationDelay: '0s' }} />
                <span className="animate-pulse h-1 w-1 rounded-full bg-current" style={{ animationDelay: '0.2s' }} />
                <span className="animate-pulse h-1 w-1 rounded-full bg-current" style={{ animationDelay: '0.4s' }} />
              </span>
            </span>
          )}

          {/* Separator when both streaming and changes */}
          {isStreaming && hasChanges && (
            <span className="text-muted-foreground">|</span>
          )}

          {/* File stats summary */}
          {hasChanges && (
            <span className="flex items-center gap-1.5 font-mono text-ide-label">
              <span>{changedFiles.length} file{changedFiles.length !== 1 ? 's' : ''}</span>
              <span style={{ color: 'oklch(0.75 0.15 160)' }}>+{totalAdded}</span>
              <span style={{ color: 'oklch(0.65 0.2 25)' }}>-{totalRemoved}</span>
            </span>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 justify-end">
          {isStreaming && (
            <Button
              variant="outline"
              className="min-h-[44px]"
              onClick={onStop}
            >
              <Square className="h-3.5 w-3.5 mr-1.5" />
              Stop
            </Button>
          )}
          {!isStreaming && hasChanges && (
            <Button
              variant="default"
              className="min-h-[44px]"
              onClick={onReviewChanges}
            >
              Review Changes
            </Button>
          )}
        </div>
      </div>

      {/* Expandable file list */}
      {expanded && hasChanges && (
        <div className="mt-2 border-t pt-2 overflow-hidden transition-all duration-200 ease-out">
          {changedFiles.map((file) => (
            <button
              key={file.path}
              className="flex items-center gap-2 w-full text-left hover:bg-accent rounded px-1"
              style={{ height: 24 }}
              onClick={() => onFileClick(file.path)}
            >
              {changeTypeBadge(file.changeType)}
              <span className="text-ide-label text-xs truncate flex-1 hover:text-primary hover:underline transition-colors">
                {file.displayPath}
              </span>
              <span className="font-mono text-[10px] shrink-0 flex gap-1.5">
                <span style={{ color: 'oklch(0.75 0.15 160)' }}>+{file.linesAdded}</span>
                <span style={{ color: 'oklch(0.65 0.2 25)' }}>-{file.linesRemoved}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
