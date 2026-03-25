/**
 * ChatFork -- fork button shown on hover over assistant messages.
 *
 * Creates a new session branching from this message, copies history up to this point.
 */
import { GitFork } from 'lucide-react';
import { forkConversation } from '@renderer/hooks/useAgent';

interface ChatForkProps {
  sessionId: string;
  messageIndex: number;
}

export function ChatFork({ sessionId, messageIndex }: ChatForkProps) {
  return (
    <button
      onClick={() => forkConversation(sessionId, messageIndex)}
      className="inline-flex items-center justify-center size-6 rounded-sm text-muted-foreground hover:text-foreground transition-colors"
      aria-label="Fork conversation from this message"
    >
      <GitFork className="size-3.5" />
    </button>
  );
}
