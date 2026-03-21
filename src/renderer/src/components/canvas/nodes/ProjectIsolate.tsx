import { memo, type CSSProperties } from 'react';
import { type NodeProps, Handle, Position } from '@xyflow/react';

function ProjectIsolateComponent({ data }: NodeProps) {
  const style: CSSProperties = {
    background: 'oklch(0.18 0.006 220 / 40%)',
    border: '1px dashed oklch(1 0 0 / 6%)',
    borderRadius: 'var(--radius-lg)',
    padding: 24,
    minWidth: 260,
    minHeight: 160,
  };

  return (
    <div style={style} className="relative">
      <span className="absolute top-2 left-2 text-ide-label text-muted-foreground">
        {data.label as string}
      </span>
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

export const ProjectIsolate = memo(ProjectIsolateComponent);
