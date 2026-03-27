import { describe, it, expect } from 'vitest';

describe('extractGitActivity', () => {
  it.todo('extracts commit hash from [branch abc1234] format');
  it.todo('extracts commit hash from raw hash at line start');
  it.todo('extracts GitHub PR URL from tool call output');
  it.todo('extracts PR number from "Created pull request #N" format');
  it.todo('deduplicates commits by hash');
  it.todo('deduplicates PRs by URL');
  it.todo('returns empty array for messages with no git activity');
  it.todo('handles HEREDOC-style git commits');
});
