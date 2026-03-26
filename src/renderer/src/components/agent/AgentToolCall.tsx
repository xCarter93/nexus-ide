/**
 * AgentToolCall -- inline tool call display with expand/collapse.
 *
 * Shows: icon + tool name + status badge.
 * Expandable to show arguments (JSON pretty-printed) and result.
 * For write_file tool calls awaiting approval, shows Accept/Reject buttons.
 */
import type { PendingToolCall } from '@nexus-ide/shared';
import { Wrench, ChevronRight, Check, X } from 'lucide-react';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@renderer/components/ui/collapsible';
import { cn } from '@renderer/lib/utils';

interface AgentToolCallProps {
  toolCall: PendingToolCall;
  sessionId?: string;
  onApprove?: (toolCallId: string) => void;
  onReject?: (toolCallId: string) => void;
}

const statusVariant: Record<PendingToolCall['status'], {
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  label: string;
}> = {
  pending: { variant: 'outline', label: 'Pending' },
  approved: { variant: 'default', label: 'Approved' },
  rejected: { variant: 'destructive', label: 'Rejected' },
  executed: { variant: 'secondary', label: 'Executed' },
};

export function AgentToolCall({ toolCall, onApprove, onReject }: AgentToolCallProps) {
  const status = statusVariant[toolCall.status] ?? statusVariant.pending;
  const isPending = toolCall.status === 'pending';
  const isWriteFile = toolCall.name === 'write_file';

  // For write_file, show a compact summary instead of raw JSON
  const args = toolCall.args as Record<string, unknown> | undefined;
  const filePath = args?.filePath as string | undefined;
  const fileName = filePath?.split('/').pop();

  return (
    <Collapsible className="my-1 mx-2 min-w-0">
      <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md border border-border/50 bg-muted/20 px-3 py-2 text-xs hover:bg-muted/40 transition-colors group min-w-0">
        <Wrench className="size-3.5 text-muted-foreground shrink-0" />
        <span className="font-medium truncate min-w-0">
          {isWriteFile && fileName ? `write_file → ${fileName}` : toolCall.name}
        </span>
        <Badge variant={status.variant} className="ml-auto shrink-0">
          {status.label}
        </Badge>
        <ChevronRight className={cn(
          'size-3 text-muted-foreground transition-transform duration-200 shrink-0',
          'group-data-[state=open]:rotate-90',
        )} />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200">
        <div className="border border-t-0 border-border/50 rounded-b-md bg-muted/10 px-3 py-2 space-y-2 min-w-0 overflow-hidden">
          {/* Arguments */}
          {args && Object.keys(args).length > 0 && (
            <div className="min-w-0">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Arguments
              </span>
              <pre className="mt-1 overflow-x-auto rounded bg-[oklch(0.13_0.004_228.8)] p-2 text-xs leading-relaxed whitespace-pre-wrap break-all max-h-[200px] overflow-y-auto">
                {JSON.stringify(args, null, 2)}
              </pre>
            </div>
          )}

          {/* Approval buttons for write_file */}
          {isPending && onApprove && onReject && (
            <div className="flex items-center gap-2 pt-1">
              <Button size="sm" className="h-7 text-xs" onClick={() => onApprove(toolCall.id)}>
                <Check className="size-3 mr-1" />
                Accept
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-destructive hover:text-destructive"
                onClick={() => onReject(toolCall.id)}
              >
                <X className="size-3 mr-1" />
                Reject
              </Button>
            </div>
          )}

          {/* Result */}
          {toolCall.result && (
            <div className="min-w-0">
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Result
              </span>
              <pre className="mt-1 overflow-x-auto rounded bg-[oklch(0.13_0.004_228.8)] p-2 text-xs leading-relaxed whitespace-pre-wrap break-all max-h-[200px] overflow-y-auto">
                {toolCall.result}
              </pre>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
