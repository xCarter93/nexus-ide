import { memo, useCallback, useEffect, useState, type FC } from 'react';
import { useReactFlow } from '@xyflow/react';
import { FolderOpen, FileCode, Terminal, Bot, Globe, type LucideIcon } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@renderer/components/ui/tooltip';
import { Popover, PopoverTrigger, PopoverContent } from '@renderer/components/ui/popover';
import { TemplateGallery } from '@renderer/components/agent/TemplateGallery';
import { useAppStore } from '@renderer/stores';
import type { AgentDefinition } from '@nexus-ide/shared';

interface NodeTypeButton {
  type: string;
  icon: LucideIcon;
  label: string;
  hoverColor: string;
}

const nodeTypeButtons: NodeTypeButton[] = [
  { type: 'projectCard', icon: FolderOpen, label: 'Open Project', hoverColor: 'oklch(0.65 0.17 155)' },
  { type: 'editor', icon: FileCode, label: 'Add Editor Node', hoverColor: 'oklch(0.65 0.17 240)' },
  { type: 'terminal', icon: Terminal, label: 'Add Terminal Node', hoverColor: 'oklch(0.65 0.17 55)' },
  { type: 'agent', icon: Bot, label: 'Add Agent Node', hoverColor: 'oklch(0.65 0.17 300)' },
  { type: 'browser', icon: Globe, label: 'Add Browser Node', hoverColor: 'oklch(0.65 0.17 195)' },
];

function ToolbarButton({
  type,
  icon: Icon,
  label,
  hoverColor,
  onAdd,
}: NodeTypeButton & { onAdd: (type: string) => void }) {
  const [hovered, setHovered] = useState(false);

  return (
    <Tooltip delayDuration={500}>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => onAdd(type)}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <Icon
            className="h-[18px] w-[18px] transition-colors"
            style={hovered ? { color: hoverColor } : undefined}
          />
        </Button>
      </TooltipTrigger>
      <TooltipContent className="text-ide-label">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

async function openProjectFlow(rfInstance: ReturnType<typeof useReactFlow>, folderPath?: string) {
  if (!folderPath) {
    const selected = await window.nexus.invoke('fs:open-folder-dialog');
    if (!selected) return;
    folderPath = selected;
  }
  if (!folderPath) return;

  const store = useAppStore.getState();
  const projectId = store.openProject(folderPath);
  const center = rfInstance.screenToFlowPosition({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
  });
  const offset = {
    x: center.x + (Math.random() - 0.5) * 100,
    y: center.y + (Math.random() - 0.5) * 100,
  };
  const folderName = folderPath.split('/').pop() || 'Project';

  // Use getState() again after openProject to avoid stale state
  useAppStore.getState().addProjectToCanvas(projectId, folderName, offset);
}

const CanvasToolbarComponent: FC = () => {
  const rfInstance = useReactFlow();
  const addNode = useAppStore((s) => s.addNode);
  const openProjects = useAppStore((s) => s.openProjects);
  const firstProjectPath = openProjects.length > 0 ? openProjects[0].rootPath : undefined;
  const [agentPopoverOpen, setAgentPopoverOpen] = useState(false);

  const handleTemplateSelect = useCallback(
    (definition: AgentDefinition | null) => {
      setAgentPopoverOpen(false);
      const center = rfInstance.screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      const offset = {
        x: center.x + (Math.random() - 0.5) * 100,
        y: center.y + (Math.random() - 0.5) * 100,
      };
      const store = useAppStore.getState();

      if (definition) {
        // Create agent with template config
        const sessionId = store.createAgentSession({
          providerId: 'anthropic',
          modelId: definition.model ?? 'claude-sonnet-4-6',
          systemPrompt: definition.prompt,
        });
        addNode('agent', offset, { sessionId, label: definition.name });
      } else {
        // Blank agent
        const sessionId = store.createAgentSession({
          providerId: 'anthropic',
          modelId: 'claude-sonnet-4-6',
        });
        addNode('agent', offset, { sessionId, label: 'Agent' });
      }
    },
    [rfInstance, addNode],
  );

  const handleAddNode = useCallback(
    async (type: string) => {
      if (type === 'projectCard') {
        await openProjectFlow(rfInstance);
        return;
      }

      if (type === 'agent') {
        setAgentPopoverOpen(true);
        return;
      }

      const center = rfInstance.screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      // Add slight random offset to prevent stacking
      const offset = {
        x: center.x + (Math.random() - 0.5) * 100,
        y: center.y + (Math.random() - 0.5) * 100,
      };

      addNode(type, offset);
    },
    [rfInstance, addNode],
  );

  // Register Cmd+O keyboard shortcut and nexus:open-project event for opening projects
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'o' && e.metaKey && !e.shiftKey) {
        e.preventDefault();
        openProjectFlow(rfInstance);
      }
    };
    const handleOpenProjectEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ folderPath: string }>).detail;
      if (detail?.folderPath) {
        openProjectFlow(rfInstance, detail.folderPath);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('nexus:open-project', handleOpenProjectEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('nexus:open-project', handleOpenProjectEvent);
    };
  }, [rfInstance]);

  return (
    <TooltipProvider delayDuration={500}>
      <div className="absolute top-8 left-1/2 -translate-x-1/2 z-10 bg-card/80 backdrop-blur-sm border border-border rounded-[var(--radius-lg)] px-2 py-1 shadow-[0_2px_8px_oklch(0_0_0_/_20%)] flex flex-row gap-1">
        {nodeTypeButtons.map((btn) =>
          btn.type === 'agent' ? (
            <Popover key={btn.type} open={agentPopoverOpen} onOpenChange={setAgentPopoverOpen}>
              <PopoverTrigger asChild>
                <span>
                  <ToolbarButton {...btn} onAdd={handleAddNode} />
                </span>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto p-0 border-border"
                align="start"
                sideOffset={8}
              >
                <TemplateGallery
                  projectPath={firstProjectPath}
                  onSelect={handleTemplateSelect}
                />
              </PopoverContent>
            </Popover>
          ) : (
            <ToolbarButton key={btn.type} {...btn} onAdd={handleAddNode} />
          ),
        )}
      </div>
    </TooltipProvider>
  );
};

export const CanvasToolbar = memo(CanvasToolbarComponent);
