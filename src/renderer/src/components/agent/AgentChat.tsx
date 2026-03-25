/**
 * AgentChat -- shared chat surface for both sidebar and expanded canvas node.
 *
 * Layout (flex column, full height):
 * 1. System message toggle
 * 2. ScrollArea (flex-1): messages via AgentMessage + inline AgentToolCall blocks
 * 3. AgentInput at bottom
 *
 * Features:
 * - Auto-scroll to bottom on new messages (pauses when user scrolls up)
 * - "Scroll to bottom" button when not at bottom
 * - Empty state when no messages
 * - Subscribes to IPC stream events via useAgentStream
 * - Accessibility: role="log", aria-live="polite"
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowDown, Eye, EyeOff, FileCode } from 'lucide-react';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import { useAgentStream, loadSessionMessages } from '@renderer/hooks/useAgent';
import { AgentMessage } from '@renderer/components/agent/AgentMessage';
import { AgentToolCall } from '@renderer/components/agent/AgentToolCall';
import { AgentInput } from '@renderer/components/agent/AgentInput';
import { AgentSystemPrompt } from '@renderer/components/agent/AgentSystemPrompt';
import { CommandApproval } from '@renderer/components/agent/CommandApproval';
import { cn } from '@renderer/lib/utils';

interface AgentChatProps {
  sessionId: string;
  compact?: boolean;
}

export function AgentChat({ sessionId, compact }: AgentChatProps) {
  // Subscribe to IPC stream events
  useAgentStream(sessionId);

  const session = useAppStore((s) => s.agentSessions[sessionId]);

  const [showSystemMessages, setShowSystemMessages] = useState(false);
  const [isAtBottom, setIsAtBottom] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = session?.messages ?? [];
  const streamingContent = session?.streamingContent ?? '';
  const isStreaming = session?.isStreaming ?? false;
  const status = session?.status ?? 'idle';
  const pendingToolCalls = session?.pendingToolCalls ?? [];
  const pendingDiffs = session?.pendingDiffs ?? [];
  const isWorking = status === 'streaming' || status === 'tool_executing';

  // Lazy-load messages from SQLite if session was hydrated without them
  useEffect(() => {
    if (sessionId) {
      loadSessionMessages(sessionId);
    }
  }, [sessionId]);

  // Auto-scroll to bottom on new messages (if user hasn't scrolled up)
  useEffect(() => {
    if (isAtBottom && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, streamingContent, isAtBottom]);

  // Track scroll position to determine if at bottom
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    // Check if we find the actual scrollable viewport
    const viewport = target.querySelector('[data-slot="scroll-area-viewport"]') as HTMLElement | null;
    const el = viewport ?? target;
    const threshold = 40;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
    setIsAtBottom(atBottom);
  }, []);

  const scrollToBottom = useCallback(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
      setIsAtBottom(true);
    }
  }, []);

  // Filter messages based on system message visibility
  const visibleMessages = showSystemMessages
    ? messages
    : messages.filter((m) => m.role !== 'system');

  // Empty state
  if (!session || messages.length === 0) {
    return (
      <div className="flex h-full flex-col">
        {session && (
          <div className="border-b border-border/30">
            <AgentSystemPrompt sessionId={sessionId} />
          </div>
        )}
        <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
          <h3 className="text-sm font-semibold text-foreground mb-2">
            Start a conversation
          </h3>
          <p className="text-xs text-muted-foreground max-w-[260px] leading-relaxed">
            Type a message below, or connect this agent to project and terminal
            nodes to give it tools.
          </p>
        </div>
        {session && <AgentInput sessionId={sessionId} />}
      </div>
    );
  }

  return (
    <div className={cn('flex h-full flex-col', compact && 'gap-0')}>
      {/* System prompt editor */}
      <div className="border-b border-border/30">
        <AgentSystemPrompt sessionId={sessionId} />
      </div>

      {/* System message toggle */}
      {messages.some((m) => m.role === 'system') && (
        <div className="flex items-center px-2 py-1 border-b border-border/30">
          <Button
            variant="ghost"
            size="xs"
            className="text-[11px] text-muted-foreground gap-1"
            onClick={() => setShowSystemMessages((prev) => !prev)}
          >
            {showSystemMessages ? (
              <EyeOff className="size-3" />
            ) : (
              <Eye className="size-3" />
            )}
            {showSystemMessages ? 'Hide' : 'Show'} system messages
          </Button>
        </div>
      )}

      {/* Message list */}
      <div className="relative flex-1 min-h-0">
        <ScrollArea
          className="h-full"
          onScroll={handleScroll}
          ref={scrollRef}
        >
          <div
            role="log"
            aria-live="polite"
            className={cn('flex flex-col py-2', compact ? 'gap-1' : 'gap-2')}
          >
            {visibleMessages.map((message, index) => (
              <div key={message.id}>
                <AgentMessage message={message} />

                {/* Render tool calls that belong after this message */}
                {message.role === 'assistant' &&
                  pendingToolCalls
                    .filter((tc) => {
                      // Show tool calls after the assistant message that triggered them
                      // Simple heuristic: show after the last assistant message before any tool_result
                      const nextMsg = visibleMessages[index + 1];
                      return (
                        !nextMsg ||
                        nextMsg.role === 'tool_result' ||
                        nextMsg.role === 'user'
                      );
                    })
                    .map((tc) => {
                      // Render CommandApproval for execute_command tool calls awaiting approval
                      if (tc.name === 'execute_command' && tc.status === 'pending') {
                        return (
                          <CommandApproval
                            key={tc.id}
                            sessionId={sessionId}
                            toolCall={tc}
                          />
                        );
                      }
                      return <AgentToolCall key={tc.id} toolCall={tc} />;
                    })}

                {/* Render pending diffs after the last assistant message */}
                {message.role === 'assistant' &&
                  index === visibleMessages.length - 1 &&
                  pendingDiffs
                    .filter((d) => d.status === 'pending')
                    .map((d) => (
                      <div key={d.id} className="px-3 py-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[13px] text-primary gap-1.5 h-auto py-1"
                          onClick={() => {
                            useAppStore.getState().openDiffTab(sessionId, d.id);
                          }}
                        >
                          <FileCode className="size-3.5" />
                          Review changes to {d.filePath.split('/').pop()}
                        </Button>
                      </div>
                    ))}
              </div>
            ))}

            {/* Streaming partial message */}
            {isStreaming && streamingContent && (
              <AgentMessage
                message={{
                  id: '__streaming__',
                  role: 'assistant',
                  content: '',
                  timestamp: Date.now(),
                }}
                isStreaming
                streamingContent={streamingContent}
              />
            )}

            {/* Working indicator — shown when agent is processing but no text yet */}
            {isWorking && !streamingContent && (
              <div className="flex items-center gap-2 px-3 py-2">
                <div className="flex gap-1">
                  <span className="size-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:0ms]" />
                  <span className="size-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:150ms]" />
                  <span className="size-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:300ms]" />
                </div>
                <span className="text-xs text-muted-foreground">
                  {status === 'tool_executing' ? 'Reading project files...' : 'Thinking...'}
                </span>
              </div>
            )}

            {/* Scroll anchor */}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>

        {/* Scroll to bottom button */}
        {!isAtBottom && (
          <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10">
            <Button
              variant="secondary"
              size="icon-sm"
              className="rounded-full shadow-md"
              onClick={scrollToBottom}
              aria-label="Scroll to bottom"
            >
              <ArrowDown className="size-3" />
            </Button>
          </div>
        )}
      </div>

      {/* Input */}
      <AgentInput sessionId={sessionId} />
    </div>
  );
}
