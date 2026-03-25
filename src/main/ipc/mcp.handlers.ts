import { ipcMain, BrowserWindow } from 'electron';
import type { McpServerConfig } from '@nexus-ide/shared';
import {
  startServer,
  stopServer,
  restartServer,
  getAllServerStates,
  getAllTools,
  saveConfig,
  removeConfig,
  listConfigs,
  stopAllServers,
  autoStartServers,
  setStatusChangeListener,
} from '../services/mcp/mcp-manager';

export function registerMcpHandlers(): void {
  // Set up status change listener to broadcast to all renderer windows
  setStatusChangeListener((serverId, status, error) => {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send('mcp:server-status', { serverId, status, error });
    }
  });

  ipcMain.handle('mcp:list-servers', async () => {
    return getAllServerStates();
  });

  ipcMain.handle('mcp:start-server', async (_event, serverId: string) => {
    const configs = listConfigs();
    const config = configs.find((c) => c.id === serverId);
    if (!config) {
      throw new Error(`MCP server config not found: ${serverId}`);
    }
    await startServer(config);
  });

  ipcMain.handle('mcp:stop-server', async (_event, serverId: string) => {
    await stopServer(serverId);
  });

  ipcMain.handle('mcp:restart-server', async (_event, serverId: string) => {
    await restartServer(serverId);
  });

  ipcMain.handle('mcp:get-tools', async () => {
    return getAllTools();
  });

  ipcMain.handle('mcp:save-config', async (_event, config: McpServerConfig) => {
    saveConfig(config);
  });

  ipcMain.handle('mcp:remove-config', async (_event, serverId: string) => {
    await stopServer(serverId);
    removeConfig(serverId);
  });

  ipcMain.handle('mcp:list-configs', async () => {
    return listConfigs();
  });

  // Auto-start servers with autoStart flag
  autoStartServers().catch((err) => {
    console.error('[mcp] Failed to auto-start servers:', err);
  });
}

export function cleanupMcpHandlers(): void {
  // Stop all running servers (cleanup zombie processes)
  stopAllServers().catch((err) => {
    console.error('[mcp] Error stopping servers during cleanup:', err);
  });

  // Remove IPC handlers
  ipcMain.removeHandler('mcp:list-servers');
  ipcMain.removeHandler('mcp:start-server');
  ipcMain.removeHandler('mcp:stop-server');
  ipcMain.removeHandler('mcp:restart-server');
  ipcMain.removeHandler('mcp:get-tools');
  ipcMain.removeHandler('mcp:save-config');
  ipcMain.removeHandler('mcp:remove-config');
  ipcMain.removeHandler('mcp:list-configs');
}
