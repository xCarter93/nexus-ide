import { type FC, useState, useEffect, useCallback } from 'react';
import { Plus, X } from 'lucide-react';
import type { McpServerConfig, McpServerInfo, McpServerStatus } from '@nexus-ide/shared';
import { Button } from '@renderer/components/ui/button';
import { Input } from '@renderer/components/ui/input';
import { Separator } from '@renderer/components/ui/separator';
import { McpServerCard } from './McpServerCard';
import { McpRegistry, type McpRegistryEntry } from './McpRegistry';

export const McpSettings: FC = () => {
  const [servers, setServers] = useState<McpServerInfo[]>([]);
  const [configs, setConfigs] = useState<McpServerConfig[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);

  // Custom server form state
  const [customName, setCustomName] = useState('');
  const [customCommand, setCustomCommand] = useState('');
  const [customArgs, setCustomArgs] = useState('');
  const [envPairs, setEnvPairs] = useState<{ key: string; value: string }[]>([]);

  const loadData = useCallback(async () => {
    try {
      const [serverList, configList] = await Promise.all([
        window.nexus.invoke('mcp:list-servers'),
        window.nexus.invoke('mcp:list-configs'),
      ]);
      setServers(serverList);
      setConfigs(configList);
    } catch (err) {
      console.error('[McpSettings] Failed to load data:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Subscribe to real-time status updates
  useEffect(() => {
    const unsubscribe = window.nexus.on(
      'mcp:server-status',
      (data: { serverId: string; status: McpServerStatus; error?: string }) => {
        setServers((prev) =>
          prev.map((s) =>
            s.id === data.serverId
              ? { ...s, status: data.status, error: data.error }
              : s,
          ),
        );
      },
    );
    return unsubscribe;
  }, []);

  const handleStart = useCallback(
    async (serverId: string) => {
      try {
        await window.nexus.invoke('mcp:start-server', serverId);
        // Reload to get updated tool counts
        setTimeout(loadData, 500);
      } catch (err) {
        console.error('[McpSettings] Failed to start server:', err);
      }
    },
    [loadData],
  );

  const handleStop = useCallback(async (serverId: string) => {
    try {
      await window.nexus.invoke('mcp:stop-server', serverId);
    } catch (err) {
      console.error('[McpSettings] Failed to stop server:', err);
    }
  }, []);

  const handleRestart = useCallback(
    async (serverId: string) => {
      try {
        await window.nexus.invoke('mcp:restart-server', serverId);
        setTimeout(loadData, 500);
      } catch (err) {
        console.error('[McpSettings] Failed to restart server:', err);
      }
    },
    [loadData],
  );

  const handleRemove = useCallback(
    async (serverId: string) => {
      try {
        await window.nexus.invoke('mcp:remove-config', serverId);
        await loadData();
      } catch (err) {
        console.error('[McpSettings] Failed to remove server:', err);
      }
    },
    [loadData],
  );

  const handleInstallFromRegistry = useCallback(
    async (entry: McpRegistryEntry) => {
      const id = entry.name.toLowerCase().replace(/\s+/g, '-');
      const config: McpServerConfig = {
        id,
        name: entry.name,
        command: entry.command,
        args: entry.args,
        description: entry.description,
        autoStart: false,
      };
      try {
        await window.nexus.invoke('mcp:save-config', config);
        await window.nexus.invoke('mcp:start-server', id);
        setTimeout(loadData, 500);
      } catch (err) {
        console.error('[McpSettings] Failed to install server:', err);
      }
    },
    [loadData],
  );

  const handleAddCustomServer = useCallback(async () => {
    if (!customName.trim() || !customCommand.trim()) return;

    const id = customName.toLowerCase().replace(/\s+/g, '-') + '-' + Date.now();
    const args = customArgs
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    const env: Record<string, string> = {};
    for (const pair of envPairs) {
      if (pair.key.trim()) {
        env[pair.key.trim()] = pair.value;
      }
    }

    const config: McpServerConfig = {
      id,
      name: customName.trim(),
      command: customCommand.trim(),
      args: args.length > 0 ? args : undefined,
      env: Object.keys(env).length > 0 ? env : undefined,
      autoStart: false,
    };

    try {
      await window.nexus.invoke('mcp:save-config', config);
      await window.nexus.invoke('mcp:start-server', id);
      setShowCustomForm(false);
      setCustomName('');
      setCustomCommand('');
      setCustomArgs('');
      setEnvPairs([]);
      setTimeout(loadData, 500);
    } catch (err) {
      console.error('[McpSettings] Failed to add custom server:', err);
    }
  }, [customName, customCommand, customArgs, envPairs, loadData]);

  const installedIds = configs.map((c) => c.name.toLowerCase());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-ide-heading font-semibold">MCP Servers</h2>
        <p className="text-ide-label text-muted-foreground mt-0.5">
          Extend agent capabilities with Model Context Protocol servers.
        </p>
      </div>

      {/* Server list */}
      {servers.length === 0 ? (
        <div className="rounded-md border border-dashed border-muted-foreground/25 p-6 text-center">
          <p className="text-sm text-muted-foreground">No MCP servers configured</p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            Install a server from the registry below or add a custom server to extend
            your agents&apos; capabilities.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {servers.map((server) => (
            <McpServerCard
              key={server.id}
              server={server}
              onStart={() => handleStart(server.id)}
              onStop={() => handleStop(server.id)}
              onRestart={() => handleRestart(server.id)}
              onRemove={() => handleRemove(server.id)}
            />
          ))}
        </div>
      )}

      <Separator />

      {/* Registry */}
      <McpRegistry
        installedServerIds={installedIds}
        onInstall={handleInstallFromRegistry}
      />

      <Separator />

      {/* Custom server form */}
      {showCustomForm ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-ide-heading font-semibold">Add Custom Server</h3>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => setShowCustomForm(false)}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Server name"
            className="h-8 text-ide-body"
          />
          <Input
            value={customCommand}
            onChange={(e) => setCustomCommand(e.target.value)}
            placeholder="Command (e.g., npx, node, python)"
            className="h-8 text-ide-body"
          />
          <Input
            value={customArgs}
            onChange={(e) => setCustomArgs(e.target.value)}
            placeholder="Arguments (comma-separated)"
            className="h-8 text-ide-body"
          />

          {/* Env vars */}
          <div className="space-y-1.5">
            <span className="text-ide-label text-muted-foreground">
              Environment Variables
            </span>
            {envPairs.map((pair, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  value={pair.key}
                  onChange={(e) => {
                    const updated = [...envPairs];
                    updated[i] = { ...updated[i], key: e.target.value };
                    setEnvPairs(updated);
                  }}
                  placeholder="KEY"
                  className="h-7 text-ide-label flex-1"
                />
                <Input
                  value={pair.value}
                  onChange={(e) => {
                    const updated = [...envPairs];
                    updated[i] = { ...updated[i], value: e.target.value };
                    setEnvPairs(updated);
                  }}
                  placeholder="value"
                  className="h-7 text-ide-label flex-1"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() => setEnvPairs(envPairs.filter((_, j) => j !== i))}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEnvPairs([...envPairs, { key: '', value: '' }])}
              className="text-ide-label"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add variable
            </Button>
          </div>

          <Button
            variant="default"
            size="sm"
            onClick={handleAddCustomServer}
            disabled={!customName.trim() || !customCommand.trim()}
          >
            Add Server
          </Button>
        </div>
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowCustomForm(true)}
        >
          <Plus className="h-3.5 w-3.5 mr-1" />
          Add Custom Server
        </Button>
      )}
    </div>
  );
};
