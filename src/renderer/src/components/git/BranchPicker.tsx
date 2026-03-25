import { type FC, useState, useCallback } from 'react';
import { ChevronDown, GitBranch } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@renderer/components/ui/popover';
import { Button } from '@renderer/components/ui/button';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import { useAppStore } from '@renderer/stores';

interface BranchPickerProps {
  projectPath: string;
}

/** Format a date string as a relative timestamp (e.g. "2 days ago") */
function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return '';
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

export const BranchPicker: FC<BranchPickerProps> = ({ projectPath }) => {
  const [open, setOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [creating, setCreating] = useState(false);

  const branchInfo = useAppStore((s) => s.gitBranches[projectPath]);
  const gitStatus = useAppStore((s) => s.gitStatus[projectPath]);
  const refreshGitStatus = useAppStore((s) => s.refreshGitStatus);
  const refreshGitBranches = useAppStore((s) => s.refreshGitBranches);
  const refreshGitLog = useAppStore((s) => s.refreshGitLog);

  const currentBranch = gitStatus?.branch ?? branchInfo?.current ?? 'main';
  const localBranches = (branchInfo?.branches ?? []).filter((b) => !b.isRemote);

  const handleCheckout = useCallback(
    async (branch: string) => {
      try {
        await window.nexus.invoke('git:checkout', projectPath, branch);
        await refreshGitStatus(projectPath);
        await refreshGitBranches(projectPath);
        await refreshGitLog(projectPath, 50);
        setOpen(false);
      } catch (err) {
        console.error('Failed to checkout branch:', err);
      }
    },
    [projectPath, refreshGitStatus, refreshGitBranches, refreshGitLog]
  );

  const handleCreateBranch = useCallback(async () => {
    if (!newBranchName.trim()) return;
    setCreating(true);
    try {
      await window.nexus.invoke('git:create-branch', projectPath, newBranchName.trim());
      setNewBranchName('');
      await refreshGitStatus(projectPath);
      await refreshGitBranches(projectPath);
      await refreshGitLog(projectPath, 50);
      setOpen(false);
    } catch (err) {
      console.error('Failed to create branch:', err);
    } finally {
      setCreating(false);
    }
  }, [newBranchName, projectPath, refreshGitStatus, refreshGitBranches, refreshGitLog]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="h-8 gap-1 px-2 text-ide-body font-semibold">
          <GitBranch className="h-3.5 w-3.5" />
          <span className="truncate max-w-[140px]">{currentBranch}</span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[280px] p-0">
        {/* Create branch input */}
        <div className="p-2 border-b border-border">
          <div className="flex gap-1">
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateBranch();
              }}
              placeholder="New branch name..."
              className="flex-1 bg-transparent border border-input rounded-md px-2 py-1 text-ide-body outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
              autoFocus
            />
            {newBranchName.trim() && (
              <Button
                size="sm"
                onClick={handleCreateBranch}
                disabled={creating}
              >
                Create
              </Button>
            )}
          </div>
        </div>

        {/* Branch list */}
        <ScrollArea className="max-h-[300px]">
          {localBranches.map((branch) => {
            const isActive = branch.name === currentBranch;
            return (
              <button
                key={branch.name}
                className={`w-full flex items-center justify-between px-3 h-8 text-left hover:bg-accent ${
                  isActive ? 'bg-accent' : ''
                }`}
                onClick={() => {
                  if (!isActive) handleCheckout(branch.name);
                }}
              >
                <span className="text-ide-body truncate">{branch.name}</span>
                {branch.lastCommitDate && (
                  <span className="text-ide-label text-muted-foreground shrink-0 ml-2">
                    {formatRelativeTime(branch.lastCommitDate)}
                  </span>
                )}
              </button>
            );
          })}
          {localBranches.length === 0 && (
            <div className="px-3 py-4 text-center text-ide-label text-muted-foreground">
              No branches found
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
};
