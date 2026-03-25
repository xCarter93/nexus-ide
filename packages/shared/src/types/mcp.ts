export type McpServerStatus = 'stopped' | 'starting' | 'running' | 'error';

export interface McpServerConfig {
  id: string;
  name: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
  autoStart?: boolean;
  description?: string;
}

export interface McpServerInfo {
  id: string;
  name: string;
  status: McpServerStatus;
  toolCount: number;
  error?: string;
  description?: string;
}

export interface McpToolInfo {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
  serverId: string;
  serverName: string;
}
