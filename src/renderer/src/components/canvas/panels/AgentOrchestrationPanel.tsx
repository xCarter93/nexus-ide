/**
 * AgentOrchestrationPanel -- Right sidebar panel for canvas mode.
 *
 * Shows detailed agent info: header, model picker, context window,
 * worktree, connected nodes, recent activity, and quick actions.
 * Opens on single-click of agent node; closes on Escape, empty canvas click,
 * or non-agent node click.
 */
import { memo, useCallback, useEffect, useMemo } from 'react';
import {
  Bot,
  X,
  Square,
  GitPullRequestDraft,
  ExternalLink,
  Trash2,
  GitBranch,
  FileText,
  Terminal as TerminalIcon,
  FolderOpen,
} from 'lucide-react';
import { useReactFlow } from '@xyflow/react';
import { useAppStore } from '@renderer/stores';
import { AgentContextIndicator } from '@renderer/components/agent/AgentContextIndicator';
import { AgentModelPicker } from '@renderer/components/agent/AgentModelPicker';
import { getToolMeta } from '@renderer/components/agent/AgentToolRegistry';
import { Button } from '@renderer/components/ui/button';
import type { AgentStatus } from '@nexus-ide/shared';

/** Status dot color map */
const statusDotColor: Record<AgentStatus, string> = {
  idle: 'oklch(0.723 0.014 214.4 / 40%)',
  streaming: 'oklch(0.75 0.15 160)',
  tool_executing: 'oklch(0.75 0.15 55)',
  awaiting_approval: 'oklch(0.75 0.15 25)',
  error: 'oklch(0.65 0.2 25)',
  queued: 'oklch(0.75 0.10 260)',
};

/** Icon lookup by node type */
const nodeTypeIcon: Record<string, typeof Bot> = {
  agent: Bot,
  projectCard: FolderOpen,
  projectIsolate: FolderOpen,
  editor: FileText,
  terminal: TerminalIcon,
};

