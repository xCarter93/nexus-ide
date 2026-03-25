/**
 * MessageQueue -- displays queued message chips below the input area.
 *
 * Shows cancellable chips for each queued message. Max 5 visible with "+N more" overflow.
 * Chips appear/disappear with opacity transitions.
 */
import { X } from 'lucide-react';
import { useAppStore } from '@renderer/stores';

interface MessageQueueProps {
  sessionId: string;
}

export function MessageQueue({ sessionId }: MessageQueueProps) {
  const queue = useAppStore(
    (s) => s.agentSessions[sessionId]?.messageQueue ?? [],
  );
  const cancelQueueItem = useAppStore((s) => s.cancelQueueItem);

  if (queue.length === 0) return null;

  const visible = queue.slice(0, 5);
  const overflow = queue.length - visible.length;

  return (
    <div className="flex flex-wrap items-center gap-1 px-2 pb-1.5">
      {visible.map((item) => (
        <div
          key={item.id}
          className="flex items-center gap-1 h-6 bg-muted rounded-[var(--radius-sm)] px-2 text-ide-label transition-opacity duration-150 ease-out animate-in fade-in"
        >
          <span className="truncate max-w-[120px] text-[11px]">
            {item.text.length > 30 ? `${item.text.slice(0, 30)}...` : item.text}
          </span>
          <button
            onClick={() => cancelQueueItem(sessionId, item.id)}
            className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
            aria-label={`Cancel queued message: ${item.text.slice(0, 20)}`}
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
      {overflow > 0 && (
        <span className="text-[11px] text-ide-label text-muted-foreground px-1">
          +{overflow} more
        </span>
      )}
    </div>
  );
}
