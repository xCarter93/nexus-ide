/**
 * CommandApproval -- inline chat block for command approval.
 *
 * Shows "Agent wants to run:" with the command, plus Run/Deny buttons.
 * After approval/rejection, shows status badge instead of buttons.
 */
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import type { PendingToolCall } from '@nexus-ide/shared';
import { cn } from '@renderer/lib/utils';

interface CommandApprovalProps {
  sessionId: string;
  toolCall: PendingToolCall;
}

export function CommandApproval({ sessionId, toolCall }: CommandApprovalProps) {
  const updatePendingToolCall = useAppStore((s) => s.updatePendingToolCall);
  const command = (toolCall.args.command as string) ?? '';

  const handleApprove = () => {
    updatePendingToolCall(sessionId, toolCall.id, { status: 'approved' });
    window.nexus.invoke('agent:submit-tool-result', sessionId, toolCall.id, 'approved');
  };

  const handleDeny = () => {
    updatePendingToolCall(sessionId, toolCall.id, { status: 'rejected' });
    window.nexus.invoke(
      'agent:submit-tool-result',
      sessionId,
      toolCall.id,
      'rejected: user denied command execution',
    );
  };

  const isPending = toolCall.status === 'pending';
  const isApproved = toolCall.status === 'approved';
  const isRejected = toolCall.status === 'rejected';
  const isExecuted = toolCall.status === 'executed';

  return (
    <div className="rounded-lg bg-card border border-border/50 p-2 my-1">
      <p className="text-[13px] text-muted-foreground mb-1.5">Agent wants to run:</p>

      <div className="rounded bg-background px-2.5 py-1.5 font-mono text-[13px] text-foreground mb-2 break-all">
        {command}
      </div>

      {isPending && (
        <div className="flex items-center gap-2">
          <Button
            variant="default"
            className="min-h-[44px] px-4"
            onClick={handleApprove}
            aria-label={`Run command: ${command}`}
          >
            Run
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
