import { type FC } from 'react';
import { TitleBar } from './TitleBar';
import { ActivityBar } from './ActivityBar';
import { StatusBar } from './StatusBar';
import { CommandPalette } from './CommandPalette';
import { Canvas } from './canvas/Canvas';
import { IDELayout } from './ide/IDELayout';
import { Toaster } from '@renderer/components/ui/sonner';
import { useAppStore } from '@renderer/stores';

export const AppShell: FC = () => {
  const activeProjectId = useAppStore((s) => s.activeProjectId);
  const isIDEMode = activeProjectId !== null;

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <ActivityBar />
        {/* Canvas always mounted, hidden when in IDE mode to preserve React Flow state */}
        <div className="flex-1" style={{ display: isIDEMode ? 'none' : 'flex' }}>
          <Canvas />
        </div>
        {/* IDE layout only rendered when active */}
        {isIDEMode && <IDELayout projectId={activeProjectId} />}
      </div>
      <StatusBar />
      <CommandPalette />
      <Toaster />
    </div>
  );
};
