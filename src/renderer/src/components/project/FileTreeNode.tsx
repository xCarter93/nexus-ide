import { useMemo } from 'react';
import { type NodeRendererProps } from 'react-arborist';
import { ChevronRight, ChevronDown } from 'lucide-react';
import { FileIcon } from './FileIcon';
import { useAppStore } from '@renderer/stores';
import type { FileEntry, GitFileStatus } from '@nexus-ide/shared';

const GIT_STATUS_COLORS: Record<GitFileStatus, string> = {
  modified: 'text-yellow-400',
  added: 'text-green-400',
  deleted: 'text-red-400',
  untracked: 'text-green-600',
  renamed: 'text-blue-400',
  conflict: 'text-red-500',
  ignored: 'text-muted-foreground/50',
};

const GIT_STATUS_BADGE: Record<GitFileStatus, string> = {
  modified: 'M',
  added: 'A',
  deleted: 'D',
  untracked: '?',
  renamed: 'R',
  conflict: '!',
  ignored: '',
};

interface FileTreeNodeProps extends NodeRendererProps<FileEntry> {
  onFileOpen?: (filePath: string, isDoubleClick: boolean) => void;
  rootPath: string;
}

export function FileTreeNode({ node, style, dragHandle, onFileOpen, rootPath }: FileTreeNodeProps) {
  const gitStatus = useAppStore((s) => s.gitStatus[rootPath]);

  const fileGitStatus = useMemo(() => {
    if (!gitStatus) return null;
    const map = new Map<string, GitFileStatus>();
    for (const f of [...gitStatus.staged, ...gitStatus.unstaged]) {
      map.set(f.path, f.status);
    }
    return map;
  }, [gitStatus]);

  const relativePath = node.data.id.startsWith(rootPath)
    ? node.data.id.slice(rootPath.length + 1)
    : node.data.id;
  const nodeGitStatus = fileGitStatus?.get(relativePath) ?? null;

  const folderHasChanges = node.isInternal && fileGitStatus
    ? Array.from(fileGitStatus.keys()).some((p) => p.startsWith(relativePath + '/'))
    : false;
  const folderStrongestStatus: GitFileStatus | null = folderHasChanges
    ? (Array.from(fileGitStatus!.entries())
        .filter(([p]) => p.startsWith(relativePath + '/'))
        .map(([, s]) => s)
        .includes('conflict') ? 'conflict'
        : Array.from(fileGitStatus!.entries())
            .filter(([p]) => p.startsWith(relativePath + '/'))
            .map(([, s]) => s)[0] ?? null)
    : null;

  const effectiveStatus = nodeGitStatus ?? folderStrongestStatus;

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
        <>
          <span className={`truncate ${effectiveStatus ? GIT_STATUS_COLORS[effectiveStatus] : ''}`}>
            {node.data.name}
          </span>
          {nodeGitStatus && GIT_STATUS_BADGE[nodeGitStatus] && (
            <span className={`ml-auto shrink-0 text-[10px] font-mono ${GIT_STATUS_COLORS[nodeGitStatus]}`}>
              {GIT_STATUS_BADGE[nodeGitStatus]}
            </span>
          )}
        </>
      )}
    </div>
  );
}
