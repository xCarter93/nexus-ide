import {
  Eye, Terminal, Search, FolderSearch,
  Pencil, FilePlus, FileX, FolderPlus, Globe,
  Wrench, type LucideIcon,
} from 'lucide-react';

export type ToolVariant = 'simple' | 'collapsible';

export interface ToolMeta {
  icon: LucideIcon;
  title: (args: Record<string, unknown>, status: 'pending' | 'running' | 'done' | 'error') => string;
  subtitle: (args: Record<string, unknown>) => string;
  variant: ToolVariant;
  isExploring: boolean;
}

const extractFilename = (args: Record<string, unknown>): string => {
  const fp = (args.file_path ?? args.filePath ?? args.path ?? '') as string;
  return fp.split('/').pop() || fp;
};

const truncate = (str: string, max: number): string =>
  str.length > max ? str.slice(0, max - 3) + '...' : str;

export const AgentToolRegistry: Record<string, ToolMeta> = {
  read_file: {
    icon: Eye,
    title: (_args, status) => status === 'done' ? 'Read' : 'Reading',
    subtitle: (args) => extractFilename(args),
    variant: 'simple',
    isExploring: true,
  },
  list_files: {
    icon: FolderSearch,
    title: (_args, status) => status === 'done' ? 'Listed files' : 'Listing files',
    subtitle: (args) => (args.path as string) || '.',
    variant: 'simple',
    isExploring: true,
  },
  search_files: {
    icon: Search,
    title: (_args, status) => status === 'done' ? 'Searched' : 'Searching',
    subtitle: (args) => truncate((args.pattern ?? args.query ?? '') as string, 40),
    variant: 'simple',
    isExploring: true,
  },
  grep: {
    icon: Search,
    title: (_args, status) => status === 'done' ? 'Searched' : 'Searching',
    subtitle: (args) => truncate((args.pattern ?? '') as string, 40),
    variant: 'simple',
    isExploring: true,
  },
  glob: {
    icon: FolderSearch,
    title: (_args, status) => status === 'done' ? 'Found files' : 'Finding files',
    subtitle: (args) => truncate((args.pattern ?? '') as string, 40),
    variant: 'simple',
    isExploring: true,
  },
  write_file: {
    icon: FilePlus,
    title: (_args, status) => status === 'done' ? 'Wrote' : 'Writing',
    subtitle: (args) => extractFilename(args),
    variant: 'simple',
    isExploring: false,
  },
  edit_file: {
    icon: Pencil,
    title: (_args, status) => status === 'done' ? 'Edited' : 'Editing',
    subtitle: (args) => extractFilename(args),
    variant: 'simple',
    isExploring: false,
  },
  create_file: {
    icon: FilePlus,
    title: (_args, status) => status === 'done' ? 'Created' : 'Creating',
    subtitle: (args) => extractFilename(args),
    variant: 'simple',
    isExploring: false,
  },
  delete_file: {
    icon: FileX,
    title: (_args, status) => status === 'done' ? 'Deleted' : 'Deleting',
    subtitle: (args) => extractFilename(args),
    variant: 'simple',
    isExploring: false,
  },
  create_directory: {
    icon: FolderPlus,
    title: (_args, status) => status === 'done' ? 'Created directory' : 'Creating directory',
    subtitle: (args) => (args.path as string)?.split('/').pop() || '',
    variant: 'simple',
    isExploring: false,
  },
  execute_command: {
    icon: Terminal,
    title: (_args, status) => status === 'done' ? 'Ran command' : 'Running command',
    subtitle: (args) => truncate((args.command ?? '') as string, 50),
    variant: 'collapsible',
    isExploring: false,
  },
  browser_navigate: {
    icon: Globe,
    title: (_args, status) => status === 'done' ? 'Navigated' : 'Navigating',
    subtitle: (args) => truncate((args.url ?? '') as string, 50),
    variant: 'simple',
    isExploring: true,
  },
  _default: {
    icon: Wrench,
    title: (_args, status) => status === 'done' ? 'Completed' : 'Running',
    subtitle: () => '',
    variant: 'simple',
    isExploring: false,
  },
};

/**
 * Get tool metadata from the registry. Handles MCP tools (serverId__toolName format)
 * and falls back to _default for unknown tools.
 */
export function getToolMeta(toolName: string): ToolMeta & { displayName: string } {
  // Direct match
  if (toolName in AgentToolRegistry && toolName !== '_default') {
    return { ...AgentToolRegistry[toolName], displayName: toolName };
  }

  // MCP tool: serverId__toolName pattern (double underscore)
  if (toolName.includes('__')) {
    const parts = toolName.split('__');
    const serverName = parts[0];
    const actualToolName = parts.slice(1).join('__');
    // Check if the actual tool name is in the registry
    if (actualToolName in AgentToolRegistry && actualToolName !== '_default') {
      return {
        ...AgentToolRegistry[actualToolName],
        displayName: `${serverName}/${actualToolName}`,
      };
    }
    return {
      ...AgentToolRegistry._default,
      displayName: `${serverName}/${actualToolName}`,
    };
  }

  // Fallback
  return { ...AgentToolRegistry._default, displayName: toolName };
}
