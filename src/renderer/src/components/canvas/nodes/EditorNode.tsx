import { type NodeProps, Handle, Position } from '@xyflow/react';
import { FileCode } from 'lucide-react';
import { memo } from 'react';
import { useAppStore } from '@renderer/stores';

function EditorNodeComponent({ data, selected }: NodeProps) {
  const projectId = String(data.projectId ?? '');

  const tabCount = useAppStore(
    (s) => Object.values(s.tabs).filter((t) => t.projectId === projectId).length
  );

  const activeFilename = useAppStore((s) => {
    const groups = s.projectSplitGroups[projectId];
    if (!groups) return null;
    const activeGroupId = s.projectActiveSplitGroupId[projectId] ?? null;
    const group = groups.find((g) => g.id === activeGroupId);
    const tab = group?.activeTabId ? s.tabs[group.activeTabId] : null;
    return tab ? tab.filePath.split('/').pop() ?? null : null;
  });

  return (
    <div
      className={`w-[200px] h-[80px] rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${
        selected ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.45_0.085_224.283_/_25%)]' : ''
      }`}
    >
      {/* Header - 36px blue */}
      <div
        className="h-9 flex items-center gap-2 px-3 shrink-0"
        style={{ background: 'oklch(0.65 0.17 240)' }}
      >
        <FileCode className="h-3.5 w-3.5 shrink-0 text-white" />
        <span className="text-ide-heading text-white truncate flex-1">
          {activeFilename ?? 'Editor'}
        </span>
      </div>

      {/* Body - 44px */}
      <div className="bg-card px-3 py-2 flex-1 flex items-center gap-2">
        <span className="text-ide-label text-muted-foreground">
          {tabCount} file{tabCount !== 1 ? 's' : ''} open
        </span>
      </div>

      {/* 4 handles matching ProjectCard */}
      <Handle type="target" position={Position.Top} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Bottom} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="target" position={Position.Left} id="left-target" className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Right} id="right-source" className="!bg-muted-foreground !border-none !w-2 !h-2" />
    </div>
  );
}

export const EditorNode = memo(EditorNodeComponent);
