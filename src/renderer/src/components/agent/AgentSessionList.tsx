import { type FC, useCallback, useMemo } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import type { AgentStatus } from '@nexus-ide/shared';

/** Sidebar status dot colors per UI-SPEC for parallel session monitoring */
const statusDotColor: Record<AgentStatus, string | null> = {
  idle: null, // No dot when idle
  streaming: 'oklch(0.72 0.17 155)', // Green pulsing
  tool_executing: 'oklch(0.72 0.17 155)', // Green pulsing
  awaiting_approval: 'oklch(0.75 0.15 25)', // Orange
  error: 'oklch(0.65 0.20 25)', // Red
  queued: 'oklch(0.80 0.15 85)', // Yellow
};

interface AgentSessionListProps {
  projectId?: string;
  onNeedSettings?: () => void;
}

export const AgentSessionList: FC<AgentSessionListProps> = ({ projectId, onNeedSettings }) => {
  const sessions = useAppStore((s) => s.agentSessions);
  const activeId = useAppStore((s) => s.sidebarActiveAgentId);
  const setSidebarActiveAgentId = useAppStore((s) => s.setSidebarActiveAgentId);

  const filteredSessions = useMemo(() => {
    const all = Object.values(sessions);
    return projectId ? all.filter((s) => s.projectId === projectId) : all;
  }, [sessions, projectId]);

  const handleNewSession = useCallback(() => {
    const store = useAppStore.getState();
    // Check if any API key is configured
    window.nexus
      .invoke('credentials:get', 'api-key:anthropic')
      .then((key) => {
        if (key) {
          const sessionId = store.createAgentSession({
            providerId: 'anthropic',
            modelId: 'claude-sonnet-4-6',
            projectId,
          });
          // Create a canvas agent node inside the project isolate
          if (projectId) {
            const nodeId = store.addNodeToIsolate('agent', projectId, {
              sessionId,
              label: 'Agent',
            });
            // Store the canvas node ID on the session for cleanup
            store.updateAgentSession(sessionId, { canvasNodeId: nodeId });
          }
          store.setSidebarActiveAgentId(sessionId);
        } else {
          onNeedSettings?.();
        }
      })
      .catch(() => onNeedSettings?.());
  }, [projectId, onNeedSettings]);

  const handleClose = useCallback(
    (e: React.MouseEvent, id: string) => {
      e.stopPropagation();
      const store = useAppStore.getState();
      // Remove the corresponding canvas node if it exists
      const session = store.agentSessions[id];
      if (session?.canvasNodeId) {
        store.removeNode(session.canvasNodeId);
      }
      store.removeAgentSession(id);
      if (activeId === id) {
        const remaining = filteredSessions.filter((s) => s.id !== id);
        store.setSidebarActiveAgentId(remaining.length > 0 ? remaining[0].id : null);
      }
    },
    [activeId, filteredSessions],
  );

  return (
    <div className="h-9 border-b border-border flex items-center overflow-x-auto" role="tablist">
      {filteredSessions.map((session) => {
        const isActive = session.id === activeId;
        const status: AgentStatus = session.status ?? 'idle';
        return (
          <button
            key={session.id}
            role="tab"
            aria-selected={isActive}
            className={`group h-full px-3 flex items-center gap-1.5 text-xs shrink-0 border-b-2 transition-colors ${
              isActive
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
            onClick={() => setSidebarActiveAgentId(session.id)}
          >
            {statusDotColor[status] && (
              <span
                className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                  status === 'streaming' || status === 'tool_executing' ? 'animate-pulse' : ''
                }`}
                style={{ background: statusDotColor[status]! }}
              />
            )}
            <span className="truncate max-w-[100px]">{session.title}</span>
            <X
              className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-70 hover:opacity-100 transition-opacity"
              onClick={(e) => handleClose(e, session.id)}
            />
          </button>
        );
      })}
      <Button
        variant="ghost"
        size="icon-xs"
        className="h-6 w-6 mx-1 shrink-0"
        onClick={handleNewSession}
        aria-label="New agent session"
      >
        <Plus className="h-3 w-3" />
      </Button>
    </div>
  );
};
