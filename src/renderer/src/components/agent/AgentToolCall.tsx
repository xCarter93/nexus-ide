/**
 * AgentToolCall -- inline tool call display with expand/collapse.
 *
 * Shows: icon + tool name + status badge.
 * Expandable to show arguments (JSON pretty-printed) and result.
 */
import type { PendingToolCall } from '@nexus-ide/shared';
import { Wrench, ChevronRight } from 'lucide-react';
import { Badge } from '@renderer/components/ui/badge';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@renderer/components/ui/collapsible';
import { cn } from '@renderer/lib/utils';

interface AgentToolCallProps {
  toolCall: PendingToolCall;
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

export function AgentToolCall({ toolCall }: AgentToolCallProps) {
  const status = statusVariant[toolCall.status] ?? statusVariant.pending;

  return (
    <Collapsible className="my-1 mx-2">
      <CollapsibleTrigger className="flex w-full items-center gap-2 rounded-md border border-border/50 bg-muted/20 px-3 py-2 text-xs hover:bg-muted/40 transition-colors group">
        <Wrench className="size-3.5 text-muted-foreground shrink-0" />
        <span className="font-medium truncate">{toolCall.name}</span>
        <Badge variant={status.variant} className="ml-auto shrink-0">
          {status.label}
        </Badge>
        <ChevronRight className={cn(
          'size-3 text-muted-foreground transition-transform duration-200',
          'group-data-[state=open]:rotate-90',
        )} />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200">
        <div className="border border-t-0 border-border/50 rounded-b-md bg-muted/10 px-3 py-2 space-y-2">
          {/* Arguments */}
          {toolCall.args && Object.keys(toolCall.args).length > 0 && (
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Arguments
              </span>
              <pre className="mt-1 overflow-x-auto rounded bg-[oklch(0.13_0.004_228.8)] p-2 text-xs leading-relaxed">
                {JSON.stringify(toolCall.args, null, 2)}
              </pre>
            </div>
          )}

          {/* Result */}
          {toolCall.result && (
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Result
              </span>
              <pre className="mt-1 overflow-x-auto rounded bg-[oklch(0.13_0.004_228.8)] p-2 text-xs leading-relaxed whitespace-pre-wrap">
                {toolCall.result}
              </pre>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
