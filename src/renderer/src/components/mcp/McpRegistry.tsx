import { type FC, useState, useMemo } from 'react';
import { Check, Download } from 'lucide-react';
import { Input } from '@renderer/components/ui/input';
import { Button } from '@renderer/components/ui/button';

export interface McpRegistryEntry {
  name: string;
  command: string;
  args: string[];
  description: string;
  category: string;
}

const REGISTRY_SERVERS: McpRegistryEntry[] = [
  { name: 'GitHub', command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'], description: 'GitHub API integration', category: 'development' },
  { name: 'Filesystem', command: 'npx', args: ['-y', '@modelcontextprotocol/server-filesystem'], description: 'Enhanced filesystem operations', category: 'development' },
  { name: 'Postgres', command: 'npx', args: ['-y', '@modelcontextprotocol/server-postgres'], description: 'PostgreSQL database operations', category: 'database' },
  { name: 'Slack', command: 'npx', args: ['-y', '@modelcontextprotocol/server-slack'], description: 'Slack messaging integration', category: 'productivity' },
  { name: 'Linear', command: 'npx', args: ['-y', 'mcp-linear'], description: 'Linear project management', category: 'productivity' },
  { name: 'Memory', command: 'npx', args: ['-y', '@modelcontextprotocol/server-memory'], description: 'Persistent knowledge graph', category: 'development' },
  { name: 'Brave Search', command: 'npx', args: ['-y', '@modelcontextprotocol/server-brave-search'], description: 'Web search via Brave', category: 'productivity' },
  { name: 'Puppeteer', command: 'npx', args: ['-y', '@modelcontextprotocol/server-puppeteer'], description: 'Browser automation', category: 'development' },
  { name: 'SQLite', command: 'npx', args: ['-y', '@modelcontextprotocol/server-sqlite'], description: 'SQLite database operations', category: 'database' },
  { name: 'Google Drive', command: 'npx', args: ['-y', '@modelcontextprotocol/server-gdrive'], description: 'Google Drive file access', category: 'productivity' },
  { name: 'Fetch', command: 'npx', args: ['-y', '@modelcontextprotocol/server-fetch'], description: 'HTTP request tool', category: 'development' },
  { name: 'Git', command: 'npx', args: ['-y', '@modelcontextprotocol/server-git'], description: 'Git operations', category: 'development' },
  { name: 'Sentry', command: 'npx', args: ['-y', '@modelcontextprotocol/server-sentry'], description: 'Error tracking integration', category: 'development' },
  { name: 'EverArt', command: 'npx', args: ['-y', '@modelcontextprotocol/server-everart'], description: 'AI image generation', category: 'productivity' },
  { name: 'Sequential Thinking', command: 'npx', args: ['-y', '@modelcontextprotocol/server-sequentialthinking'], description: 'Step-by-step reasoning', category: 'development' },
];

interface McpRegistryProps {
  installedServerIds: string[];
  onInstall: (entry: McpRegistryEntry) => void;
}

export const McpRegistry: FC<McpRegistryProps> = ({
  installedServerIds,
  onInstall,
}) => {
  const [search, setSearch] = useState('');

  const filteredServers = useMemo(() => {
    if (!search.trim()) return REGISTRY_SERVERS;
    const query = search.toLowerCase();
    return REGISTRY_SERVERS.filter(
      (s) =>
        s.name.toLowerCase().includes(query) ||
        s.description.toLowerCase().includes(query),
    );
  }, [search]);

  const installedSet = useMemo(
    () => new Set(installedServerIds.map((id) => id.toLowerCase())),
    [installedServerIds],
  );

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-ide-heading font-semibold">Server Registry</h3>
        <p className="text-ide-label text-muted-foreground mt-0.5">
          Popular MCP servers ready to install.
        </p>
      </div>

      <Input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search available servers..."
        className="h-8 text-ide-body"
      />

      <div className="space-y-1.5">
        {filteredServers.map((entry) => {
          const isInstalled = installedSet.has(entry.name.toLowerCase());
          return (
            <div
              key={entry.name}
              className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
            >
              <div className="flex-1 min-w-0">
                <span className="text-ide-body font-medium">{entry.name}</span>
                <span className="text-ide-label text-muted-foreground ml-2">
                  {entry.description}
                </span>
              </div>
              {isInstalled ? (
                <span className="flex items-center gap-1 text-ide-label text-muted-foreground shrink-0">
                  <Check className="h-3.5 w-3.5" style={{ color: 'oklch(0.72 0.17 155)' }} />
                  Installed
                </span>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onInstall(entry)}
                  className="shrink-0"
                >
                  <Download className="h-3.5 w-3.5 mr-1" />
                  Install
                </Button>
              )}
            </div>
          );
        })}
        {filteredServers.length === 0 && (
          <p className="text-ide-label text-muted-foreground text-center py-4">
            No servers match your search.
          </p>
        )}
      </div>
    </div>
  );
};
