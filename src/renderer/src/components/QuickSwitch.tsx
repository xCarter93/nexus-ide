import { type FC, useState, useEffect, useCallback } from 'react';
import {
  CommandDialog,
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from '@renderer/components/ui/command';
import { FolderOpen } from 'lucide-react';
import { useAppStore } from '@renderer/stores';

export const QuickSwitch: FC = () => {
  const [open, setOpen] = useState(false);
  const openProjects = useAppStore((s) => s.openProjects);
  const activeProjectId = useAppStore((s) => s.activeProjectId);
  const setActiveProject = useAppStore((s) => s.setActiveProject);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && e.metaKey && !e.shiftKey) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const switchTo = useCallback(
    (projectId: string) => {
      setOpen(false);
      setActiveProject(projectId);
    },
    [setActiveProject],
  );

  const returnToCanvas = useCallback(() => {
    setOpen(false);
    setActiveProject(null);
  }, [setActiveProject]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <Command>
        <CommandInput placeholder="Switch project..." />
        <CommandList>
          <CommandEmpty>No projects found.</CommandEmpty>
          <CommandGroup heading="Open Projects">
            {openProjects.map((project) => (
              <CommandItem
                key={project.id}
                onSelect={() => switchTo(project.id)}
                className="flex items-center gap-3"
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="text-ide-body">{project.name}</span>
                <span className="text-ide-label text-muted-foreground truncate flex-1 text-right">
                  {project.rootPath.replace(/^\/Users\/[^/]+/, '~')}
                </span>
                {project.id === activeProjectId && (
                  <span className="text-ide-label text-primary">active</span>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
          {activeProjectId !== null && (
            <CommandGroup heading="Navigation">
              <CommandItem onSelect={returnToCanvas}>Return to Canvas</CommandItem>
            </CommandGroup>
          )}
        </CommandList>
      </Command>
    </CommandDialog>
  );
};
