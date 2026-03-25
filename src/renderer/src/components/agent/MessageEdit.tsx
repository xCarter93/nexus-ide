/**
 * MessageEdit -- inline textarea for editing a previous user message.
 *
 * Replaces the message bubble content when user clicks the edit pencil.
 * "Save & Resend" commits the edit and re-runs the conversation from that point.
 * "Discard Edit" or Escape cancels and restores the original message.
 */
import { useState, useRef, useEffect, useCallback, type KeyboardEvent } from 'react';
import { Button } from '@renderer/components/ui/button';
import { editAndResendMessage } from '@renderer/hooks/useAgent';

interface MessageEditProps {
  sessionId: string;
  messageIndex: number;
  originalText: string;
  onCancel: () => void;
}

export function MessageEdit({ sessionId, messageIndex, originalText, onCancel }: MessageEditProps) {
  const [text, setText] = useState(originalText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-focus with cursor at end
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, []);

  const handleSave = useCallback(() => {
    if (!text.trim()) return;
    editAndResendMessage(sessionId, messageIndex, text.trim());
    onCancel();
  }, [sessionId, messageIndex, text, onCancel]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    },
    [onCancel],
  );

  return (
    <div className="flex flex-col gap-2 w-full">
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        className="w-full resize-none rounded-md border border-input bg-input/20 px-3 py-2 text-[13px] leading-relaxed placeholder:text-muted-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 dark:bg-input/30"
        style={{ minHeight: '60px', maxHeight: '200px' }}
        rows={3}
      />
      <div className="flex items-center gap-2">
        <Button size="sm" className="h-7 text-xs" onClick={handleSave}>
          Save & Resend
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onCancel}>
          Discard Edit
        </Button>
      </div>
    </div>
  );
}
