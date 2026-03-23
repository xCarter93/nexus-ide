import { type FC, useCallback, useMemo } from 'react';
import { FileCode, Plus, Terminal } from 'lucide-react';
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

  const allSessions = useAppStore((s) => s.sessions);
  const terminalSessionCount = useMemo(
    () => Object.values(allSessions).filter((t) => t.projectId === projectId).length,
    [allSessions, projectId],
  );

  const activeTerminalTitle = useAppStore((s) => {
    const id = s.activeSessionId;
    return id && s.sessions[id]?.projectId === projectId ? s.sessions[id].title : null;
  });

  const handleEditorChipClick = useCallback(() => {
    const editors = monaco.editor.getEditors();
    if (editors.length > 0) {
      editors[0].focus();
    }
  }, []);

  const handleTerminalChipClick = useCallback(() => {
    useAppStore.getState().setTerminalPanelVisible(true);
  }, []);

  const handlePlusClick = useCallback(() => {
    const store = useAppStore.getState();
    const project = store.openProjects.find((p) => p.id === projectId);
    const cwd = project?.rootPath ?? '/';
    const sessionId = store.createTerminalSession(projectId, cwd);
    store.addNode('terminal', { x: 100 + Math.random() * 200, y: 100 + Math.random() * 200 }, { sessionId, label: store.sessions[sessionId]?.title ?? 'Terminal' });
    store.setTerminalPanelVisible(true);
  }, [projectId]);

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

        {/* Terminal chip -- visible when terminal sessions exist */}
        {terminalSessionCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleTerminalChipClick}
            className="h-7 px-2 gap-1.5 text-ide-label"
          >
            <Terminal className="h-3.5 w-3.5 text-[oklch(0.65_0.17_55)]" />
            <span>Terminal: {terminalSessionCount} session{terminalSessionCount !== 1 ? 's' : ''}</span>
            {activeTerminalTitle && (
              <span className="text-muted-foreground">&mdash; {activeTerminalTitle}</span>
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
              onClick={handlePlusClick}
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
