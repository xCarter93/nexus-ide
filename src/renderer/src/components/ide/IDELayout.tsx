import { type FC, useEffect, useRef } from 'react';
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@renderer/components/ui/resizable';
import { useAppStore } from '@renderer/stores';
import { IDESidebar } from './IDESidebar';
import { NodeTray } from './NodeTray';
import { EditorArea } from '@renderer/components/editor/EditorArea';

interface IDELayoutProps {
  projectId: string;
}

export const IDELayout: FC<IDELayoutProps> = ({ projectId }) => {
  const previousProjectIdRef = useRef<string | null>(null);

  // Fresh start: clear tabs on initial mount for this project
  useEffect(() => {
    useAppStore.getState().closeAllTabs(projectId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clear previous project tabs on project switch
  useEffect(() => {
    if (previousProjectIdRef.current && previousProjectIdRef.current !== projectId) {
      useAppStore.getState().closeAllTabs(previousProjectIdRef.current);
    }
    previousProjectIdRef.current = projectId;
  }, [projectId]);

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
          <EditorArea projectId={projectId} />
        </ResizablePanel>
      </ResizablePanelGroup>
      <NodeTray projectId={projectId} />
    </div>
  );
};
