import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@renderer/components/ui/context-menu';
import type { ReactNode } from 'react';

interface FileContextMenuProps {
  children: ReactNode;
  filePath: string | null;
  isDirectory: boolean;
  onNewFile: () => void;
  onNewFolder: () => void;
  onRename: () => void;
  onDelete: () => void;
  onCopyPath: () => void;
  onRevealInFinder: () => void;
}

export function FileContextMenu({
  children,
  filePath,
  onNewFile,
  onNewFolder,
  onRename,
  onDelete,
  onCopyPath,
  onRevealInFinder,
}: FileContextMenuProps) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-48">
        <ContextMenuItem onSelect={onNewFile}>
          New File
        </ContextMenuItem>
        <ContextMenuItem onSelect={onNewFolder}>
          New Folder
        </ContextMenuItem>
        {filePath && (
          <>
            <ContextMenuItem onSelect={onRename}>
              Rename
              <ContextMenuShortcut>F2</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              onSelect={onDelete}
              className="text-destructive focus:text-destructive"
            >
              Delete
              <ContextMenuShortcut>Del</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem onSelect={onCopyPath}>
              Copy Path
              <ContextMenuShortcut>Cmd+Shift+C</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem onSelect={onRevealInFinder}>
              Reveal in Finder
              <ContextMenuShortcut>Cmd+Shift+R</ContextMenuShortcut>
            </ContextMenuItem>
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
