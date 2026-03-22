import { type NodeRendererProps } from 'react-arborist';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { FileIcon } from './FileIcon';
import type { FileEntry } from '@nexus-ide/shared';

interface FileTreeNodeProps extends NodeRendererProps<FileEntry> {
  onFileOpen?: (filePath: string, isDoubleClick: boolean) => void;
}

export function FileTreeNode({ node, style, dragHandle, onFileOpen }: FileTreeNodeProps) {
  return (
    <div
      ref={dragHandle}
      style={style}
      className={`flex items-center gap-1 px-1 cursor-pointer rounded-sm text-ide-body
        ${node.isSelected ? 'bg-primary/20 text-foreground' : 'hover:bg-accent'}
      `}
      onClick={(e) => {
        if (node.isInternal) {
          e.stopPropagation();
          node.toggle();
        }
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (node.isInternal) {
          // Double-click on folders toggles open/close, not rename
        } else {
          // Double-click on file: open as persistent tab
          onFileOpen?.(node.data.id, true);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'F2') { e.preventDefault(); node.edit(); }
      }}
      tabIndex={0}
    >
      {node.isInternal ? (
        node.isOpen ? (
          <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0 text-muted-foreground" />
        )
      ) : (
        <span className="w-3 shrink-0" />
      )}

      <FileIcon
        name={node.data.name}
        isDirectory={node.data.isDirectory}
        isOpen={node.isOpen}
      />

      {node.isEditing ? (
        <input
          type="text"
          defaultValue={node.data.name}
          autoFocus
          className="flex-1 bg-transparent border border-primary rounded px-1 text-ide-body outline-none min-w-0"
          onBlur={() => node.reset()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') node.submit(e.currentTarget.value);
            if (e.key === 'Escape') node.reset();
          }}
        />
      ) : (
        <span className="truncate">{node.data.name}</span>
      )}
    </div>
  );
}
