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
import { DiffReview } from '@renderer/components/agent/DiffReview';
import { GitDiffViewer } from '@renderer/components/git/GitDiffViewer';
import { ConflictResolver } from '@renderer/components/git/ConflictResolver';

interface EditorAreaProps {
  projectId: string;
}

export const EditorArea: FC<EditorAreaProps> = ({ projectId }) => {
  const splitGroups = useAppStore((s) => s.projectSplitGroups[projectId] ?? EMPTY_SPLIT_GROUPS);
  const activeSplitGroupId = useAppStore((s) => s.projectActiveSplitGroupId[projectId] ?? null);
  const pendingTab = useAppStore((s) =>
    s.pendingCloseTabId ? s.tabs[s.pendingCloseTabId] ?? null : null
  );

  // Active diff tabs with their diff data
  const activeDiffTabs = useAppStore((s) => s.activeDiffTabs);
  const agentSessions = useAppStore((s) => s.agentSessions);

  // Git diff/conflict tab state
  const gitDiffTab = useAppStore((s) => s.activeDiffTab);
  const gitConflictTab = useAppStore((s) => s.activeConflictTab);
  const closeGitDiffTab = useAppStore((s) => s.closeGitDiffTab);
  const closeGitConflictTab = useAppStore((s) => s.closeGitConflictTab);

  // Resolve diff data for active diff tabs
  const resolvedDiffs = activeDiffTabs
    .map((dt) => {
      const session = agentSessions[dt.sessionId];
      const diff = session?.pendingDiffs.find((d) => d.id === dt.diffId);
      return diff ? { sessionId: dt.sessionId, diff } : null;
    })
    .filter((d): d is NonNullable<typeof d> => d !== null);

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

  // If there are active diff tabs, render the first diff as a full-panel view
  // (Diffs open as dedicated tabs per UI-SPEC, taking over the editor surface)
  // Agent diffs take priority over git diffs (agent diffs require approval)
  if (resolvedDiffs.length > 0) {
    const activeDiff = resolvedDiffs[0];
    return (
      <>
        <div className="h-full">
          <DiffReview
            key={activeDiff.diff.id}
            sessionId={activeDiff.sessionId}
            diff={activeDiff.diff}
          />
        </div>
        {unsavedDialog}
      </>
    );
  }

  // Git conflict resolver takes priority over git diff viewer
  if (gitConflictTab) {
    return (
      <>
        <div className="h-full">
          <ConflictResolver
            key={gitConflictTab.filePath}
            filePath={gitConflictTab.filePath}
            projectPath={gitConflictTab.projectPath}
            content={gitConflictTab.content}
            onResolved={() => {
              closeGitConflictTab();
              // Refresh git status after resolution
              useAppStore.getState().refreshGitStatus(gitConflictTab.projectPath);
            }}
            onClose={closeGitConflictTab}
          />
        </div>
        {unsavedDialog}
      </>
    );
  }

  // Git diff viewer (preview tab -- replaced by next click)
  if (gitDiffTab) {
    return (
      <>
        <div className="h-full">
          <GitDiffViewer
            key={gitDiffTab.filePath}
            diffTab={gitDiffTab}
            onClose={closeGitDiffTab}
          />
        </div>
        {unsavedDialog}
      </>
    );
  }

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
