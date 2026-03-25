import { type FC, useEffect, useCallback } from 'react';
import { Undo2, ArrowDown, ArrowUp, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

import { GitInitPrompt } from './GitInitPrompt';
import { GitStatusList } from './GitStatusList';
import { CommitInput } from './CommitInput';
import { BranchPicker } from './BranchPicker';
import { BranchGraph } from './BranchGraph';
import type { ChangedFile } from '@nexus-ide/shared';

interface GitPanelProps {
  projectPath: string;
}

export const GitPanel: FC<GitPanelProps> = ({ projectPath }) => {
  const gitIsRepo = useAppStore((s) => s.gitIsRepo[projectPath]);
  const gitStatus = useAppStore((s) => s.gitStatus[projectPath]);
  const gitLoading = useAppStore((s) => s.gitLoading[projectPath]);
  const checkIsGitRepo = useAppStore((s) => s.checkIsGitRepo);
  const startGitWatcher = useAppStore((s) => s.startGitWatcher);
  const refreshGitStatus = useAppStore((s) => s.refreshGitStatus);
  const refreshGitBranches = useAppStore((s) => s.refreshGitBranches);
  const refreshGitLog = useAppStore((s) => s.refreshGitLog);
  const openGitDiffTab = useAppStore((s) => s.openGitDiffTab);

  // Initialize on mount
  useEffect(() => {
    checkIsGitRepo(projectPath);
  }, [projectPath, checkIsGitRepo]);

  // When repo detected, start watcher and load data
  useEffect(() => {
    if (gitIsRepo) {
      startGitWatcher(projectPath);
      refreshGitStatus(projectPath);
      refreshGitBranches(projectPath);
      refreshGitLog(projectPath, 50);
    }
  }, [projectPath, gitIsRepo, startGitWatcher, refreshGitStatus, refreshGitBranches, refreshGitLog]);

  // Subscribe to git:status-changed event for auto-refresh
  useEffect(() => {
    const off = window.nexus.on('git:status-changed', (payload: { projectPath: string }) => {
      if (payload.projectPath === projectPath) {
        refreshGitStatus(projectPath);
      }
    });
    return off;
  }, [projectPath, refreshGitStatus]);

  const handlePull = useCallback(async () => {
    try {
      await window.nexus.invoke('git:pull', projectPath);
      await refreshGitStatus(projectPath);
      await refreshGitLog(projectPath, 50);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast.error(`Pull failed: ${errorMessage}`);
    }
  }, [projectPath, refreshGitStatus, refreshGitLog]);

  const handlePush = useCallback(async () => {
    try {
      await window.nexus.invoke('git:push', projectPath);
      await refreshGitStatus(projectPath);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast.error(`Push failed: ${errorMessage}`);
    }
  }, [projectPath, refreshGitStatus]);

  const handleUndo = useCallback(async () => {
    try {
      await window.nexus.invoke('git:undo', projectPath);
      await refreshGitStatus(projectPath);
      await refreshGitLog(projectPath, 50);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast.error(`Undo failed: ${errorMessage}`);
    }
  }, [projectPath, refreshGitStatus, refreshGitLog]);

  const handleFileClick = useCallback(
    (file: ChangedFile) => {
      openGitDiffTab(projectPath, file.path);
    },
    [projectPath, openGitDiffTab]
  );

  // Not a git repo
  if (gitIsRepo === false) {
    return <GitInitPrompt projectPath={projectPath} />;
  }

  // Loading initial state
  if (gitIsRepo === undefined || (gitLoading && !gitStatus)) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Clean state - no changes
  const isClean = gitStatus?.isClean ?? true;
  const stagedFiles = gitStatus?.staged ?? [];
  const unstagedFiles = gitStatus?.unstaged ?? [];
  const ahead = gitStatus?.ahead ?? 0;
  const behind = gitStatus?.behind ?? 0;

  return (
    <TooltipProvider>
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Branch bar - 36px */}
        <div className="h-9 flex items-center justify-between px-1 border-b border-border shrink-0">
          <BranchPicker projectPath={projectPath} />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon-sm" onClick={handleUndo}>
                <Undo2 className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reverts your last git action using reflog</TooltipContent>
          </Tooltip>
        </div>

        {/* Action bar - 36px */}
        <div className="h-9 flex items-center gap-1 px-3 border-b border-border shrink-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" className="flex-1 gap-1" onClick={handlePull}>
                <ArrowDown className="h-3 w-3" />
                Get latest changes
                {behind > 0 && (
                  <span className="text-ide-label text-muted-foreground ml-1">{behind}</span>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>git pull</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" className="flex-1 gap-1" onClick={handlePush}>
                <ArrowUp className="h-3 w-3" />
                Share your changes
                {ahead > 0 && (
                  <span className="text-ide-label text-muted-foreground ml-1">{ahead}</span>
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>git push</TooltipContent>
          </Tooltip>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          {/* Commit input */}
          <CommitInput projectPath={projectPath} />

          {/* Staged files */}
          <GitStatusList
            files={stagedFiles}
            type="staged"
            projectPath={projectPath}
            onFileClick={handleFileClick}
          />

          {/* Unstaged files */}
          <GitStatusList
            files={unstagedFiles}
            type="unstaged"
            projectPath={projectPath}
            onFileClick={handleFileClick}
          />

          {/* Empty state */}
          {isClean && stagedFiles.length === 0 && unstagedFiles.length === 0 && (
            <div className="px-4 py-8 text-center">
              <p className="text-ide-heading font-semibold text-foreground">All caught up</p>
              <p className="text-ide-body text-muted-foreground mt-1">
                No uncommitted changes in this project.
              </p>
            </div>
          )}

          {/* Branch graph */}
          <BranchGraph projectPath={projectPath} />
        </div>
      </div>
    </TooltipProvider>
  );
};
