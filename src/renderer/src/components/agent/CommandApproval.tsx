/**
 * CommandApproval -- inline chat block for tool approval.
 *
 * Generalized for all tool types using AgentToolRegistry for icon and title.
 * Shows tool-specific details with Run/Deny buttons and 60-second timeout.
 * After approval/rejection, shows status badge instead of buttons.
 */
import { useState, useEffect, useCallback } from 'react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import type { PendingToolCall } from '@nexus-ide/shared';
import { cn } from '@renderer/lib/utils';
import { getToolMeta } from './AgentToolRegistry';

interface CommandApprovalProps {
  sessionId: string;
  toolCall: PendingToolCall;
  toolName?: string;
}

export function CommandApproval({ sessionId, toolCall, toolName }: CommandApprovalProps) {
  const updatePendingToolCall = useAppStore((s) => s.updatePendingToolCall);
  const resolvedToolName = toolName ?? toolCall.name;
  const meta = getToolMeta(resolvedToolName);
  const Icon = meta.icon;
  const displayTitle = meta.title(toolCall.args, 'pending');

  // For execute_command, show the command string; for other tools, show args summary
  const command = resolvedToolName === 'execute_command'
    ? (toolCall.args.command as string) ?? ''
    : null;
  const argsSummary = !command && Object.keys(toolCall.args).length > 0
    ? JSON.stringify(toolCall.args, null, 2)
    : null;

  const handleDeny = useCallback(() => {
    updatePendingToolCall(sessionId, toolCall.id, { status: 'rejected' });
    window.nexus.invoke(
      'agent:submit-tool-result',
      sessionId,
      toolCall.id,
      'rejected: user denied tool execution',
    );
  }, [sessionId, toolCall.id, updatePendingToolCall]);

  const handleApprove = useCallback(() => {
    updatePendingToolCall(sessionId, toolCall.id, { status: 'approved' });
    window.nexus.invoke('agent:submit-tool-result', sessionId, toolCall.id, 'approved');
  }, [sessionId, toolCall.id, updatePendingToolCall]);

  // 60-second timeout countdown
  const [timeLeft, setTimeLeft] = useState(60);
  const isPending = toolCall.status === 'pending';

  useEffect(() => {
    if (!isPending) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleDeny();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPending, handleDeny]);

  const isApproved = toolCall.status === 'approved';
  const isRejected = toolCall.status === 'rejected';
  const isExecuted = toolCall.status === 'executed';

  return (
    <div className="rounded-lg bg-card border border-border/50 p-2 my-1">
      <p className="text-[13px] text-muted-foreground mb-1.5 flex items-center gap-1.5">
        <Icon className="size-3.5 shrink-0" />
        <span>Agent wants to run: {displayTitle}</span>
      </p>

      {/* Command display for execute_command */}
      {command && (
        <div className="rounded bg-background px-2.5 py-1.5 font-mono text-[13px] text-foreground mb-2 break-all">
          {command}
        </div>
      )}

      {/* Args summary for non-command tools */}
      {argsSummary && (
        <pre className="rounded bg-background px-2.5 py-1.5 font-mono text-xs text-foreground mb-2 whitespace-pre-wrap break-all max-h-[150px] overflow-y-auto">
          {argsSummary}
        </pre>
      )}

      {isPending && (
        <div className="flex items-center gap-2">
          <Button
            variant="default"
            className="min-h-[44px] px-4"
            onClick={handleApprove}
            aria-label={`Approve: ${displayTitle}`}
          >
            Run ({timeLeft}s)
          </Button>
          <Button
            variant="ghost"
            className={cn('min-h-[44px] px-4 text-destructive hover:text-destructive')}
            onClick={handleDeny}
          >
            Deny
          </Button>
        </div>
      )}

      {isApproved && (
        <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
          Approved
        </span>
      )}

      {isRejected && (
        <span className="inline-flex items-center rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">
          Denied
        </span>
      )}

      {isExecuted && (
        <div>
          <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
            Executed
          </span>
          {toolCall.result && (
            <p className="mt-1 text-xs text-muted-foreground font-mono">{toolCall.result}</p>
          )}
        </div>
      )}
    </div>
  );
}
