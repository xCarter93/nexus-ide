import { type FC } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useAppStore } from '../../stores';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasControls } from './CanvasControls';

const nodeTypes = {};
const edgeTypes = {};

const CanvasInner: FC = () => {
  const nodes = useAppStore((s) => s.nodes);
  const edges = useAppStore((s) => s.edges);
  const onNodesChange = useAppStore((s) => s.onNodesChange);
  const onEdgesChange = useAppStore((s) => s.onEdgesChange);
  const onConnect = useAppStore((s) => s.onConnect);

  return (
    <div className="h-full w-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        minZoom={0.1}
        maxZoom={4}
        defaultEdgeOptions={{ type: 'smoothstep', animated: false }}
        proOptions={{ hideAttribution: true }}
        panOnDrag={true}
        zoomOnScroll={true}
        selectionOnDrag={true}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="oklch(1 0 0 / 8%)"
        />
        <CanvasMinimap />
        <CanvasControls />
      </ReactFlow>

      {nodes.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <h2 className="text-ide-display font-semibold text-foreground">
            Your workspace is empty
          </h2>
          <p className="text-ide-body text-muted-foreground mt-2">
            Right-click or use the toolbar above to add your first node.
          </p>
        </div>
      )}
    </div>
  );
};

export const Canvas: FC = () => {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
};