/** Format relative time from timestamp */
function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function AgentOrchestrationPanelInner() {
  const agentId = useAppStore((s) => s.orchestrationPanelAgentId);
  const session = useAppStore((s) => (agentId ? s.agentSessions[agentId] : null));
  const nodes = useAppStore((s) => s.nodes);
  const activeProjectId = useAppStore((s) => s.activeProjectId);
  const setOrchestrationPanelAgentId = useAppStore(
    (s) => s.setOrchestrationPanelAgentId,
  );

  const reactFlowInstance = useReactFlow();

  // Canvas mode check: panel only visible in canvas mode (activeProjectId === null)
  const isCanvasMode = activeProjectId === null;

  // Token totals
  const totalUsed = (session?.totalInputTokens ?? 0) + (session?.totalOutputTokens ?? 0);

  // Provider/model change handlers for AgentModelPicker
  const handleProviderChange = useCallback(
    (newProviderId: string) => {
      if (agentId && session) {
        useAppStore
          .getState()
          .updateAgentModel(agentId, newProviderId, session.modelId);
      }
    },
    [agentId, session],
  );

  const handleModelChange = useCallback(
    (newModelId: string) => {
      if (agentId && session) {
        useAppStore
          .getState()
          .updateAgentModel(agentId, session.providerId, newModelId);
      }
    },
    [agentId, session],
  );

  // Quick action handlers
  const handleStop = useCallback(() => {
    if (!agentId) return;
    window.nexus.invoke('agent:abort-session', agentId);
  }, [agentId]);

  const handleReviewChanges = useCallback(() => {
    if (!agentId) return;
    useAppStore.getState().showWorktreeMerge(agentId);
  }, [agentId]);

  const handleOpenInIDE = useCallback(() => {
    if (!agentId) return;
    const store = useAppStore.getState();
    // Switch to IDE mode by setting the agent's project as active
    if (session?.projectId) {
      store.setActiveProject(session.projectId);
    }
    store.setSidebarActiveAgentId(agentId);
    store.setAgentSidebarVisible(true);
    store.setOrchestrationPanelAgentId(null);
  }, [agentId, session?.projectId]);

  const handleDelete = useCallback(() => {
    if (!agentId) return;
    const confirmed = window.confirm(
      'Delete Agent?\n\nThis will end the session and remove the agent from the canvas. This cannot be undone.',
    );
    if (!confirmed) return;
    const store = useAppStore.getState();
    const canvasNodeId = session?.canvasNodeId;
    if (canvasNodeId) {
      store.removeNode(canvasNodeId);
    }
    store.removeAgentSession(agentId);
    store.setOrchestrationPanelAgentId(null);
  }, [agentId, session?.canvasNodeId]);

  // Connected node click navigates canvas: pan + select + highlight flash
  const handleConnectedNodeClick = useCallback(
    (nodeId: string) => {
      // 1. Pan to node with smooth animation
      reactFlowInstance.fitView({ nodes: [{ id: nodeId }], duration: 300 });

      // 2. Select the clicked node (deselect all others)
      const store = useAppStore.getState();
      store.setNodes(
        store.nodes.map((n) => ({ ...n, selected: n.id === nodeId })),
      );

      // 3. Flash highlight ring via CSS class (removed after animation completes)
      setTimeout(() => {
        const nodeEl = document.querySelector(`[data-id="${nodeId}"]`);
        if (nodeEl) {
          nodeEl.classList.add('node-highlight-flash');
          setTimeout(() => nodeEl.classList.remove('node-highlight-flash'), 300);
        }
      }, 100);
    },
    [reactFlowInstance],
  );

  // Recent tool activity from messages
  const recentToolActivity = useMemo(() => {
    if (!session?.messages) return [];
    return session.messages
      .filter((msg) => msg.toolName)
      .slice(-3)
      .reverse()
      .map((msg) => {
        const meta = getToolMeta(msg.toolName!);
        return {
          id: msg.id,
          icon: meta.icon,
          title: meta.displayName,
          time: relativeTime(msg.timestamp),
        };
      });
  }, [session?.messages]);

  // Escape key handler
  useEffect(() => {
    if (!agentId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        useAppStore.getState().setOrchestrationPanelAgentId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [agentId]);

  // Don't render in IDE mode
  if (!isCanvasMode) return null;

  return (
    <div
      className="fixed right-0 top-0 bottom-0 w-[400px] bg-card border-l border-border z-40 flex flex-col transition-transform duration-200 ease-out overflow-hidden"
      style={{ transform: agentId ? 'translateX(0)' : 'translateX(100%)' }}
    >
      {/* Empty state */}
      {(!agentId || !session) ? (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
          <Bot className="h-8 w-8 mb-2" />
          <h3 className="text-ide-heading">No agent selected</h3>
          <p className="text-ide-label mt-1">
            Click an agent node on the canvas to view its details.
          </p>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="border-b border-border px-4 py-3 flex items-center gap-2 shrink-0">
            <Bot className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="text-ide-heading text-foreground truncate flex-1">
              {session.title}
            </span>
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ background: statusDotColor[session.status] }}
              aria-label={`Status: ${session.status}`}
            />
            <button
              onClick={() => setOrchestrationPanelAgentId(null)}
              aria-label="Close panel"
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto">
            {/* Model Picker */}
            <div className="px-4 py-2 border-b border-border">
              <AgentModelPicker
                providerId={session.providerId}
                modelId={session.modelId}
                onProviderChange={handleProviderChange}
                onModelChange={handleModelChange}
              />
            </div>

            {/* Context Window */}
            <div className="px-4 py-3 border-b border-border">
              <h4 className="text-ide-heading mb-2">Context Window</h4>
              <div className="flex items-start gap-3">
                <AgentContextIndicator
                  usedTokens={totalUsed}
                  maxTokens={200000}
                  size={32}
                />
                <div className="flex flex-col gap-0.5 text-ide-label text-muted-foreground">
                  <span>
                    Input: {session.totalInputTokens.toLocaleString()} tokens
                  </span>
                  <span>
                    Output: {session.totalOutputTokens.toLocaleString()} tokens
                  </span>
                  <span className="text-foreground">
                    Total: {totalUsed.toLocaleString()} tokens
                  </span>
                </div>
              </div>
            </div>

            {/* Worktree */}
            {session.worktreeBranch && (
              <div className="px-4 py-3 border-b border-border">
                <h4 className="text-ide-heading mb-2">Worktree</h4>
                <div className="flex items-center gap-2 text-ide-label">
                  <GitBranch className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-foreground truncate">
                    {session.worktreeBranch}
                  </span>
                </div>
                <span className="text-ide-label text-muted-foreground mt-1 block">
                  {session.changedFiles.length} file
                  {session.changedFiles.length !== 1 ? 's' : ''} changed
                </span>
              </div>
            )}

            {/* Connected Nodes */}
            <div className="px-4 py-3 border-b border-border">
              <h4 className="text-ide-heading mb-2">Connected Nodes</h4>
              {session.connectedNodes.length === 0 ? (
                <span className="text-ide-label text-muted-foreground">
                  No connected nodes
                </span>
              ) : (
                <div className="flex flex-col gap-1">
                  {session.connectedNodes.map((nodeId) => {
                    const node = nodes.find((n) => n.id === nodeId);
                    if (!node) return null;
                    const Icon =
                      nodeTypeIcon[node.type ?? ''] ?? FolderOpen;
                    return (
                      <button
                        key={nodeId}
                        className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-accent text-left text-ide-label w-full"
                        onClick={() => handleConnectedNodeClick(nodeId)}
                      >
                        <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate text-foreground">
                          {String(node.data?.label ?? node.type ?? nodeId)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Activity */}
            <div className="px-4 py-3 border-b border-border">
              <h4 className="text-ide-heading mb-2">Recent Activity</h4>
              {recentToolActivity.length === 0 ? (
                <span className="text-ide-label text-muted-foreground">
                  No recent activity
                </span>
              ) : (
                <div className="flex flex-col gap-1">
                  {recentToolActivity.map((activity) => {
                    const Icon = activity.icon;
                    return (
                      <div
                        key={activity.id}
                        className="flex items-center gap-2 px-2 py-1 text-ide-label"
                      >
                        <Icon className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                        <span className="truncate flex-1 text-foreground">
                          {activity.title}
                        </span>
                        <span className="text-muted-foreground text-[11px] shrink-0">
                          {activity.time}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Quick Actions */}
            <div className="px-4 py-3">
              <h4 className="text-ide-heading mb-2">Quick Actions</h4>
              <div className="flex flex-col gap-2">
                <Button
                  variant="outline"
                  className="w-full min-h-[44px] justify-start gap-2"
                  onClick={handleStop}
                  aria-label="Stop agent"
                >
                  <Square className="h-4 w-4" /> Stop
                </Button>

                {(session.changedFiles.length > 0 ||
                  session.worktreeBranch) && (
                  <Button
                    variant="default"
                    className="w-full min-h-[44px] justify-start gap-2"
                    onClick={handleReviewChanges}
                    aria-label="Review agent changes"
                  >
                    <GitPullRequestDraft className="h-4 w-4" /> Review Changes
                  </Button>
                )}

                <Button
                  variant="outline"
                  className="w-full min-h-[44px] justify-start gap-2"
                  onClick={handleOpenInIDE}
                  aria-label="Open agent in IDE sidebar"
                >
                  <ExternalLink className="h-4 w-4" /> Open in IDE
                </Button>
              </div>

              <div className="flex justify-end mt-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="min-h-[44px] min-w-[44px] text-destructive hover:text-destructive"
                  onClick={handleDelete}
                  aria-label="Delete agent"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export const AgentOrchestrationPanel = memo(AgentOrchestrationPanelInner);
