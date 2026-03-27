import { type NodeProps, Handle, Position } from '@xyflow/react';
import { Bot, GitBranch, Minimize2, MoreHorizontal, Pencil, PanelRight, Trash2 } from 'lucide-react';
import { memo, useState, useCallback, useRef, useEffect } from 'react';
import { useAppStore } from '@renderer/stores';
import { AgentChat } from '@renderer/components/agent/AgentChat';
import { AgentModelPicker } from '@renderer/components/agent/AgentModelPicker';
import { AgentContextIndicator } from '@renderer/components/agent/AgentContextIndicator';
import type { AgentStatus } from '@nexus-ide/shared';

const COMPACT_W = 200;
const EXPANDED_W = 600;
const WIDTH_DELTA = EXPANDED_W - COMPACT_W;

/** Status dot color map */
const statusDotColor: Record<AgentStatus, string> = {
  idle: 'oklch(0.723 0.014 214.4 / 40%)',
  streaming: 'oklch(0.75 0.15 160)',
  tool_executing: 'oklch(0.75 0.15 55)',
  awaiting_approval: 'oklch(0.75 0.15 25)',
  error: 'oklch(0.65 0.2 25)',
  queued: 'oklch(0.75 0.10 260)',
};

/** Status body text with contextual details */
function statusBodyText(
  status: AgentStatus,
  modelId: string,
  error?: string,
  toolName?: string,
  queueLength?: number,
): string {
  switch (status) {
    case 'idle':
      return modelId || 'No model selected';
    case 'streaming':
      return 'Thinking...';
    case 'tool_executing':
      return toolName ? `Running ${toolName}...` : 'Running tool...';
    case 'awaiting_approval':
      return 'Approval needed';
    case 'error':
      return error ?? 'Error';
    case 'queued':
      return `Processing queue (${queueLength ?? 0} remaining)`;
    default:
      return modelId;
  }
}

