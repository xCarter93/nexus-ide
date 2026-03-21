import { type EdgeProps, getBezierPath } from '@xyflow/react';
import { memo } from 'react';

function DataEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
}: EdgeProps) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  return (
    <path
      id={id}
      className={`react-flow__edge-path ${selected ? 'selected' : ''}`}
      d={edgePath}
      fill="none"
    />
  );
}

export const DataEdge = memo(DataEdgeComponent);
