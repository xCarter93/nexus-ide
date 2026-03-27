/**
 * AgentMessage -- renders a single message in the chat.
 *
 * User messages: right-aligned, card background.
 * Assistant messages: left-aligned, streamdown markdown.
 * Tool result messages: muted collapsible block.
 * System messages: hidden by default (parent controls visibility).
 *
 * Also exports groupMessages utility for collapsing consecutive
 * exploring tool calls into AgentExploringGroup sections, and
 * git badge extraction for assistant messages.
 */
import { useMemo } from 'react';
import type { AgentMessage as AgentMessageType } from '@nexus-ide/shared';
import { Markdown } from '@renderer/components/agent/StreamMarkdown';
import { cn } from '@renderer/lib/utils';
import { getToolMeta } from './AgentToolRegistry';
import { AgentExploringGroup, type ExploringToolItem } from './AgentExploringGroup';
import { extractGitActivity, AgentGitBadges } from './AgentGitBadges';

// ---------- Exploring group types & utility ----------

export interface MessageDisplayItem {
  type: 'message' | 'exploring_group' | 'tool_call';
  message?: AgentMessageType;
  exploringItems?: ExploringToolItem[];
  isStreaming?: boolean;
}

/**
 * Groups consecutive exploring tool-result messages into single
 * AgentExploringGroup display items. Non-exploring messages pass through.
 */
export function groupMessages(
  messages: AgentMessageType[],
  isStreaming: boolean,
): MessageDisplayItem[] {
  const result: MessageDisplayItem[] = [];
  let currentExploringGroup: ExploringToolItem[] = [];

  for (const msg of messages) {
    // Check if this is an exploring tool result
    if (msg.role === 'tool_result' && msg.toolName) {
      const meta = getToolMeta(msg.toolName);
      if (meta.isExploring) {
        let args: Record<string, unknown> = {};
        if (msg.toolArgs) {
          try {
            args = JSON.parse(msg.toolArgs);
          } catch {
            // ignore parse errors
          }
        }
        currentExploringGroup.push({
          id: msg.id,
          toolName: msg.toolName,
          args,
          status: 'done',
        });
        continue;
      }
    }

    // Flush any accumulated exploring group
    if (currentExploringGroup.length > 0) {
      result.push({
        type: 'exploring_group',
        exploringItems: [...currentExploringGroup],
        isStreaming: false,
      });
      currentExploringGroup = [];
    }

    // Non-exploring message
    if (msg.role === 'tool_result' && msg.toolName) {
      result.push({ type: 'tool_call', message: msg });
    } else {
      result.push({ type: 'message', message: msg });
    }
  }

  // Flush trailing exploring group (may still be streaming)
  if (currentExploringGroup.length > 0) {
    result.push({
      type: 'exploring_group',
      exploringItems: [...currentExploringGroup],
      isStreaming,
    });
  }

  return result;
}

// ---------- Hooks ----------

/**
 * Memoized hook for grouping messages with exploring group collapsing.
 */
export function useGroupedMessages(
  messages: AgentMessageType[],
  isStreaming: boolean,
): MessageDisplayItem[] {
  return useMemo(
    () => groupMessages(messages, isStreaming),
    [messages, isStreaming],
  );
}

// ---------- Component ----------

interface AgentMessageProps {
  message: AgentMessageType;
  isStreaming?: boolean;
  streamingContent?: string;
}

export function AgentMessage({ message, isStreaming, streamingContent }: AgentMessageProps) {
  const content = isStreaming && streamingContent != null ? streamingContent : message.content;

  // System messages are hidden by default -- parent controls visibility
  if (message.role === 'system') {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-1 duration-150 px-2 py-1">
        <div className="rounded-md bg-muted/30 px-3 py-2 text-xs text-muted-foreground italic">
          <span className="font-medium">System:</span> {content}
        </div>
      </div>
    );
  }

  // Tool result messages
  if (message.role === 'tool_result') {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-1 duration-150 px-2 py-1">
        <div className="rounded-md bg-muted/20 border border-border/50 px-3 py-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="font-medium text-[11px] uppercase tracking-wider">
              Tool Result
            </span>
            {message.toolName && (
              <span className="text-[11px] text-muted-foreground/70">
                ({message.toolName})
              </span>
            )}
          </div>
          <pre className="whitespace-pre-wrap text-xs leading-relaxed overflow-x-auto">
            {content}
          </pre>
        </div>
      </div>
    );
  }

  // User messages: right-aligned with accent bubble
  if (message.role === 'user') {
    return (
      <div className="animate-in fade-in slide-in-from-bottom-1 duration-150 flex justify-end px-2 py-1.5">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary/15 border border-primary/20 px-3.5 py-2">
          <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
            {content}
          </p>
        </div>
      </div>
    );
  }

  // Assistant messages: left-aligned with markdown rendering + git badges
  const gitActivities = extractGitActivity([message]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-1 duration-150 flex justify-start px-2 py-1.5">
      <div className={cn('max-w-[90%] rounded-2xl rounded-bl-sm bg-muted/40 border border-border/50 px-3.5 py-2', isStreaming && 'animate-pulse-subtle')}>
        <Markdown
          content={content}
          className="text-[13px] leading-relaxed"
        />
        {isStreaming && (
          <span className="inline-block w-1.5 h-4 bg-foreground/70 animate-pulse ml-0.5 align-text-bottom" />
        )}
        {gitActivities.length > 0 && (
          <AgentGitBadges
            activities={gitActivities}
            onCommitClick={() => {
              // Navigate to diff viewer -- will be fully wired in Plan 09
            }}
            onPrClick={() => {
              // Open PR URL externally -- will be fully wired in Plan 09
            }}
          />
        )}
      </div>
    </div>
  );
}
