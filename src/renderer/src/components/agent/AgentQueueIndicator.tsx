/**
 * AgentQueueIndicator -- Compact pill showing queued message count with
 * per-item remove/send-now actions. Rendered below the input area.
 */
import { useState } from 'react';
import { X, Send, ChevronDown, ChevronRight } from 'lucide-react';
import type { QueueItem } from '@nexus-ide/shared';

export interface AgentQueueIndicatorProps {
  sessionId: string;
  queue: QueueItem[];
  onRemove: (itemId: string) => void;
  onSendNow: (itemId: string) => void;
}

export function AgentQueueIndicator({
  queue,
  onRemove,
  onSendNow,
}: AgentQueueIndicatorProps) {
  const [expanded, setExpanded] = useState(false);

  if (queue.length === 0) return null;

  return (
    <div className="my-1">
      {/* Pill summary */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="rounded-full bg-muted px-3 py-1 text-ide-label flex items-center gap-2 hover:bg-accent transition-colors"
      >
        {expanded ? (
          <ChevronDown className="h-3 w-3 shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0" />
        )}
        <span className="text-xs">
          {queue.length} message{queue.length !== 1 ? 's' : ''} queued
        </span>
      </button>

      {/* Expanded item list */}
      {expanded && (
        <div className="mt-1 pl-2 overflow-hidden transition-all duration-200 ease-out">
          {queue.map((item) => (
            <div key={item.id} className="flex items-center gap-2 py-1">
              <span className="text-xs text-ide-label truncate flex-1" style={{ maxWidth: '60ch' }}>
                {item.text.length > 60 ? `${item.text.slice(0, 60)}...` : item.text}
              </span>
              <button
                onClick={() => onRemove(item.id)}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Remove queued message"
              >
                <X className="h-3 w-3" />
              </button>
              <button
                onClick={() => onSendNow(item.id)}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Send message now"
              >
                <Send className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
