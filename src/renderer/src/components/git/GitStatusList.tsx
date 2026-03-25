import { type FC, useCallback } from 'react';
import { Plus, Minus } from 'lucide-react';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { FileIcon } from '@renderer/components/project/FileIcon';
import { useAppStore } from '@renderer/stores';
import type { ChangedFile, GitFileStatus } from '@nexus-ide/shared';

// Git status colors from UI-SPEC (oklch)
const GIT_STATUS_COLORS: Record<GitFileStatus, string> = {
  added: 'oklch(0.72 0.17 155)',
  modified: 'oklch(0.80 0.15 85)',
  deleted: 'oklch(0.65 0.20 25)',
  untracked: 'oklch(0.55 0.01 215)',
  ignored: 'oklch(0.40 0.005 215)',
  conflict: 'oklch(0.75 0.17 55)',
  renamed: 'oklch(0.80 0.15 85)',
};

// Badge letter mapping
const GIT_STATUS_BADGES: Record<GitFileStatus, string> = {
  modified: 'M',
  added: 'A',
  deleted: 'D',
  untracked: 'U',
  renamed: 'R',
  conflict: 'C',
  ignored: '',
};

interface GitStatusListProps {
  files: ChangedFile[];
  type: 'staged' | 'unstaged';
  projectPath: string;
  onFileClick: (file: ChangedFile) => void;
}

export const GitStatusList: FC<GitStatusListProps> = ({
  files,
  type,
  projectPath,
  onFileClick,
}) => {
  const refreshGitStatus = useAppStore((s) => s.refreshGitStatus);

  const handleStageFile = useCallback(
    async (file: ChangedFile) => {
      try {
        await window.nexus.invoke('git:stage', projectPath, [file.path]);
        await refreshGitStatus(projectPath);
      } catch (err) {
        console.error('Failed to stage file:', err);
      }
    },
    [projectPath, refreshGitStatus]
  );

  const handleUnstageFile = useCallback(
    async (file: ChangedFile) => {
      try {
        await window.nexus.invoke('git:unstage', projectPath, [file.path]);
        await refreshGitStatus(projectPath);
      } catch (err) {
        console.error('Failed to unstage file:', err);
      }
    },
    [projectPath, refreshGitStatus]
  );

  const handleBulkAction = useCallback(async () => {
    try {
      if (type === 'unstaged') {
        await window.nexus.invoke('git:stage-all', projectPath);
      } else {
        await window.nexus.invoke('git:unstage-all', projectPath);
      }
      await refreshGitStatus(projectPath);
    } catch (err) {
      console.error('Failed to perform bulk action:', err);
    }
  }, [type, projectPath, refreshGitStatus]);

  if (files.length === 0) return null;

  const sectionLabel = type === 'staged' ? 'Staged Changes' : 'Changes';
  const bulkLabel = type === 'staged' ? 'Unstage All' : 'Stage All';

  return (
    <div className="flex flex-col">
      {/* Section header */}
      <div className="h-7 flex items-center justify-between px-3">
        <div className="flex items-center gap-2">
          <span className="text-ide-label uppercase text-muted-foreground tracking-wider">
            {sectionLabel}
          </span>
          <Badge variant="secondary" className="h-4 min-w-4 px-1 text-[10px]">
            {files.length}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="xs"
          className="text-ide-label text-muted-foreground hover:text-foreground"
          onClick={handleBulkAction}
        >
          {bulkLabel}
        </Button>
      </div>

      {/* File list */}
      <ScrollArea className="max-h-[280px]">
        {files.map((file) => {
          const fileName = file.path.split('/').pop() || file.path;
          const dirPath = file.path.includes('/')
            ? file.path.slice(0, file.path.lastIndexOf('/'))
            : '';
          const statusColor = GIT_STATUS_COLORS[file.status];
          const badgeLetter = GIT_STATUS_BADGES[file.status];

          return (
            <div
              key={file.path}
              className="h-7 flex items-center gap-1 px-3 cursor-pointer hover:bg-accent group"
              onClick={() => onFileClick(file)}
            >
              <FileIcon name={fileName} isDirectory={false} isOpen={false} />
              <span
                className="text-ide-body truncate"
                style={{ color: statusColor }}
              >
                {fileName}
              </span>
              {dirPath && (
                <span className="text-ide-label text-muted-foreground truncate flex-shrink-[2]">
                  {dirPath}
                </span>
              )}
              <span className="ml-auto flex items-center gap-1">
                {badgeLetter && (
                  <span
                    className="text-ide-label font-semibold"
                    style={{ color: statusColor }}
                  >
                    {badgeLetter}
                  </span>
                )}
                <button
                  className="h-4 w-4 flex items-center justify-center rounded-sm opacity-0 group-hover:opacity-100 transition-opacity hover:bg-accent"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (type === 'unstaged') {
                      handleStageFile(file);
                    } else {
                      handleUnstageFile(file);
                    }
                  }}
                >
                  {type === 'unstaged' ? (
                    <Plus className="h-3 w-3" />
                  ) : (
                    <Minus className="h-3 w-3" />
                  )}
                </button>
              </span>
            </div>
          );
        })}
      </ScrollArea>
    </div>
  );
};

export { GIT_STATUS_COLORS, GIT_STATUS_BADGES };
