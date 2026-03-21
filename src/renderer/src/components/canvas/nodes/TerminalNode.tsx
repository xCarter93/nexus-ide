import { type NodeProps } from '@xyflow/react';
import { Terminal } from 'lucide-react';
import { memo } from 'react';
import { BaseNode } from './BaseNode';

function TerminalNodeComponent({ data, selected }: NodeProps) {
  return (
    <BaseNode
      icon={<Terminal className="h-4 w-4" />}
      title={String(data.label ?? 'Terminal Node')}
      headerColor="oklch(0.65 0.17 55)"
      selected={!!selected}
    >
      <p className="italic">Terminal content (Phase 5)</p>
    </BaseNode>
  );
}

export const TerminalNode = memo(TerminalNodeComponent);
