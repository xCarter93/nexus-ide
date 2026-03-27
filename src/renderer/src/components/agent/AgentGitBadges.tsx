/**
 * AgentGitBadges -- renders clickable commit and PR badges
 * extracted from agent tool call outputs.
 *
 * Uses GitCommit and GitPullRequest icons from lucide-react.
 */
import type { AgentMessage } from '@nexus-ide/shared';
import { GitCommit, GitPullRequest } from 'lucide-react';

export interface GitActivity {
  type: 'commit' | 'pr';
  hash?: string;
  message?: string;
  prNumber?: number;
  prTitle?: string;
  prUrl?: string;
}

/**
 * Scan tool_result messages from execute_command calls and extract
 * git commit hashes and PR URLs.
 */
export function extractGitActivity(messages: AgentMessage[]): GitActivity[] {
  const activities: GitActivity[] = [];
  const seenHashes = new Set<string>();
  const seenPrUrls = new Set<string>();

  const commitBranchRe = /\[[\w-]+\s+([a-f0-9]{7,40})]\s+(.+)/;
  const commitRawRe = /^([a-f0-9]{7,40})\s/m;
  const prUrlRe = /https:\/\/github\.com\/[\w-]+\/[\w-]+\/pull\/(\d+)/;
  const prCreatedRe = /Created pull request #(\d+)(?:\s*:?\s*(.+))?/i;

  for (const msg of messages) {
    if (msg.role !== 'tool_result' || msg.toolName !== 'execute_command') continue;
    const content = msg.content;

    // Commit from branch push output
    const branchMatch = content.match(commitBranchRe);
    if (branchMatch && !seenHashes.has(branchMatch[1])) {
      seenHashes.add(branchMatch[1]);
      activities.push({
        type: 'commit',
        hash: branchMatch[1],
        message: branchMatch[2].trim(),
      });
    }

    // Raw commit hash at line start
    const rawMatch = content.match(commitRawRe);
    if (rawMatch && !seenHashes.has(rawMatch[1])) {
      seenHashes.add(rawMatch[1]);
      activities.push({
        type: 'commit',
        hash: rawMatch[1],
        message: '',
      });
    }

    // GitHub PR URL
    const urlMatch = content.match(prUrlRe);
    if (urlMatch) {
      const url = urlMatch[0];
      if (!seenPrUrls.has(url)) {
        seenPrUrls.add(url);
        activities.push({
          type: 'pr',
          prNumber: parseInt(urlMatch[1], 10),
          prUrl: url,
        });
      }
    }

    // "Created pull request #N" pattern
    const createdMatch = content.match(prCreatedRe);
    if (createdMatch) {
      const num = parseInt(createdMatch[1], 10);
      // Avoid duplicate if we already captured the URL version
      const alreadyExists = activities.some(
        (a) => a.type === 'pr' && a.prNumber === num,
      );
      if (!alreadyExists) {
        activities.push({
          type: 'pr',
          prNumber: num,
          prTitle: createdMatch[2]?.trim() || undefined,
        });
      }
    }
  }

  return activities;
}

interface AgentGitBadgesProps {
  activities: GitActivity[];
  onCommitClick?: (hash: string) => void;
  onPrClick?: (url: string) => void;
}

export function AgentGitBadges({
  activities,
  onCommitClick,
  onPrClick,
}: AgentGitBadgesProps) {
  if (activities.length === 0) return null;

  return (
    <div className="flex gap-2 flex-wrap mt-1">
      {activities.map((activity, i) => {
        if (activity.type === 'commit' && activity.hash) {
          return (
            <button
              key={`commit-${activity.hash}`}
              type="button"
              className="rounded-md bg-muted px-2 py-0.5 cursor-pointer hover:bg-accent inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              onClick={() => onCommitClick?.(activity.hash!)}
            >
              <GitCommit className="size-3 text-muted-foreground shrink-0" />
              <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                {activity.hash.slice(0, 7)}
                {activity.message ? ` ${activity.message}` : ''}
              </span>
            </button>
          );
        }

        if (activity.type === 'pr') {
          const handleClick = () => {
            if (activity.prUrl) {
              onPrClick?.(activity.prUrl);
            }
          };

          return (
            <button
              key={`pr-${activity.prNumber ?? i}`}
              type="button"
              className="rounded-md bg-muted px-2 py-0.5 cursor-pointer hover:bg-accent inline-flex items-center gap-1 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
              onClick={handleClick}
            >
              <GitPullRequest className="size-3 text-muted-foreground shrink-0" />
              <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                PR #{activity.prNumber}
                {activity.prTitle ? `: ${activity.prTitle}` : ''}
              </span>
            </button>
          );
        }

        return null;
      })}
    </div>
  );
}
