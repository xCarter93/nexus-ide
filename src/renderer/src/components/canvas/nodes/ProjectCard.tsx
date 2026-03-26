import { memo } from 'react';
import { type NodeProps, Handle, Position } from '@xyflow/react';
import { FolderOpen } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

function ProjectCardComponent({ data, selected }: NodeProps) {
  const setActiveProject = useAppStore((s) => s.setActiveProject);
  const projectId = data.projectId as string;
  const label = data.label as string;

  const rootPath = useAppStore((s) => s.openProjects.find((p) => p.id === projectId)?.rootPath ?? '');
  const gitStatus = useAppStore((s) => s.gitStatus[rootPath]);
  const isRepo = useAppStore((s) => s.gitIsRepo[rootPath]);

  const branchName = gitStatus?.branch ?? null;
  const changeCount = (gitStatus?.staged?.length ?? 0) + (gitStatus?.unstaged?.length ?? 0);
  const hasConflicts = gitStatus?.hasConflicts ?? false;
  const isClean = gitStatus?.isClean ?? true;

  const dotColor = hasConflicts
    ? 'oklch(0.65 0.2 25)'       // red for conflicts
    : isClean
      ? 'oklch(0.72 0.17 155)'   // green for clean
      : 'oklch(0.75 0.15 85)';   // yellow/amber for dirty

  return (
    <div
      className={`w-[200px] h-[80px] rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${
        selected ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.45_0.085_224.283_/_25%)]' : ''
      }`}
    >
      {/* Header - 36px */}
      <div
        className="h-9 flex items-center gap-2 px-3 shrink-0"
        style={{ background: 'oklch(0.65 0.17 155)' }}
      >
        <FolderOpen className="h-3.5 w-3.5 shrink-0 text-white" />
        <span className="text-ide-heading text-white truncate flex-1">{label}</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-ide-body text-white/80 hover:text-white hover:bg-white/10"
          onClick={(e) => {
            e.stopPropagation();
            setActiveProject(projectId);
          }}
        >
          Open IDE
        </Button>
      </div>

      {/* Body - 44px */}
      <div className="bg-card px-3 py-2 flex-1 flex items-center gap-2">
        {isRepo === false ? (
          <span className="text-ide-label text-muted-foreground/60 italic">Not a git repo</span>
        ) : branchName ? (
          <>
            <span className="text-ide-label text-muted-foreground truncate">{branchName}</span>
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: dotColor }}
            />
            {changeCount > 0 && (
              <span className="text-ide-label text-muted-foreground/70">
                {changeCount} {changeCount === 1 ? 'change' : 'changes'}
              </span>
            )}
          </>
        ) : (
          <span className="text-ide-label text-muted-foreground/40">...</span>
        )}
      </div>

      {/* Handles for satellite node connections */}
      <Handle type="target" position={Position.Top} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Bottom} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="target" position={Position.Left} id="left-target" className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Right} id="right-source" className="!bg-muted-foreground !border-none !w-2 !h-2" />
    </div>
  );
}

export const ProjectCard = memo(ProjectCardComponent);
