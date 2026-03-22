import { type FC } from 'react';
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@renderer/components/ui/resizable';
import { IDESidebar } from './IDESidebar';
import { NodeTray } from './NodeTray';

interface IDELayoutProps {
  projectId: string;
}

export const IDELayout: FC<IDELayoutProps> = ({ projectId }) => {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <ResizablePanelGroup orientation="horizontal" className="flex-1">
        <ResizablePanel
          defaultSize="25"
          minSize="15"
          maxSize="50"
          className="bg-sidebar"
        >
          <IDESidebar projectId={projectId} />
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize="75">
          {/* Editor placeholder until Phase 4 */}
          <div className="flex items-center justify-center h-full text-muted-foreground text-ide-body">
            Open a file from the sidebar to begin editing.
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
      <NodeTray projectId={projectId} />
    </div>
  );
};
