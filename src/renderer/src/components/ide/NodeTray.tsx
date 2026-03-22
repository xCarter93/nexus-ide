import { type FC, useCallback } from 'react';
import { FileCode, Plus } from 'lucide-react';
import * as monaco from 'monaco-editor';
import { Button } from '@renderer/components/ui/button';
import { TooltipProvider, Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip';
import { useAppStore } from '@renderer/stores';

interface NodeTrayProps {
  projectId: string;
}

export const NodeTray: FC<NodeTrayProps> = ({ projectId }) => {
  const tabCount = useAppStore(
    (s) => Object.values(s.tabs).filter((t) => t.projectId === projectId).length
  );

  const activeFilename = useAppStore((s) => {
    const groups = s.projectSplitGroups[projectId];
    if (!groups) return null;
    const activeGroupId = s.projectActiveSplitGroupId[projectId] ?? null;
    const group = groups.find((g) => g.id === activeGroupId);
    const tab = group?.activeTabId ? s.tabs[group.activeTabId] : null;
    return tab ? tab.filePath.split('/').pop() ?? null : null;
  });

  const handleEditorChipClick = useCallback(() => {
    const editors = monaco.editor.getEditors();
    if (editors.length > 0) {
      editors[0].focus();
    }
  }, []);

  return (
    <TooltipProvider delayDuration={300}>
      <div className="h-11 border-t border-border bg-card flex items-center gap-1 px-2">
        {/* Editor chip -- visible when files are open */}
        {tabCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleEditorChipClick}
            className="h-7 px-2 gap-1.5 text-ide-label"
          >
            <FileCode className="h-3.5 w-3.5 text-[oklch(0.65_0.17_240)]" />
            <span>Editor: {tabCount} file{tabCount !== 1 ? 's' : ''}</span>
            {activeFilename && (
              <span className="text-muted-foreground">&mdash; {activeFilename}</span>
            )}
          </Button>
        )}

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
