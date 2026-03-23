import { type FC, useState, useEffect, useCallback } from 'react';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@renderer/components/ui/command';
import { useAppStore } from '@renderer/stores';

interface CommandDef {
  id: string;
  label: string;
  action: () => void;
}

const commands: CommandDef[] = [
  {
    id: 'open-folder',
    label: 'Open Folder',
    action: async () => {
      const folderPath = await window.nexus.invoke('fs:open-folder-dialog');
      if (folderPath) {
        // Dispatch a custom event that CanvasToolbar or Canvas can listen to
        window.dispatchEvent(new CustomEvent('nexus:open-project', { detail: { folderPath } }));
      }
    },
  },
  {
    id: 'toggle-devtools',
    label: 'Toggle Developer Tools',
    action: () => {
      // DevTools toggle via keyboard shortcut -- Electron handles Cmd+Option+I natively.
      // A dedicated IPC channel (devtools:toggle) can be added in a future phase.
    },
  },
  {
    id: 'reload-window',
    label: 'Reload Window',
    action: () => {
      window.location.reload();
    },
  },
  {
    id: 'switch-project',
    label: 'Switch Project',
    action: () => {
      // Trigger QuickSwitch overlay by dispatching Cmd+K
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'k', metaKey: true }),
      );
    },
  },
  {
    id: 'return-to-canvas',
    label: 'Return to Canvas',
    action: () => {
      useAppStore.getState().setActiveProject(null);
    },
  },
  {
    id: 'new-terminal',
    label: 'New Terminal',
    action: () => {
      const store = useAppStore.getState();
      const activeProjectId = store.activeProjectId;
      if (!activeProjectId) return;
      const project = store.openProjects.find((p) => p.id === activeProjectId);
      const cwd = project?.rootPath ?? '/';
      const sessionId = store.createTerminalSession(activeProjectId, cwd);
      store.addNode('terminal', { x: 100 + Math.random() * 200, y: 100 + Math.random() * 200 }, { sessionId, label: store.sessions[sessionId]?.title ?? 'Terminal' });
      store.setTerminalPanelVisible(true);
    },
  },
  {
    id: 'toggle-terminal',
    label: 'Toggle Terminal Panel',
    action: () => {
      useAppStore.getState().toggleTerminalPanel();
    },
  },
];

export const CommandPalette: FC = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'p' && e.metaKey && e.shiftKey) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const runCommand = useCallback((command: CommandDef) => {
    setOpen(false);
    command.action();
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <Command>
        <CommandInput placeholder="Type a command..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="General">
            {commands.map((cmd) => (
              <CommandItem key={cmd.id} onSelect={() => runCommand(cmd)}>
                {cmd.label}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
};
