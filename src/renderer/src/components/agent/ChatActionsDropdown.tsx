/**
 * ChatActionsDropdown -- 3-dot menu for chat-level actions.
 *
 * Actions: Clear conversation, Plan mode (toggle), Switch model, View context.
 * Positioned left of the input area in AgentInput.
 */
import { MoreHorizontal, Trash2, ListChecks, Cpu, Link } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@renderer/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@renderer/components/ui/dropdown-menu';
import { useAppStore } from '@renderer/stores';

interface ChatActionsDropdownProps {
  sessionId: string;
  onOpenModelPicker?: () => void;
}

export function ChatActionsDropdown({ sessionId, onOpenModelPicker }: ChatActionsDropdownProps) {
  const session = useAppStore((s) => s.agentSessions[sessionId]);
  const removeAgentSession = useAppStore((s) => s.removeAgentSession);
  const createAgentSession = useAppStore((s) => s.createAgentSession);
  const setSidebarActiveAgentId = useAppStore((s) => s.setSidebarActiveAgentId);

  if (!session) return null;

  const handleClear = () => {
    const { providerId, modelId, systemPrompt, projectId } = session;
    removeAgentSession(sessionId);
    const newId = createAgentSession({ providerId, modelId, systemPrompt, projectId });
    setSidebarActiveAgentId(newId);
    toast.success('Conversation cleared');
  };

  const handlePlanMode = () => {
    // Plan mode is a placeholder toggle for now (Plan 05 implements full behavior)
    toast.info('Plan mode toggled (coming soon)');
  };

  const handleSwitchModel = () => {
    if (onOpenModelPicker) {
      onOpenModelPicker();
    } else {
      toast.info('Model picker not available');
    }
  };

  const handleViewContext = () => {
    const count = session.connectedNodes?.length ?? 0;
    toast.info(`${count} connected node${count !== 1 ? 's' : ''}`);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0 text-muted-foreground"
          aria-label="Chat actions"
        >
          <MoreHorizontal className="size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[200px]">
        <DropdownMenuItem onClick={handleClear} className="h-8 gap-2 text-xs">
          <Trash2 className="size-3.5" />
          Clear conversation
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handlePlanMode} className="h-8 gap-2 text-xs">
          <ListChecks className="size-3.5" />
          Plan mode
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSwitchModel} className="h-8 gap-2 text-xs">
          <Cpu className="size-3.5" />
          Switch model
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleViewContext} className="h-8 gap-2 text-xs">
          <Link className="size-3.5" />
          View context
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
