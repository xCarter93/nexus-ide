import { memo } from 'react';
import { MiniMap, type Node } from '@xyflow/react';

const nodeColorMap: Record<string, string> = {
  project: 'oklch(0.65 0.17 155)',
  projectCard: 'oklch(0.65 0.17 155)',
  projectIsolate: 'oklch(0.65 0.17 155 / 30%)',
  sharedIsolate: 'oklch(0.65 0.17 290 / 30%)',
  editor: 'oklch(0.65 0.17 240)',
  terminal: 'oklch(0.65 0.17 55)',
  agent: 'oklch(0.65 0.17 300)',
  browser: 'oklch(0.65 0.17 195)',
};

const defaultNodeColor = 'oklch(0.5 0 0)';

function getNodeColor(node: Node): string {
  return nodeColorMap[node.type ?? ''] ?? defaultNodeColor;
}

const CanvasMinimapComponent = () => {
  return (
    <MiniMap
      pannable={true}
      zoomable={true}
      position="bottom-right"
      nodeColor={getNodeColor}
      style={{
        width: 200,
        height: 150,
        backgroundColor: 'oklch(0.18 0.006 225 / 80%)',
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
      }}
    />
  );
};

export const CanvasMinimap = memo(CanvasMinimapComponent);
