import { type FC, useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

interface CommitInputProps {
  projectPath: string;
}

export const CommitInput: FC<CommitInputProps> = ({ projectPath }) => {
  const [message, setMessage] = useState('');
  const [committing, setCommitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const refreshGitStatus = useAppStore((s) => s.refreshGitStatus);
  const refreshGitLog = useAppStore((s) => s.refreshGitLog);
  const gitStatus = useAppStore((s) => s.gitStatus[projectPath]);

  const hasStagedFiles = (gitStatus?.staged?.length ?? 0) > 0;
  const canCommit = message.trim().length > 0 && hasStagedFiles && !committing;

  const handleCommit = useCallback(async () => {
    if (!canCommit) return;
    setCommitting(true);
    try {
      await window.nexus.invoke('git:commit', projectPath, message.trim());
      setMessage('');
      await refreshGitStatus(projectPath);
      await refreshGitLog(projectPath, 50);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      toast.error(`Commit failed: ${errorMessage}`);
    } finally {
      setCommitting(false);
    }
  }, [canCommit, message, projectPath, refreshGitStatus, refreshGitLog]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleCommit();
      }
    },
    [handleCommit]
  );

  return (
    <div className="px-3 py-2 flex flex-col gap-2">
      <textarea
        ref={textareaRef}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Commit message..."
        className="w-full resize-none rounded-md border border-input bg-input/20 px-2 py-1.5 text-ide-body outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-input/30"
        style={{ minHeight: '52px', maxHeight: '120px', fieldSizing: 'content' } as React.CSSProperties}
      />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            onClick={handleCommit}
            disabled={!canCommit}
            className="w-full"
          >
            {committing ? 'Saving...' : 'Save a checkpoint'}
          </Button>
        </TooltipTrigger>
        <TooltipContent>git commit -m '...'</TooltipContent>
      </Tooltip>
    </div>
  );
};
