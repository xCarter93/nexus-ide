import { type FC } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip';

interface NodeTrayProps {
  projectId: string;
}

export const NodeTray: FC<NodeTrayProps> = ({ projectId: _projectId }) => {
  // In future phases, this will read satellite nodes from the canvas store
  // For now, render an empty tray with the [+] add button

  return (
    <TooltipProvider delayDuration={300}>
      <div className="h-11 border-t border-border bg-card flex items-center gap-1 px-2">
        {/* Node items will be populated when terminal/agent/browser nodes exist */}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Add node button */}
        <Tooltip delayDuration={300}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 border border-dashed border-border"
              onClick={() => {
                // Future: open dropdown with Terminal, Agent, Browser options
              }}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="text-ide-label">
            Add terminal, agent, or browser
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};
