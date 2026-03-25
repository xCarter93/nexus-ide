export interface McpRegistryEntry {
  name: string;
  command: string;
  args: string[];
  description: string;
  category: string; // 'development', 'productivity', 'database', 'cloud'
}

export const REGISTRY_SERVERS: McpRegistryEntry[] = [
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
