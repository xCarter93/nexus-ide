import { Handle, Position } from '@xyflow/react';
import { memo, type ReactNode } from 'react';

interface BaseNodeProps {
  icon: ReactNode;
  title: string;
  headerColor: string;
  selected: boolean;
  children?: ReactNode;
}

function BaseNodeComponent({ icon, title, headerColor, selected, children }: BaseNodeProps) {
  return (
    <div
      className={`w-[400px] min-w-[200px] min-h-[150px] rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${
        selected ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.45_0.085_224.283_/_25%)]' : ''
      }`}
    >
      {/* Header */}
      <div
        className="h-9 flex items-center gap-2 px-3 shrink-0"
        style={{ background: headerColor }}
      >
        <span className="shrink-0">{icon}</span>
        <span className="text-ide-heading text-white truncate">{title}</span>
      </div>

      {/* Body */}
      <div className="bg-card p-4 flex-1 text-muted-foreground text-ide-body">
        {children ?? <p className="italic">No content yet</p>}
      </div>

      {/* Connection Handles */}
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-muted-foreground !border-none !w-2 !h-2"
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="!bg-muted-foreground !border-none !w-2 !h-2"
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left-target"
        className="!bg-muted-foreground !border-none !w-2 !h-2"
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right-source"
        className="!bg-muted-foreground !border-none !w-2 !h-2"
      />
    </div>
  );
}

export const BaseNode = memo(BaseNodeComponent);
