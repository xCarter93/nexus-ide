import { type NodeProps } from '@xyflow/react';
import { FolderOpen } from 'lucide-react';
import { memo } from 'react';
import { BaseNode } from './BaseNode';

function ProjectNodeComponent({ data, selected }: NodeProps) {
  return (
    <BaseNode
      icon={<FolderOpen className="h-4 w-4" />}
      title={String(data.label ?? 'Project Node')}
      headerColor="oklch(0.65 0.17 155)"
      selected={!!selected}
    >
      <p className="italic">Project content (Phase 3)</p>
    </BaseNode>
  );
}

export const ProjectNode = memo(ProjectNodeComponent);
