import { type FC } from 'react';
import { TitleBar } from './TitleBar';
import { ActivityBar } from './ActivityBar';
import { StatusBar } from './StatusBar';
import { CommandPalette } from './CommandPalette';
import { Canvas } from './canvas/Canvas';
import { Toaster } from '@renderer/components/ui/sonner';

export const AppShell: FC = () => {
  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <ActivityBar />
        <Canvas />
      </div>
      <StatusBar />
      <CommandPalette />
      <Toaster />
    </div>
  );
};
