/**
 * AgentSystemPrompt -- collapsible system prompt textarea editor.
 *
 * Per-session customization of the agent's system prompt.
 * Uses shadcn Collapsible with a rotating chevron trigger.
 * Debounced (500ms) updates to both store and SQLite persistence.
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@renderer/components/ui/collapsible';
import { Textarea } from '@renderer/components/ui/textarea';
import { useAppStore } from '@renderer/stores';
import { cn } from '@renderer/lib/utils';

interface AgentSystemPromptProps {
  sessionId: string;
}

export function AgentSystemPrompt({ sessionId }: AgentSystemPromptProps) {
  const systemPrompt = useAppStore(
    (s) => s.agentSessions[sessionId]?.systemPrompt ?? '',
  );
  const [localValue, setLocalValue] = useState(systemPrompt);
  const [isOpen, setIsOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync local value when store changes externally
  useEffect(() => {
    setLocalValue(systemPrompt);
  }, [systemPrompt]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      setLocalValue(value);

      // Debounce store + persistence update (500ms)
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        useAppStore
          .getState()
          .updateAgentSession(sessionId, { systemPrompt: value });

        // Persist to SQLite
        const session = useAppStore.getState().agentSessions[sessionId];
        if (session) {
          window.nexus.invoke('agent:save-session', {
            id: session.id,
            providerId: session.providerId,
            modelId: session.modelId,
            title: session.title,
            status: session.status,
            projectId: session.projectId,
            canvasNodeId: session.canvasNodeId,
            createdAt: session.createdAt,
            updatedAt: Date.now(),
          });
        }
      }, 500);
    },
    [sessionId],
  );

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors">
        <ChevronDown
          className={cn(
            'size-3 transition-transform duration-200',
            !isOpen && '-rotate-90',
          )}
        />
        System prompt
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="px-2 pb-2">
          <Textarea
            value={localValue}
            onChange={handleChange}
            placeholder="Enter a system prompt to define this agent's behavior..."
            className="min-h-[80px] max-h-[200px] resize-y text-[13px] bg-background/50"
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
