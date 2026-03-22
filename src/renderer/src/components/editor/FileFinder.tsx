import { type FC, useState, useEffect, useMemo, useCallback } from 'react';
import { Fzf } from 'fzf';
import {
  CommandDialog,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandItem,
} from '@renderer/components/ui/command';
import { FileIcon } from 'lucide-react';
import { useAppStore } from '@renderer/stores';
import { detectLanguage } from '@renderer/lib/language-detect';
import type { FileEntry } from '@nexus-ide/shared';

/**
 * Recursively flatten a FileEntry tree into an array of file paths.
 */
function flattenTree(entries: FileEntry[]): string[] {
  const paths: string[] = [];
  const walk = (items: FileEntry[]): void => {
    for (const item of items) {
      if (item.isDirectory) {
        if (item.children) walk(item.children);
      } else {
        paths.push(item.id); // id is the absolute path
      }
    }
  };
  walk(entries);
  return paths;
}

const EMPTY_TREE: FileEntry[] = [];

export const FileFinder: FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const activeProjectId = useAppStore((s) => s.activeProjectId);
  const treeData = useAppStore((s) =>
    activeProjectId ? s.treeData[activeProjectId] ?? EMPTY_TREE : EMPTY_TREE
  );
  const projectRootPath = useAppStore((s) => {
    if (!activeProjectId) return '';
    const project = s.openProjects.find((p) => p.id === activeProjectId);
    return project?.rootPath ?? '';
  });

  // Listen for Cmd+P to toggle finder
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'p' && e.metaKey && !e.shiftKey) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Reset query when dialog opens
  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  // Flatten file tree into paths
  const filePaths = useMemo(() => flattenTree(treeData), [treeData]);

  // Create fzf instance
  const fzf = useMemo(() => new Fzf(filePaths), [filePaths]);

  // Compute results
  const results = useMemo(() => {
    if (!query) return filePaths.slice(0, 20).map((item) => ({ item }));
    return fzf.find(query).slice(0, 20);
  }, [fzf, query, filePaths]);

  const handleSelect = useCallback(
    (filePath: string) => {
      if (!activeProjectId) return;
      useAppStore.getState().openTab({
        filePath,
        language: detectLanguage(filePath),
        projectId: activeProjectId,
        isPreview: false,
      });
      setOpen(false);
    },
    [activeProjectId]
  );

  const basename = (path: string): string => path.split('/').pop() ?? path;

  const relativePath = (path: string): string => {
    if (projectRootPath && path.startsWith(projectRootPath)) {
      return path.slice(projectRootPath.length + 1);
    }
    return path;
  };

  // Only render when there's an active project
  if (!activeProjectId) return null;

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="File Finder"
      description="Search files by name..."
      className="max-w-[500px] max-h-[400px]"
    >
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search files by name..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>No files found.</CommandEmpty>
          {results.map((result) => (
            <CommandItem
              key={result.item}
              value={result.item}
              onSelect={() => handleSelect(result.item)}
              className="h-[36px]"
            >
              <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="text-[13px] text-foreground">{basename(result.item)}</span>
              <span className="text-[11px] text-muted-foreground ml-auto truncate max-w-[250px]">
                {relativePath(result.item)}
              </span>
            </CommandItem>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
};
