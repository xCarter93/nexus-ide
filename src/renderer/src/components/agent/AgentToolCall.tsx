/**
 * AgentToolCall -- inline tool call display with expand/collapse.
 *
 * Uses AgentToolRegistry for consistent icon, title, and subtitle display.
 * Expandable to show arguments (JSON pretty-printed) and result.
 * Read-only (isExploring) tools default collapsed; write tools default expanded.
 * For write_file tool calls awaiting approval, shows Accept/Reject buttons.
 */
import { useState } from 'react';
import type { PendingToolCall } from '@nexus-ide/shared';
import { ChevronRight, ChevronDown, Check, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { cn } from '@renderer/lib/utils';
import { getToolMeta } from './AgentToolRegistry';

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

/**
 * Build a summary string for the tool result based on tool type.
 */
function buildToolResultSummary(
  toolName: string,
  args: Record<string, unknown>,
  result: string | undefined,
  displayName: string,
): string {
  const extractFilename = (a: Record<string, unknown>): string => {
    const fp = (a.file_path ?? a.filePath ?? a.path ?? '') as string;
    return fp.split('/').pop() || fp;
  };

  switch (toolName) {
    case 'read_file':
      return `Read ${extractFilename(args)}`;
    case 'write_file':
      return `Wrote ${extractFilename(args)}`;
    case 'execute_command': {
      const cmd = (args.command ?? '') as string;
      return `Ran: ${cmd.length > 60 ? cmd.slice(0, 57) + '...' : cmd}`;
    }
    case 'search_files':
    case 'grep': {
      if (result) {
        const lineCount = result.split('\n').filter(Boolean).length;
        return `${lineCount} results`;
      }
      return displayName;
    }
    case 'list_files':
    case 'list_directory':
      return `Listed ${(args.path as string) || '.'}`;
    default:
      // MCP tools (contains __)
      if (toolName.includes('__')) {
        return displayName;
      }
      return displayName;
  }
}

export function AgentToolCall({ toolCall, onApprove, onReject }: AgentToolCallProps) {
  const status = statusVariant[toolCall.status] ?? statusVariant.pending;
  const isPending = toolCall.status === 'pending';

  const args = (toolCall.args ?? {}) as Record<string, unknown>;
  const meta = getToolMeta(toolCall.name);
  const Icon = meta.icon;
  const toolStatus = toolCall.status === 'executed' ? 'done' : toolCall.status === 'pending' ? 'pending' : 'running';
  const title = meta.title(args, toolStatus);
  const subtitle = meta.subtitle(args);

  // Read-only (isExploring) tools default collapsed; write tools default expanded
  const defaultOpen = !meta.isExploring;
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const summaryText = buildToolResultSummary(toolCall.name, args, toolCall.result, meta.displayName);

  return (
    <div className="my-1 mx-2 min-w-0">
      {/* Header / trigger row */}
      <button
        type="button"
        className="flex w-full items-center gap-2 rounded-md border border-border/50 bg-muted/20 px-3 py-2 text-xs hover:bg-muted/40 transition-colors cursor-pointer"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
      >
        <Icon className="size-3.5 text-muted-foreground shrink-0" />
        <span className="sr-only">{meta.displayName}</span>
        <span className="font-medium truncate min-w-0">
          {title}
          {subtitle ? ` ${subtitle}` : ''}
        </span>
        {toolCall.result && (
          <span
            data-tool-result-summary
            className="text-muted-foreground truncate min-w-0"
          >
            {summaryText}
          </span>
        )}
        <Badge variant={status.variant} className="ml-auto shrink-0">
          {status.label}
        </Badge>
        {isOpen ? (
          <ChevronDown className={cn('size-3 text-muted-foreground shrink-0')} />
        ) : (
          <ChevronRight className={cn('size-3 text-muted-foreground shrink-0')} />
        )}
      </button>

      {/* Collapsible content */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="border border-t-0 border-border/50 rounded-b-md bg-muted/10 px-3 py-2 space-y-2 min-w-0 overflow-hidden">
              {/* Arguments */}
              {Object.keys(args).length > 0 && (
                <div className="min-w-0">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Arguments
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded bg-[oklch(0.13_0.004_228.8)] p-2 text-xs leading-relaxed whitespace-pre-wrap break-all max-h-[200px] overflow-y-auto">
                    {JSON.stringify(args, null, 2)}
                  </pre>
                </div>
              )}

              {/* Approval buttons for pending tool calls */}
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
                  <pre className="font-mono text-[11px] text-muted-foreground max-h-[200px] overflow-y-auto bg-card rounded p-2 mt-2 whitespace-pre-wrap break-all">
                    {toolCall.result}
                  </pre>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
