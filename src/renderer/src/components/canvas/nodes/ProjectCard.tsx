import { memo } from 'react';
import { type NodeProps, Handle, Position } from '@xyflow/react';
import { FolderOpen } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

function ProjectCardComponent({ data, selected }: NodeProps) {
  const setActiveProject = useAppStore((s) => s.setActiveProject);
  const projectId = data.projectId as string;
  const label = data.label as string;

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
        <span className="text-ide-label text-muted-foreground">main</span>
        <span className="w-1.5 h-1.5 rounded-full bg-[oklch(0.72_0.17_155)]" />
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
