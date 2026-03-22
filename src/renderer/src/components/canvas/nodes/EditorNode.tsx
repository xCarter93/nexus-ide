import { type NodeProps } from '@xyflow/react';
import { FileCode } from 'lucide-react';
import { memo } from 'react';
import { BaseNode } from './BaseNode';
import { useAppStore } from '@renderer/stores';

function EditorNodeComponent({ data, selected }: NodeProps) {
  const projectId = String(data.projectId ?? '');

  const tabs = useAppStore((s) =>
    Object.values(s.tabs).filter((t) => t.projectId === projectId)
  );

  const activeGroup = useAppStore((s) =>
    s.splitGroups.find((g) => g.id === s.activeSplitGroupId)
  );

  const activeTab = useAppStore((s) =>
    activeGroup?.activeTabId ? s.tabs[activeGroup.activeTabId] : null
  );

  const activeFilename = activeTab
    ? activeTab.filePath.split('/').pop() ?? null
    : null;

  return (
    <BaseNode
      icon={<FileCode className="h-4 w-4" />}
      title={activeFilename ?? 'Editor'}
      headerColor="oklch(0.65 0.17 240)"
      selected={!!selected}
    >
      <p className="text-[11px] text-muted-foreground">
        {tabs.length} file{tabs.length !== 1 ? 's' : ''} open
        {activeFilename ? ` \u2014 ${activeFilename}` : ''}
      </p>
    </BaseNode>
  );
}

export const EditorNode = memo(EditorNodeComponent);
