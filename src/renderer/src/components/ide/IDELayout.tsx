import { type FC, useEffect } from 'react';
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@renderer/components/ui/resizable';
import { useAppStore } from '@renderer/stores';
import { IDESidebar } from './IDESidebar';
import { AgentSidebar } from './AgentSidebar';
import { NodeTray } from './NodeTray';
import { EditorArea } from '@renderer/components/editor/EditorArea';
import { TerminalPanel } from '@renderer/components/terminal/TerminalPanel';
import { WorktreeMerge } from '@renderer/components/agent/WorktreeMerge';

interface IDELayoutProps {
  projectId: string;
}

export const IDELayout: FC<IDELayoutProps> = ({ projectId }) => {
  const terminalPanelVisible = useAppStore((s) => s.terminalPanelVisible);
  const agentSidebarVisible = useAppStore((s) => s.agentSidebarVisible);

  // Cmd+Shift+A toggle agent sidebar
  useEffect(() => {
    const off = window.nexus.on('shortcut:toggle-agent-sidebar', () => {
      const store = useAppStore.getState();
      store.setAgentSidebarVisible(!store.agentSidebarVisible);
    });
    return off;
  }, []);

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
        <ResizablePanel defaultSize={agentSidebarVisible ? '45' : '75'}>
          <ResizablePanelGroup
            orientation="vertical"
          >
            <ResizablePanel
              defaultSize={terminalPanelVisible ? '70' : '100'}
              minSize="20"
            >
              <EditorArea projectId={projectId} />
            </ResizablePanel>
            {terminalPanelVisible && (
              <>
                <ResizableHandle withHandle />
                <ResizablePanel defaultSize="30" minSize="10" maxSize="80">
                  <TerminalPanel projectId={projectId} />
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        </ResizablePanel>
        {agentSidebarVisible && (
          <>
            <ResizableHandle withHandle />
            <ResizablePanel defaultSize="30" minSize="20" maxSize="50">
              <AgentSidebar projectId={projectId} />
            </ResizablePanel>
          </>
        )}
      </ResizablePanelGroup>
      <NodeTray projectId={projectId} />
      <WorktreeMerge />
    </div>
  );
};
