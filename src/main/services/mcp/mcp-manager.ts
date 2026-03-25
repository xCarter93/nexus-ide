import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import Database from 'better-sqlite3';
import { app } from 'electron';
import { join } from 'path';
import type { McpServerConfig, McpServerInfo, McpToolInfo, McpServerStatus } from '@nexus-ide/shared';

interface McpServerState {
  id: string;
  config: McpServerConfig;
  client: Client | null;
  transport: StdioClientTransport | null;
  status: McpServerStatus;
  tools: McpToolInfo[];
  error?: string;
}

// Module-level state
const servers = new Map<string, McpServerState>();

// Status change listener (set by IPC handler layer)
let onStatusChange: ((serverId: string, status: McpServerStatus, error?: string) => void) | null = null;

export function setStatusChangeListener(
  listener: (serverId: string, status: McpServerStatus, error?: string) => void,
): void {
  onStatusChange = listener;
}

function notifyStatus(serverId: string, status: McpServerStatus, error?: string): void {
  onStatusChange?.(serverId, status, error);
}

// ---- Config Persistence (SQLite) ----

let db: Database.Database | null = null;

function getDb(): Database.Database {
  if (!db) {
    const dbPath = join(app.getPath('userData'), 'nexus-mcp.db');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.exec(`
      CREATE TABLE IF NOT EXISTS mcp_configs (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        command TEXT NOT NULL,
        args_json TEXT DEFAULT '[]',
        env_json TEXT DEFAULT '{}',
        auto_start INTEGER DEFAULT 0,
        description TEXT DEFAULT ''
      )
    `);
  }
  return db;
}

export function saveConfig(config: McpServerConfig): void {
  getDb().prepare(`
    INSERT INTO mcp_configs (id, name, command, args_json, env_json, auto_start, description)
    VALUES (@id, @name, @command, @argsJson, @envJson, @autoStart, @description)
    ON CONFLICT(id) DO UPDATE SET
      name = @name,
      command = @command,
      args_json = @argsJson,
      env_json = @envJson,
      auto_start = @autoStart,
      description = @description
  `).run({
    id: config.id,
    name: config.name,
    command: config.command,
    argsJson: JSON.stringify(config.args ?? []),
    envJson: JSON.stringify(config.env ?? {}),
    autoStart: config.autoStart ? 1 : 0,
    description: config.description ?? '',
  });
}

export function removeConfig(serverId: string): void {
  getDb().prepare('DELETE FROM mcp_configs WHERE id = ?').run(serverId);
}

export function listConfigs(): McpServerConfig[] {
  const rows = getDb().prepare(
    'SELECT id, name, command, args_json, env_json, auto_start, description FROM mcp_configs',
  ).all() as Array<{
    id: string;
    name: string;
    command: string;
    args_json: string;
    env_json: string;
    auto_start: number;
    description: string;
  }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    command: row.command,
    args: JSON.parse(row.args_json) as string[],
    env: JSON.parse(row.env_json) as Record<string, string>,
    autoStart: row.auto_start === 1,
    description: row.description || undefined,
  }));
}

// ---- Server Lifecycle ----

export async function startServer(config: McpServerConfig): Promise<void> {
  // Stop existing server if running
  if (servers.has(config.id)) {
    await stopServer(config.id);
  }

  const state: McpServerState = {
    id: config.id,
    config,
    client: null,
    transport: null,
    status: 'starting',
    tools: [],
  };
  servers.set(config.id, state);
  notifyStatus(config.id, 'starting');

  try {
    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args,
      env: { ...process.env, ...(config.env ?? {}) } as Record<string, string>,
    });

    const client = new Client({
      name: 'nexus-ide',
      version: '1.0.0',
    });

    await client.connect(transport);

    // Discover tools
    const toolsResponse = await client.listTools();
    const tools: McpToolInfo[] = (toolsResponse.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema as Record<string, unknown>,
      serverId: config.id,
      serverName: config.name,
    }));

    state.client = client;
    state.transport = transport;
    state.status = 'running';
    state.tools = tools;
    notifyStatus(config.id, 'running');

    console.log(`[mcp] Server "${config.name}" started with ${tools.length} tools`);
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    state.status = 'error';
    state.error = error;
    notifyStatus(config.id, 'error', error);
    console.error(`[mcp] Failed to start server "${config.name}":`, error);
  }
}

export async function stopServer(serverId: string): Promise<void> {
  const state = servers.get(serverId);
  if (!state) return;

  try {
    if (state.transport) {
      await state.transport.close();
    }
  } catch {
    // Transport may already be closed
  }

  state.client = null;
  state.transport = null;
  state.status = 'stopped';
  state.tools = [];
  state.error = undefined;
  servers.delete(serverId);
  notifyStatus(serverId, 'stopped');

  console.log(`[mcp] Server "${state.config.name}" stopped`);
}

export async function restartServer(serverId: string): Promise<void> {
  const state = servers.get(serverId);
  if (!state) return;

  const config = state.config;
  await stopServer(serverId);
  await startServer(config);
}

export async function callServerTool(
  serverId: string,
  toolName: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const state = servers.get(serverId);
  if (!state || !state.client) {
    throw new Error(`MCP server "${serverId}" is not running`);
  }

  const result = await state.client.callTool({ name: toolName, arguments: args });
  return result.content;
}

export function getAllServerStates(): McpServerInfo[] {
  // Include both running servers and saved configs
  const configMap = new Map<string, McpServerConfig>();
  for (const config of listConfigs()) {
    configMap.set(config.id, config);
  }

  const result: McpServerInfo[] = [];
  const seen = new Set<string>();

  // Running servers first
  for (const [id, state] of servers) {
    seen.add(id);
    result.push({
      id,
      name: state.config.name,
      status: state.status,
      toolCount: state.tools.length,
      error: state.error,
      description: state.config.description,
    });
  }

  // Then saved configs that are not running
  for (const [id, config] of configMap) {
    if (!seen.has(id)) {
      result.push({
        id,
        name: config.name,
        status: 'stopped',
        toolCount: 0,
        description: config.description,
      });
    }
  }

  return result;
}

export function getServerTools(serverId: string): McpToolInfo[] {
  const state = servers.get(serverId);
  return state?.tools ?? [];
}

export function getAllTools(): McpToolInfo[] {
  const allTools: McpToolInfo[] = [];
  for (const state of servers.values()) {
    if (state.status === 'running') {
      allTools.push(...state.tools);
    }
  }
  return allTools;
}

export async function stopAllServers(): Promise<void> {
  const ids = Array.from(servers.keys());
  await Promise.all(ids.map((id) => stopServer(id)));

  // Close SQLite connection
  if (db) {
    db.close();
    db = null;
  }
}

export async function autoStartServers(): Promise<void> {
  const configs = listConfigs();
  const autoStartConfigs = configs.filter((c) => c.autoStart);
  for (const config of autoStartConfigs) {
    // Start in background (don't await sequentially to speed up startup)
    startServer(config).catch((err) => {
      console.error(`[mcp] Failed to auto-start "${config.name}":`, err);
    });
  }
}
