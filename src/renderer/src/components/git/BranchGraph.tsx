import { type FC, useMemo, useCallback } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@renderer/components/ui/collapsible';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import { Button } from '@renderer/components/ui/button';
import { ChevronRight } from 'lucide-react';
import { useAppStore } from '@renderer/stores';
import type { CommitInfo } from '@nexus-ide/shared';

// Rotating branch graph colors from chart palette
const GRAPH_COLORS = [
  'var(--chart-2)', // Blue
  'var(--chart-3)', // Purple
  'var(--chart-1)', // Teal
  'var(--chart-4)', // Deep blue
  'var(--chart-5)', // Indigo
];

const ROW_HEIGHT = 28;
const GRAPH_WIDTH = 48;
const NODE_RADIUS = 4;
const LINE_WIDTH = 2;

interface BranchGraphProps {
  projectPath: string;
}

/** Format a date string as a relative timestamp */
function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffDay > 30) return `${Math.floor(diffDay / 30)}mo ago`;
  if (diffDay > 0) return `${diffDay}d ago`;
  if (diffHr > 0) return `${diffHr}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return 'just now';
}

/**
 * Simple single-column graph rendering.
 * For linear history: straight vertical line with commit nodes.
 * For merges: basic merge indicator (multiple parent hashes).
 */
function renderGraphSvg(commits: CommitInfo[]): React.ReactNode {
  const height = commits.length * ROW_HEIGHT;
  const cx = GRAPH_WIDTH / 2;

  return (
    <svg width={GRAPH_WIDTH} height={height} className="shrink-0">
      {commits.map((commit, i) => {
        const cy = i * ROW_HEIGHT + ROW_HEIGHT / 2;
        const isMerge = commit.parentHashes.length > 1;
        const colorIndex = 0; // Main line always uses first color
        const color = GRAPH_COLORS[colorIndex];

        return (
          <g key={commit.hash}>
            {/* Vertical line to next commit */}
            {i < commits.length - 1 && (
              <line
                x1={cx}
                y1={cy + NODE_RADIUS}
                x2={cx}
                y2={(i + 1) * ROW_HEIGHT + ROW_HEIGHT / 2 - NODE_RADIUS}
                stroke={color}
                strokeWidth={LINE_WIDTH}
              />
            )}

            {/* Merge indicator: small secondary line from right */}
            {isMerge && (
              <line
                x1={cx + 14}
                y1={cy - 8}
                x2={cx + NODE_RADIUS}
                y2={cy}
                stroke={GRAPH_COLORS[1]}
                strokeWidth={LINE_WIDTH}
              />
            )}

            {/* Commit node */}
            <circle
              cx={cx}
              cy={cy}
              r={isMerge ? NODE_RADIUS + 1 : NODE_RADIUS}
              fill={color}
              stroke="var(--background)"
              strokeWidth={1.5}
            />
          </g>
        );
      })}
    </svg>
  );
}

const EMPTY_COMMITS: CommitInfo[] = [];

export const BranchGraph: FC<BranchGraphProps> = ({ projectPath }) => {
  const commits = useAppStore((s) => s.gitLog[projectPath] ?? EMPTY_COMMITS);
  const refreshGitLog = useAppStore((s) => s.refreshGitLog);

  const displayedCommits = useMemo(() => commits.slice(0, 50), [commits]);
  const hasMore = commits.length > 50;

  const handleLoadMore = useCallback(async () => {
    await refreshGitLog(projectPath, commits.length + 50);
  }, [projectPath, commits.length, refreshGitLog]);

  if (displayedCommits.length === 0) return null;

  return (
    <Collapsible className="border-t border-border">
      <CollapsibleTrigger className="w-full flex items-center gap-1 px-3 h-7 text-ide-label uppercase text-muted-foreground tracking-wider hover:text-foreground group">
        <ChevronRight className="h-3 w-3 transition-transform group-data-[state=open]:rotate-90" />
        History
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ScrollArea className="max-h-[400px]">
          <div className="flex">
            {/* Graph column */}
            {renderGraphSvg(displayedCommits)}

            {/* Commit info column */}
            <div className="flex-1 min-w-0">
              {displayedCommits.map((commit) => (
                <div
                  key={commit.hash}
                  className="flex items-center gap-2 pr-3"
                  style={{ height: ROW_HEIGHT }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-ide-body truncate">{commit.message}</div>
                  </div>
                  <span className="text-ide-label text-muted-foreground shrink-0">
                    {commit.author.split('<')[0].trim()}
                  </span>
                  <span className="text-ide-label text-muted-foreground shrink-0">
                    {formatRelativeTime(commit.date)}
                  </span>
                </div>
              ))}
            </div>
          </div>
          {hasMore && (
            <div className="px-3 py-2">
              <Button variant="ghost" size="sm" className="w-full" onClick={handleLoadMore}>
                Load more
              </Button>
            </div>
          )}
        </ScrollArea>
      </CollapsibleContent>
    </Collapsible>
  );
};
