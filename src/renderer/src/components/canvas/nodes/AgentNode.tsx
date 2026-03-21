import { type NodeProps } from '@xyflow/react';
import { Bot } from 'lucide-react';
import { memo } from 'react';
import { BaseNode } from './BaseNode';

function AgentNodeComponent({ data, selected }: NodeProps) {
  return (
    <BaseNode
      icon={<Bot className="h-4 w-4" />}
      title={String(data.label ?? 'Agent Node')}
      headerColor="oklch(0.65 0.17 300)"
      selected={!!selected}
    >
      <p className="italic">Agent content (Phase 6)</p>
    </BaseNode>
  );
}

export const AgentNode = memo(AgentNodeComponent);
