import { type FC, useState, useCallback, type DragEvent } from 'react';
import { cn } from '@renderer/lib/utils';
import { useAppStore } from '@renderer/stores';
import type { SplitGroup as SplitGroupType } from '@renderer/stores/editor.slice';
import { TabBar } from './TabBar';
import { MonacoEditor } from './MonacoEditor';

interface SplitGroupProps {
  group: SplitGroupType;
  isActive: boolean;
  projectId: string;
}

export const SplitGroup: FC<SplitGroupProps> = ({ group, isActive, projectId }) => {
  const activeTab = useAppStore((s) =>
    group.activeTabId ? s.tabs[group.activeTabId] : null
  );
  const [edgeDrop, setEdgeDrop] = useState<'left' | 'right' | null>(null);

  const handleClick = useCallback(() => {
    useAppStore.getState().setActiveSplitGroup(projectId, group.id);
  }, [projectId, group.id]);

  const handleDragOver = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const edgeThreshold = 40;

      if (x < edgeThreshold) {
        setEdgeDrop('left');
      } else if (x > rect.width - edgeThreshold) {
        setEdgeDrop('right');
      } else {
        setEdgeDrop(null);
      }
    },
    []
  );

  const handleDrop = useCallback(
    (e: DragEvent) => {
      if (!edgeDrop) return; // Let TabBar handle non-edge drops

      e.preventDefault();
      e.stopPropagation();
      setEdgeDrop(null);

      const raw = e.dataTransfer.getData('application/nexus-tab');
      if (!raw) return;

      try {
        const { tabId } = JSON.parse(raw) as { tabId: string };
        const state = useAppStore.getState();

        // Only create new split if under the 4-group limit
        const groups = state.getProjectSplitGroups(projectId);
        if (groups.length >= 4) return;

        // Create a new split group then move the tab into it
        state.splitRight(projectId);
        const newState = useAppStore.getState();
        const newGroups = newState.getProjectSplitGroups(projectId);
        const newGroup = newGroups.find(
          (g) => !groups.some((og) => og.id === g.id)
        );
        if (newGroup) {
          useAppStore.getState().moveTab(tabId, newGroup.id);
        }
      } catch {
        // Invalid drag data
      }
    },
    [edgeDrop, projectId]
  );

  const handleDragLeave = useCallback(() => {
    setEdgeDrop(null);
  }, []);

  return (
    <div
      className={cn(
        'flex flex-col h-full relative',
        isActive && 'ring-1 ring-primary'
      )}
      onClick={handleClick}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragLeave={handleDragLeave}
    >
      <TabBar
        groupId={group.id}
        tabIds={group.tabIds}
        activeTabId={group.activeTabId}
        projectId={projectId}
      />

      <div className="flex-1 overflow-hidden">
        {activeTab ? (
          <MonacoEditor
            key={activeTab.id}
            filePath={activeTab.filePath}
            language={activeTab.language}
            tabId={activeTab.id}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-muted-foreground text-ide-body">
            No file selected
          </div>
        )}
      </div>

      {/* Edge drop zone overlays */}
      {edgeDrop === 'left' && (
        <div className="absolute inset-y-0 left-0 w-1/2 bg-primary/20 pointer-events-none z-10" />
      )}
      {edgeDrop === 'right' && (
        <div className="absolute inset-y-0 right-0 w-1/2 bg-primary/20 pointer-events-none z-10" />
      )}
    </div>
  );
};
