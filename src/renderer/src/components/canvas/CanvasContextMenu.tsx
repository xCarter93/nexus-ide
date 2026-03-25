import { memo, useCallback, useRef, type FC, type ReactNode } from 'react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@renderer/components/ui/context-menu';
import { useReactFlow } from '@xyflow/react';
import { FolderOpen, FileCode, Terminal, Bot, Globe } from 'lucide-react';
import { useAppStore } from '@renderer/stores';

const nodeMenuItems = [
  { type: 'project', icon: FolderOpen, label: 'Add Project Node' },
  { type: 'editor', icon: FileCode, label: 'Add Editor Node' },
  { type: 'terminal', icon: Terminal, label: 'Add Terminal Node' },
  { type: 'agent', icon: Bot, label: 'Add Agent Node' },
  { type: 'browser', icon: Globe, label: 'Add Browser Node' },
] as const;

interface CanvasContextMenuProps {
  children: ReactNode;
}

const CanvasContextMenuComponent: FC<CanvasContextMenuProps> = ({ children }) => {
  const rfInstance = useReactFlow();
  const addNode = useAppStore((s) => s.addNode);
  const nodes = useAppStore((s) => s.nodes);
  const setNodes = useAppStore((s) => s.setNodes);
  const mousePos = useRef({ x: 0, y: 0 });

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    mousePos.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleAddNode = useCallback(
    (type: string) => {
      const position = rfInstance.screenToFlowPosition(mousePos.current);

      if (type === 'agent') {
        const store = useAppStore.getState();
        const sessionId = store.createAgentSession({
          providerId: 'anthropic',
          modelId: 'claude-sonnet-4-20250514',
        });
        addNode('agent', position, { sessionId, label: 'Agent' });
        return;
      }

      addNode(type, position);
    },
    [rfInstance, addNode],
  );

  const handleSelectAll = useCallback(() => {
    setNodes(nodes.map((n) => ({ ...n, selected: true })));
  }, [nodes, setNodes]);

  const handleFitView = useCallback(() => {
    rfInstance.fitView({ padding: 0.2 });
  }, [rfInstance]);

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild onContextMenu={handleContextMenu}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-56 text-ide-body">
        {nodeMenuItems.map(({ type, icon: Icon, label }) => (
          <ContextMenuItem
            key={type}
            className="h-8 px-3 py-2"
            onClick={() => handleAddNode(type)}
          >
            <Icon className="mr-2 h-4 w-4" />
            {label}
          </ContextMenuItem>
        ))}
        <ContextMenuSeparator />
        <ContextMenuItem className="h-8 px-3 py-2" onClick={handleSelectAll}>
          Select All
          <ContextMenuShortcut>Cmd+A</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem className="h-8 px-3 py-2" onClick={handleFitView}>
          Fit View
          <ContextMenuShortcut>Cmd+0</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};

export const CanvasContextMenu = memo(CanvasContextMenuComponent);
