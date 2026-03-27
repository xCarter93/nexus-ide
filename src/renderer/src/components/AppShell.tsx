import { type FC, useEffect } from 'react';
import { TitleBar } from './TitleBar';
import { ProjectRail } from './ProjectRail';
import { StatusBar } from './StatusBar';
import { CommandPalette } from './CommandPalette';
import { QuickSwitch } from './QuickSwitch';
import { Canvas } from './canvas/Canvas';
import { IDELayout } from './ide/IDELayout';
import { Toaster } from '@renderer/components/ui/sonner';
import { FileFinder } from './editor/FileFinder';
import { useEditorNodeSync } from '@renderer/hooks/useEditorNodeSync';
import { hydrateAgentSessions } from '@renderer/hooks/useAgent';
import { QueueProcessor } from '@renderer/components/agent/QueueProcessor';
import { useAppStore } from '@renderer/stores';

export const AppShell: FC = () => {
  const activeProjectId = useAppStore((s) => s.activeProjectId);
  const setActiveProject = useAppStore((s) => s.setActiveProject);
  const isIDEMode = activeProjectId !== null;

  // Sync EditorNode on canvas with tab lifecycle
  useEditorNodeSync(activeProjectId);

  // Hydrate agent sessions from SQLite on startup
  useEffect(() => {
    hydrateAgentSessions();
  }, []);

  // Escape returns to canvas from IDE mode (no modifiers, no modal open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.metaKey && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setActiveProject(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setActiveProject]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden">
      <QueueProcessor />
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <ProjectRail />
        {/* Canvas always mounted, hidden when in IDE mode to preserve React Flow state */}
        <div className="flex-1" style={{ display: isIDEMode ? 'none' : 'flex' }}>
          <Canvas />
        </div>
        {/* IDE layout always mounted when project active, hidden with CSS to preserve terminal state */}
        {activeProjectId && (
          <div className="flex-1" style={{ display: isIDEMode ? 'flex' : 'none' }}>
            <IDELayout projectId={activeProjectId} />
          </div>
        )}
      </div>
      <StatusBar />
      <CommandPalette />
      <QuickSwitch />
      <FileFinder />
      <Toaster />
    </div>
  );
};
