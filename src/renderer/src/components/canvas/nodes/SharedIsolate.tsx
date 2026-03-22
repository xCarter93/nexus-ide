import { memo, type CSSProperties } from 'react';
import { type NodeProps, Handle, Position } from '@xyflow/react';

function SharedIsolateComponent({ data }: NodeProps) {
  const style: CSSProperties = {
    background: 'oklch(0.18 0.006 260 / 30%)',
    border: '1px dotted oklch(1 0 0 / 10%)',
    borderRadius: 'var(--radius-lg)',
    padding: 24,
    width: '100%',
    height: '100%',
  };

  const projects = (data.projects ?? []) as string[];

  return (
    <div style={style} className="relative">
      <span className="absolute top-2 left-2 text-ide-label text-muted-foreground">
        {data.label as string}
      </span>

      {projects.length > 0 && (
        <div className="absolute top-7 left-2 flex flex-wrap gap-1">
          {projects.map((name) => (
            <span
              key={name}
              className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-ide-label"
            >
              {name}
            </span>
          ))}
        </div>
      )}

      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  );
}

export const SharedIsolate = memo(SharedIsolateComponent);
