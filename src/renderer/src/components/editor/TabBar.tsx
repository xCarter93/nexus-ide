import React, { type FC, useState, useRef, type DragEvent, type WheelEvent, useCallback } from 'react';
import { useAppStore } from '@renderer/stores';
import { Tab } from './Tab';
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from '@renderer/components/ui/context-menu';

interface TabBarProps {
  groupId: string;
  tabIds: string[];
  activeTabId: string | null;
  projectId: string;
}

export const TabBar: FC<TabBarProps> = ({ groupId, tabIds, activeTabId, projectId }) => {
  const tabs = useAppStore((s) => s.tabs);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleActivate = useCallback(
    (tabId: string) => {
      useAppStore.getState().setActiveTab(tabId);
      useAppStore.getState().setActiveSplitGroup(projectId, groupId);
    },
    [projectId, groupId]
  );

  const handleClose = useCallback((tabId: string) => {
    useAppStore.getState().requestCloseTab(tabId);
  }, []);

  const handlePromote = useCallback((tabId: string) => {
    useAppStore.getState().promotePreview(tabId);
  }, []);

  const handleHorizontalScroll = (e: WheelEvent): void => {
    e.currentTarget.scrollLeft += e.deltaY;
  };

  const getDropIndex = (e: DragEvent): number => {
    const container = containerRef.current;
    if (!container) return tabIds.length;

    const children = Array.from(container.querySelectorAll('[role="tab"]'));

    for (let i = 0; i < children.length; i++) {
      const rect = children[i].getBoundingClientRect();
      const midX = rect.left + rect.width / 2;
      if (e.clientX < midX) return i;
    }

    return children.length;
  };

  const handleDragOver = (e: DragEvent): void => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const idx = getDropIndex(e);
    setDragOverIndex(idx);
  };

  const handleDrop = (e: DragEvent): void => {
    e.preventDefault();
    setDragOverIndex(null);

    const raw = e.dataTransfer.getData('application/nexus-tab');
    if (!raw) return;

    try {
      const { tabId, sourceGroupId, sourceIndex } = JSON.parse(raw) as {
        tabId: string;
        sourceGroupId: string;
        sourceIndex: number;
      };

      const targetIndex = getDropIndex(e);

      if (sourceGroupId === groupId) {
        // Same group: reorder
        useAppStore.getState().reorderTab(projectId, groupId, sourceIndex, targetIndex);
      } else {
        // Cross-group: move tab
        useAppStore.getState().moveTab(tabId, groupId, targetIndex);
      }
    } catch {
      // Invalid drag data -- ignore
    }
  };

  const handleDragLeave = (): void => {
    setDragOverIndex(null);
  };

  return (
    <div
      ref={containerRef}
      className="flex items-center h-[36px] bg-card border-b border-border overflow-x-auto [&::-webkit-scrollbar]:hidden"
      onWheel={handleHorizontalScroll}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragLeave={handleDragLeave}
      role="tablist"
    >
      {tabIds.flatMap((id, index) => {
        const tab = tabs[id];
        if (!tab) return [];

        const elements: React.ReactNode[] = [];

        if (dragOverIndex === index) {
          elements.push(
            <div key={`indicator-${id}`} className="w-0.5 h-6 bg-primary shrink-0" />
          );
        }

        elements.push(
          <ContextMenu key={id}>
            <ContextMenuTrigger asChild>
              <Tab
                tab={tab}
                isActive={id === activeTabId}
                groupId={groupId}
                index={index}
                onActivate={() => handleActivate(id)}
                onClose={() => handleClose(id)}
                onDoubleClick={() => handlePromote(id)}
              />
            </ContextMenuTrigger>
            <ContextMenuContent>
              <ContextMenuItem onSelect={() => useAppStore.getState().requestCloseTab(id)}>
                Close
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => useAppStore.getState().closeOtherTabs(id)}>
                Close Others
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => useAppStore.getState().closeSavedTabs(groupId)}>
                Close Saved
              </ContextMenuItem>
              <ContextMenuItem onSelect={() => useAppStore.getState().closeAllTabs()}>
                Close All
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );

        return elements;
      })}
      {dragOverIndex === tabIds.length && (
        <div className="w-0.5 h-6 bg-primary shrink-0" />
      )}
    </div>
  );
};
