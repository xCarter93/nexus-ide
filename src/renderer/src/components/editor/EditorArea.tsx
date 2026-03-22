import { type FC, useEffect } from 'react';
import { useAppStore } from '@renderer/stores';
import {
  ResizablePanelGroup,
  ResizablePanel,
  ResizableHandle,
} from '@renderer/components/ui/resizable';
import { SplitGroup } from './SplitGroup';

interface EditorAreaProps {
  projectId: string;
}

export const EditorArea: FC<EditorAreaProps> = ({ projectId: _projectId }) => {
  const splitGroups = useAppStore((s) => s.splitGroups);
  const activeSplitGroupId = useAppStore((s) => s.activeSplitGroupId);

  // Keyboard shortcut: Cmd+\ to split right
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      if (e.metaKey && e.key === '\\') {
        e.preventDefault();
        useAppStore.getState().splitRight();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Empty state
  if (splitGroups.length === 0) {
    return (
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
    );
  }

  // Single group: no need for ResizablePanelGroup
  if (splitGroups.length === 1) {
    return (
      <div className="h-full">
        <SplitGroup
          group={splitGroups[0]}
          isActive={true}
        />
      </div>
    );
  }

  // Multiple groups: horizontal resizable layout
  return (
    <ResizablePanelGroup orientation="horizontal" className="h-full">
      {splitGroups.map((group, index) => (
        <div key={group.id} className="contents">
          {index > 0 && <ResizableHandle withHandle />}
          <ResizablePanel minSize="10">
            <SplitGroup
              group={group}
              isActive={group.id === activeSplitGroupId}
            />
          </ResizablePanel>
        </div>
      ))}
    </ResizablePanelGroup>
  );
};
