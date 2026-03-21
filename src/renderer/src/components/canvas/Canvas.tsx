import { type FC, useCallback } from 'react';
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  ReactFlowProvider,
  useReactFlow,
  type NodeChange,
  type EdgeChange,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useAppStore } from '../../stores';
import { useCanvasPersistence } from '../../hooks/useCanvasPersistence';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasControls } from './CanvasControls';
import { CanvasToolbar } from './CanvasToolbar';
import { CanvasContextMenu } from './CanvasContextMenu';
import { nodeTypes } from './nodes';
import { edgeTypes } from './edges';

const WelcomeOverlay: FC = () => {
  const rfInstance = useReactFlow();

  const handleOpenFolder = async () => {
    const folderPath = await window.nexus.invoke('fs:open-folder-dialog');
    if (folderPath) {
      const store = useAppStore.getState();
      const projectId = store.openProject(folderPath);
      const center = rfInstance.screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      const nodeId = store.addNode('project', center);
      const folderName = folderPath.split('/').pop() || 'Project';
      const latest = useAppStore.getState();
      latest.setNodes(
        latest.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, label: folderName, projectId, rootPath: folderPath } } : n
        )
      );
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
      <h2 className="text-ide-display font-semibold text-foreground">Welcome to Nexus</h2>
      <p className="text-ide-body text-muted-foreground mt-2">Open a project folder to get started.</p>
      <button
        className="pointer-events-auto mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-[var(--radius)] text-ide-body hover:bg-primary/90"
        onClick={handleOpenFolder}
      >
        Open Folder
      </button>
    </div>
  );
};

const CanvasInner: FC = () => {
  const nodes = useAppStore((s) => s.nodes);
  const edges = useAppStore((s) => s.edges);
  const viewport = useAppStore((s) => s.viewport);
  const onNodesChangeStore = useAppStore((s) => s.onNodesChange);
  const onEdgesChangeStore = useAppStore((s) => s.onEdgesChange);
  const onConnectStore = useAppStore((s) => s.onConnect);
  const setViewport = useAppStore((s) => s.setViewport);

  const { scheduleSave } = useCanvasPersistence(1000);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      onNodesChangeStore(changes);
      scheduleSave();
    },
    [onNodesChangeStore, scheduleSave],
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
      scheduleSave();
    },
    [onConnectStore, scheduleSave],
  );

  const onMoveEnd = useCallback(
    (_event: unknown, vp: { x: number; y: number; zoom: number }) => {
      setViewport(vp);
      scheduleSave();
    },
    [setViewport, scheduleSave],
  );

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
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        defaultViewport={viewport}
        minZoom={0.1}
        maxZoom={4}
        defaultEdgeOptions={{ type: 'smoothstep', animated: false }}
        proOptions={{ hideAttribution: true }}
        panOnDrag={true}
        zoomOnScroll={true}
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

      {nodes.length === 0 && <WelcomeOverlay />}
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
