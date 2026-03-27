import { type FC, useCallback, useRef } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  ReactFlowProvider,
  type Node,
  type NodeChange,
  type EdgeChange,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useAppStore } from '../../stores';
import { useCanvasPersistence } from '../../hooks/useCanvasPersistence';
import { computeIsolateBounds } from '@renderer/lib/isolate-bounds';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasControls } from './CanvasControls';
import { CanvasToolbar } from './CanvasToolbar';
import { CanvasContextMenu } from './CanvasContextMenu';
import { WelcomeScreen } from './WelcomeScreen';
import { AgentOrchestrationPanel } from './panels/AgentOrchestrationPanel';
import { nodeTypes } from './nodes';
import { edgeTypes } from './edges';

const CanvasInner: FC = () => {
  const nodes = useAppStore((s) => s.nodes);
  const edges = useAppStore((s) => s.edges);
  const viewport = useAppStore((s) => s.viewport);
  const onNodesChangeStore = useAppStore((s) => s.onNodesChange);
  const onEdgesChangeStore = useAppStore((s) => s.onEdgesChange);
  const onConnectStore = useAppStore((s) => s.onConnect);
  const setViewport = useAppStore((s) => s.setViewport);
  const setOrchestrationPanelAgentId = useAppStore((s) => s.setOrchestrationPanelAgentId);

  const { scheduleSave } = useCanvasPersistence(1000);

  const shrinkTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const recalculateIsolateBounds = useCallback(() => {
    const currentNodes = useAppStore.getState().nodes;
    const isolates = currentNodes.filter((n) => n.type === 'projectIsolate' || n.type === 'sharedIsolate');
    let needsUpdate = false;
    let updatedNodes = currentNodes;

    for (const isolate of isolates) {
      const children = currentNodes.filter((n) => n.parentId === isolate.id);
      const bounds = computeIsolateBounds(children);

      const currentW = (isolate.style?.width as number) ?? 260;
      const currentH = (isolate.style?.height as number) ?? 160;

      const isExpanding = bounds.width > currentW + 1 || bounds.height > currentH + 1;
      const isShrinking = bounds.width < currentW - 1 || bounds.height < currentH - 1;

      if (isExpanding) {
        // Expand immediately -- clear any pending shrink timer
        if (shrinkTimerRef.current[isolate.id]) {
          clearTimeout(shrinkTimerRef.current[isolate.id]);
          delete shrinkTimerRef.current[isolate.id];
        }
        needsUpdate = true;
        updatedNodes = updatedNodes.map((n) =>
          n.id === isolate.id
            ? {
                ...n,
                style: {
                  ...n.style,
                  width: bounds.width,
                  height: bounds.height,
                  minWidth: bounds.width,
                  minHeight: bounds.height,
                },
              }
            : n
        );
      } else if (isShrinking) {
        // Debounce shrink by 250ms
        if (shrinkTimerRef.current[isolate.id]) {
          clearTimeout(shrinkTimerRef.current[isolate.id]);
        }
        shrinkTimerRef.current[isolate.id] = setTimeout(() => {
          const latestNodes = useAppStore.getState().nodes;
          const latestChildren = latestNodes.filter((n) => n.parentId === isolate.id);
          const latestBounds = computeIsolateBounds(latestChildren);
          useAppStore.getState().setNodes(
            latestNodes.map((n) =>
              n.id === isolate.id
                ? {
                    ...n,
                    style: {
                      ...n.style,
                      width: latestBounds.width,
                      height: latestBounds.height,
                      minWidth: latestBounds.width,
                      minHeight: latestBounds.height,
                    },
                  }
                : n
            )
          );
          delete shrinkTimerRef.current[isolate.id];
        }, 250);
      }
    }

    if (needsUpdate) {
      useAppStore.getState().setNodes(updatedNodes);
    }
  }, []);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChangeStore(changes);
      recalculateIsolateBounds();
      scheduleSave();
    },
    [onNodesChangeStore, recalculateIsolateBounds, scheduleSave],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      onEdgesChangeStore(changes);
      scheduleSave();
    },
    [onEdgesChangeStore, scheduleSave],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      onConnectStore(connection);
      recalculateIsolateBounds();
      scheduleSave();
    },
    [onConnectStore, recalculateIsolateBounds, scheduleSave],
  );

  const onMoveEnd = useCallback(
    (_event: unknown, vp: { x: number; y: number; zoom: number }) => {
      setViewport(vp);
      scheduleSave();
    },
    [setViewport, scheduleSave],
  );

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      if (node.type === 'agent') {
        const sessionId = node.data?.sessionId as string | undefined;
        if (sessionId) {
          setOrchestrationPanelAgentId(sessionId);
        }
      } else {
        setOrchestrationPanelAgentId(null);
      }
    },
    [setOrchestrationPanelAgentId],
  );

  const handlePaneClick = useCallback(() => {
    setOrchestrationPanelAgentId(null);
  }, [setOrchestrationPanelAgentId]);

  return (
    <CanvasContextMenu>
    <div className="h-full w-full relative">
      <CanvasToolbar />
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onMoveEnd={onMoveEnd}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultViewport={viewport}
        minZoom={0.1}
        maxZoom={4}
        defaultEdgeOptions={{ type: 'bezier', animated: false }}
        proOptions={{ hideAttribution: true }}
        panOnDrag={true}
        zoomOnScroll={true}
        panActivationKeyCode={null}
        selectionOnDrag={true}
        deleteKeyCode="Backspace"
        connectionLineStyle={{ stroke: 'oklch(0.45 0.085 224.283)', strokeWidth: 2 }}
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

      {nodes.length === 0 && <WelcomeScreen />}
      <AgentOrchestrationPanel />
    </div>
    </CanvasContextMenu>
  );
};

export const Canvas: FC = () => {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
};
