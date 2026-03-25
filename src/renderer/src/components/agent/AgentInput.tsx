/**
 * AgentInput -- message input with file attach, multiline, stop/send toggle.
 *
 * - Textarea: 52px min-height, grows to 120px max with content
 * - Enter without Shift sends message; Shift+Enter inserts newline
 * - Left: ChatActionsDropdown (3-dot menu) + Paperclip icon
 * - Right: Send (ArrowUp) or Stop (Square) depending on streaming state
 * - When agent is busy: input stays enabled, sends to queue instead
 * - MessageQueue chips rendered below the input area
 */
import { useState, useCallback, useRef, type KeyboardEvent } from 'react';
import { ArrowUp, Square, Paperclip } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import { sendAgentMessage, cancelAgentStream } from '@renderer/hooks/useAgent';
import { ChatActionsDropdown } from '@renderer/components/agent/ChatActionsDropdown';
import { MessageQueue } from '@renderer/components/agent/MessageQueue';
import { cn } from '@renderer/lib/utils';

interface AgentInputProps {
  sessionId: string;
  disabled?: boolean;
}

export function AgentInput({ sessionId, disabled }: AgentInputProps) {
  const [input, setInput] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const session = useAppStore((s) => s.agentSessions[sessionId]);
  const enqueueMessage = useAppStore((s) => s.enqueueMessage);
  const isStreaming = session?.isStreaming ?? false;
  const status = session?.status ?? 'idle';
  const isBusy = status !== 'idle' && status !== 'error';

  const handleSend = useCallback(() => {
    if (!input.trim()) return;

    if (isBusy) {
      // Agent is busy -- queue the message instead of sending
      enqueueMessage(sessionId, input.trim());
    } else {
      sendAgentMessage(sessionId, input);
    }

    setInput('');
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = '52px';
    }
  }, [input, isBusy, sessionId, enqueueMessage]);

  const handleStop = useCallback(() => {
    cancelAgentStream(sessionId);
  }, [sessionId]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
      // Shift+Enter: default behavior (newline)
    },
    [handleSend],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInput(e.target.value);
      // Auto-grow textarea
      const el = e.target;
      el.style.height = '52px';
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    },
    [],
  );

  return (
    <div className="border-t border-border/50 bg-card/50">
      <div className="flex items-end gap-1 px-2 py-2">
        {/* Chat actions dropdown (3-dot menu) */}
        <ChatActionsDropdown sessionId={sessionId} />

        {/* File attach button (placeholder) */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0 text-muted-foreground"
          aria-label="Attach file"
          disabled={disabled}
          onClick={() => {
            // File attachment deferred to later phase
          }}
        >
          <Paperclip className="size-3.5" />
        </Button>

        {/* Textarea -- stays enabled while agent is busy */}
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={isBusy ? 'Queue a message...' : 'Type a message...'}
          disabled={disabled}
          rows={1}
          className={cn(
            'flex-1 resize-none rounded-md border border-input bg-input/20 px-2 py-2 text-[13px] leading-relaxed',
            'placeholder:text-muted-foreground outline-none',
            'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
            'disabled:cursor-not-allowed disabled:opacity-50',
            'dark:bg-input/30',
          )}
          style={{ minHeight: '52px', maxHeight: '120px' }}
        />

        {/* Send / Stop button with crossfade */}
        <div className="relative shrink-0 size-7">
          {isStreaming ? (
            <Button
              variant="destructive"
              size="icon-sm"
              className="absolute inset-0 transition-opacity duration-100"
              onClick={handleStop}
              aria-label="Stop Generation"
            >
              <Square className="size-3" />
            </Button>
          ) : (
            <Button
              variant="default"
              size="icon-sm"
              className="absolute inset-0 transition-opacity duration-100"
              onClick={handleSend}
              disabled={!input.trim() || disabled}
              aria-label="Send Message"
            >
              <ArrowUp className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {/* Queue chips below the input */}
      <MessageQueue sessionId={sessionId} />
    </div>
  );
}
