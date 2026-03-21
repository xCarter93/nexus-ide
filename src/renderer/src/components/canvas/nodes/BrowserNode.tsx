import { type NodeProps } from '@xyflow/react';
import { Globe } from 'lucide-react';
import { memo } from 'react';
import { BaseNode } from './BaseNode';

function BrowserNodeComponent({ data, selected }: NodeProps) {
  return (
    <BaseNode
      icon={<Globe className="h-4 w-4" />}
      title={String(data.label ?? 'Browser Node')}
      headerColor="oklch(0.65 0.17 195)"
      selected={!!selected}
    >
      <p className="italic">Browser content (Phase 10)</p>
    </BaseNode>
  );
}

export const BrowserNode = memo(BrowserNodeComponent);
