import React, { type FC, useEffect, useCallback } from 'react';
import * as monaco from 'monaco-editor';
import { useAppStore } from '@renderer/stores';
import { EMPTY_SPLIT_GROUPS } from '@renderer/stores/editor.slice';
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@renderer/components/ui/resizable';
import { SplitGroup } from './SplitGroup';
import { UnsavedDialog } from './UnsavedDialog';

interface EditorAreaProps {
  projectId: string;
}

export const EditorArea: FC<EditorAreaProps> = ({ projectId }) => {
  const splitGroups = useAppStore((s) => s.projectSplitGroups[projectId] ?? EMPTY_SPLIT_GROUPS);
  const activeSplitGroupId = useAppStore((s) => s.projectActiveSplitGroupId[projectId] ?? null);
  const pendingTab = useAppStore((s) =>
    s.pendingCloseTabId ? s.tabs[s.pendingCloseTabId] ?? null : null
  );

  const handleSave = useCallback(async () => {
    if (!pendingTab) return;
    const uri = monaco.Uri.file(pendingTab.filePath);
    const model = monaco.editor.getModel(uri);
    if (model) {
      const content = model.getValue();
      await window.nexus.invoke('fs:write-file', pendingTab.filePath, content);
    }
    useAppStore.getState().confirmCloseTab();
  }, [pendingTab]);

  const handleDiscard = useCallback(() => {
    useAppStore.getState().confirmCloseTab();
  }, []);

  const handleCancel = useCallback(() => {
    useAppStore.getState().cancelCloseTab();
  }, []);

  // Keyboard shortcut: Cmd+\ to split right (via main process before-input-event)
  useEffect(() => {
    const unsubscribe = window.nexus.on('shortcut:split-right', () => {
      useAppStore.getState().splitRight(projectId);
    });
    return unsubscribe;
  }, [projectId]);

  // Keyboard shortcut: Cmd+S to save active file (via main process before-input-event)
  useEffect(() => {
    const unsubscribe = window.nexus.on('shortcut:save-file', async () => {
      const state = useAppStore.getState();
      const groups = state.getProjectSplitGroups(projectId);
      const activeGroupId = state.getProjectActiveSplitGroupId(projectId);
      const group = groups.find((g) => g.id === activeGroupId);
      const tab = group?.activeTabId ? state.tabs[group.activeTabId] : null;
      if (!tab) return;

      const uri = monaco.Uri.file(tab.filePath);
      const model = monaco.editor.getModel(uri);
      if (!model) return;

      await window.nexus.invoke('fs:write-file', tab.filePath, model.getValue());
      useAppStore.getState().markDirty(tab.id, false);
    });
    return unsubscribe;
  }, [projectId]);

  const unsavedDialog = (
    <UnsavedDialog
      tab={pendingTab}
      onSave={handleSave}
      onDiscard={handleDiscard}
      onCancel={handleCancel}
    />
  );

  // Empty state
  if (splitGroups.length === 0) {
    return (
      <>
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-2">
          <p className="text-ide-heading font-semibold">No files open</p>
          <p className="text-ide-body">
            Open a file from the sidebar or press{' '}
            <kbd className="px-1.5 py-0.5 bg-card rounded text-xs font-mono">
              Cmd+P
            </kbd>{' '}
            to search.
          </p>
        </div>
        {unsavedDialog}
      </>
    );
  }

  // Single group: no need for ResizablePanelGroup
  if (splitGroups.length === 1) {
    return (
      <>
        <div className="h-full">
          <SplitGroup
            group={splitGroups[0]}
            isActive={true}
            projectId={projectId}
          />
        </div>
        {unsavedDialog}
      </>
    );
  }

  // Multiple groups: horizontal resizable layout
  return (
    <>
      <ResizablePanelGroup orientation="horizontal" className="h-full">
        {splitGroups.map((group, index) => (
          <React.Fragment key={group.id}>
            {index > 0 && <ResizableHandle withHandle />}
            <ResizablePanel minSize="10">
              <SplitGroup
                group={group}
                isActive={group.id === activeSplitGroupId}
                projectId={projectId}
              />
            </ResizablePanel>
          </React.Fragment>
        ))}
      </ResizablePanelGroup>
      {unsavedDialog}
    </>
  );
};