function AgentNodeComponent({ id, data, selected }: NodeProps) {
  const [expanded, setExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const sessionId = String(data.sessionId ?? '');
  const session = useAppStore((s) => s.agentSessions[sessionId] ?? null);
  const title = session?.title ?? String(data.label ?? 'Agent');
  const status: AgentStatus = session?.status ?? 'idle';
  const modelId = session?.modelId ?? '';
  const providerId = session?.providerId ?? 'anthropic';
  const error = session?.error;

  // Derive active tool name from pending tool calls for status text
  const pendingToolName = session?.pendingToolCalls?.find((tc) => tc.status === 'pending')?.name;
  const queueLength = session?.messageQueue?.length ?? 0;
  const worktreeBranch = session?.worktreeBranch ?? null;
  const hasWorktree = !!worktreeBranch;

  // Active state for pulsing border animation
  const isActive = status === 'streaming' || status === 'tool_executing';

  const handleExpand = useCallback(() => {
    setExpanded(true);
    useAppStore.getState().shiftSiblingsForResize(id, WIDTH_DELTA);
  }, [id]);

  const handleCollapse = useCallback(() => {
    setExpanded(false);
    useAppStore.getState().shiftSiblingsForResize(id, -WIDTH_DELTA);
  }, [id]);

  const handleProviderChange = useCallback(
    (newProviderId: string) => {
      if (sessionId) {
        useAppStore.getState().updateAgentModel(sessionId, newProviderId, modelId);
      }
    },
    [sessionId, modelId],
  );

  const handleModelChange = useCallback(
    (newModelId: string) => {
      if (sessionId) {
        useAppStore.getState().updateAgentModel(sessionId, providerId, newModelId);
      }
    },
    [sessionId, providerId],
  );

  const handleRenameSubmit = useCallback(() => {
    if (renameValue.trim() && sessionId) {
      useAppStore.getState().updateAgentTitle(sessionId, renameValue.trim());
    }
    setRenaming(false);
    setMenuOpen(false);
  }, [renameValue, sessionId]);

  const handleOpenInSidebar = useCallback(() => {
    const store = useAppStore.getState();
    store.setSidebarActiveAgentId(sessionId);
    store.setAgentSidebarVisible(true);
    setMenuOpen(false);
  }, [sessionId]);

  const handleDelete = useCallback(() => {
    const store = useAppStore.getState();
    if (sessionId) store.removeAgentSession(sessionId);
    store.removeNode(id);
    setMenuOpen(false);
  }, [id, sessionId]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setRenaming(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  // Focus rename input when renaming
  useEffect(() => {
    if (renaming && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [renaming]);

  const selectedClass = selected
    ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.45_0.085_224.283_/_25%)]'
    : '';

  const dotPulse = status === 'streaming' || status === 'awaiting_approval';

  const handleComponents = (
    <>
      <Handle type="target" position={Position.Top} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Bottom} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="target" position={Position.Left} id="left-target" className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Right} id="right-source" className="!bg-muted-foreground !border-none !w-2 !h-2" />
    </>
  );

  // Expanded interactive chat
  if (expanded) {
    return (
      <div
        className={`w-[600px] h-[500px] rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${selectedClass}`}
        style={isActive ? { animation: 'agent-pulse 1.5s ease-out infinite' } : undefined}
      >
        {/* Header */}
        <div
          className="h-9 flex items-center gap-2 px-3 shrink-0"
          style={{ background: 'oklch(0.65 0.17 300)' }}
        >
          <Bot className="h-3.5 w-3.5 shrink-0 text-white" />
          <span className="text-ide-heading text-white truncate flex-1 min-w-0">
            {title}
          </span>

          {/* Model picker (compact) */}
          <div className="nodrag nowheel shrink-0">
            <AgentModelPicker
              providerId={providerId}
              modelId={modelId}
              onProviderChange={handleProviderChange}
              onModelChange={handleModelChange}
              compact
            />
          </div>

          {/* Overflow menu */}
          <div className="relative" ref={menuRef}>
            <MoreHorizontal
              className="h-3.5 w-3.5 text-white/70 hover:text-white cursor-pointer shrink-0"
              onClick={() => setMenuOpen(!menuOpen)}
            />
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 z-50 w-40 bg-popover border border-border rounded-md shadow-lg py-1 text-[13px]">
                {renaming ? (
                  <div className="px-2 py-1">
                    <input
                      ref={inputRef}
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRenameSubmit();
                        if (e.key === 'Escape') { setRenaming(false); setMenuOpen(false); }
                      }}
                      className="w-full bg-input border border-input rounded px-1.5 py-0.5 text-xs outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                ) : (
                  <>
                    <button
                      className="flex items-center gap-2 w-full px-2.5 py-1.5 hover:bg-accent text-left text-popover-foreground"
                      onClick={() => { setRenameValue(title); setRenaming(true); }}
                    >
                      <Pencil className="h-3 w-3" /> Rename
                    </button>
                    <button
                      className="flex items-center gap-2 w-full px-2.5 py-1.5 hover:bg-accent text-left text-popover-foreground"
                      onClick={handleOpenInSidebar}
                    >
                      <PanelRight className="h-3 w-3" /> Open in Sidebar
                    </button>
                    <button
                      className="flex items-center gap-2 w-full px-2.5 py-1.5 hover:bg-accent text-left text-destructive"
                      onClick={handleDelete}
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <Minimize2
            className="h-3.5 w-3.5 text-white/70 hover:text-white cursor-pointer shrink-0"
            onClick={handleCollapse}
          />
        </div>

        {/* Chat body */}
        <div className="flex-1 min-h-0 nodrag nowheel">
          <AgentChat sessionId={sessionId} compact />
        </div>

        {handleComponents}
      </div>
    );
  }

  // Compact card (default)
  return (
    <div
      className={`w-[200px] ${hasWorktree && status === 'idle' ? 'min-h-[80px]' : 'h-[80px]'} rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${selectedClass}`}
      style={isActive ? { animation: 'agent-pulse 1.5s ease-out infinite' } : undefined}
    >
      {/* Header */}
      <div
        className="h-9 flex items-center gap-2 px-3 shrink-0"
        style={{ background: 'oklch(0.65 0.17 300)' }}
      >
        <Bot className="h-3.5 w-3.5 shrink-0 text-white" />
        <span className="text-ide-heading text-white truncate flex-1">
          {title}
        </span>
        {/* Context indicator -- only show if session has token data */}
        {session && ((session.totalInputTokens ?? 0) > 0 || (session.totalOutputTokens ?? 0) > 0) && (
          <AgentContextIndicator
            usedTokens={(session.totalInputTokens ?? 0) + (session.totalOutputTokens ?? 0)}
            maxTokens={200000}
            size={16}
            className="shrink-0"
          />
        )}
        <span
          className={`h-2 w-2 rounded-full shrink-0 ${dotPulse ? 'animate-pulse' : ''}`}
          style={{ background: statusDotColor[status] }}
          aria-label={`${title} is ${status}`}
        />
      </div>

      {/* Body - click to expand */}
      <div
        className="bg-card px-2 py-1.5 flex-1 flex flex-col justify-center gap-0.5 cursor-pointer nodrag nowheel"
        onClick={handleExpand}
      >
        <span className="text-ide-label text-muted-foreground truncate">
          {statusBodyText(status, modelId, error, pendingToolName, queueLength)}
        </span>
        {hasWorktree && (
          <div className="flex items-center gap-1">
            <GitBranch className="h-2.5 w-2.5 text-muted-foreground/60" />
            <span className="text-[10px] text-muted-foreground/60 truncate">{worktreeBranch}</span>
            {/* Changed file count badge */}
            {(session?.changedFiles?.length ?? 0) > 0 && (
              <span className="ml-1 text-[10px] font-mono" style={{ color: 'oklch(0.75 0.15 55)' }}>
                {session!.changedFiles.length} file{session!.changedFiles.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        )}
      </div>

      {hasWorktree && status === 'idle' && (
        <div className="bg-card px-2 pb-1.5 shrink-0">
          <button
            className="w-full text-[10px] text-primary hover:text-primary/80 font-medium py-0.5 rounded hover:bg-primary/10 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              useAppStore.getState().showWorktreeMerge(sessionId);
            }}
          >
            Review Changes
          </button>
        </div>
      )}

      {handleComponents}
    </div>
  );
}

export const AgentNode = memo(AgentNodeComponent);
