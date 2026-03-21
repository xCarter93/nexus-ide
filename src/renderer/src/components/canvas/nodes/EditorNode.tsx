import { type NodeProps } from '@xyflow/react';
import { FileCode } from 'lucide-react';
import { memo } from 'react';
import { BaseNode } from './BaseNode';

function EditorNodeComponent({ data, selected }: NodeProps) {
  return (
    <BaseNode
      icon={<FileCode className="h-4 w-4" />}
      title={String(data.label ?? 'Editor Node')}
      headerColor="oklch(0.65 0.17 240)"
      selected={!!selected}
    >
      <p className="italic">Editor content (Phase 4)</p>
    </BaseNode>
  );
}

export const EditorNode = memo(EditorNodeComponent);
