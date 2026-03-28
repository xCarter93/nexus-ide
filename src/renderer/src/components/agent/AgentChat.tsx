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
 * - Edit pencil on user messages (hover) -- replaces bubble with MessageEdit
 * - Fork button on assistant messages (hover) -- creates new session branch
 * - Previous attempt collapsible section after edited messages
 * - Accessibility: role="log", aria-live="polite"
 */
import { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowDown, Eye, EyeOff, FileCode, Pencil, ListChecks, GitMerge, RotateCcw } from 'lucide-react';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import { Button } from '@renderer/components/ui/button';
import { Badge } from '@renderer/components/ui/badge';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@renderer/components/ui/collapsible';
import { useAppStore } from '@renderer/stores';
import { useAgentStream, loadSessionMessages } from '@renderer/hooks/useAgent';
import { AgentMessage, useGroupedMessages, type MessageDisplayItem } from '@renderer/components/agent/AgentMessage';
import { AgentExploringGroup } from '@renderer/components/agent/AgentExploringGroup';
import { AgentToolCall } from '@renderer/components/agent/AgentToolCall';
import { AgentInput } from '@renderer/components/agent/AgentInput';
import { AgentSystemPrompt } from '@renderer/components/agent/AgentSystemPrompt';
import { CommandApproval } from '@renderer/components/agent/CommandApproval';
import { MessageEdit } from '@renderer/components/agent/MessageEdit';
import { ChatFork } from '@renderer/components/agent/ChatFork';
import { PlanModeCard } from '@renderer/components/agent/PlanModeCard';
import { AgentStatusCard } from '@renderer/components/agent/AgentStatusCard';
import { AgentQueueIndicator } from '@renderer/components/agent/AgentQueueIndicator';
import { sendAgentMessage } from '@renderer/hooks/useAgent';
import { toast } from 'sonner';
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
  const [editingMessageIndex, setEditingMessageIndex] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = session?.messages ?? [];
  const streamingContent = session?.streamingContent ?? '';
  const isStreaming = session?.isStreaming ?? false;
  const status = session?.status ?? 'idle';
  const pendingToolCalls = session?.pendingToolCalls ?? [];
  const pendingDiffs = session?.pendingDiffs ?? [];
  const previousAttempt = session?.previousAttempt;
  const activePlan = session?.activePlan;
  const planMode = session?.planMode ?? false;
  const worktreeBranch = session?.worktreeBranch ?? null;
  const hasWorktree = !!worktreeBranch;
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

  // Tool call approval handlers (for write_file and other non-command tools)
  const handleToolApprove = useCallback((toolCallId: string) => {
    useAppStore.getState().updatePendingToolCall(sessionId, toolCallId, { status: 'approved' });
    window.nexus.invoke('agent:submit-tool-result', sessionId, toolCallId, 'approved');
  }, [sessionId]);

  const handleToolReject = useCallback((toolCallId: string) => {
    useAppStore.getState().updatePendingToolCall(sessionId, toolCallId, { status: 'rejected' });
    window.nexus.invoke('agent:submit-tool-result', sessionId, toolCallId, 'rejected: user denied file write');
  }, [sessionId]);

  const rollbackWithUndo = useCallback((msgSessionId: string, messageId: string) => {
    const removedMessages = useAppStore.getState().rollbackToMessage(msgSessionId, messageId);
    if (removedMessages.length === 0) return;
    toast('Rolled back', {
      description: `Removed ${removedMessages.length} message${removedMessages.length !== 1 ? 's' : ''}`,
      action: {
        label: 'Undo',
        onClick: () => {
          useAppStore.getState().restoreMessages(msgSessionId, removedMessages);
        },
      },
      duration: 5000,
    });
  }, []);

  // Filter messages based on system message visibility
  const visibleMessages = showSystemMessages
    ? messages
    : messages.filter((m) => m.role !== 'system');

  // Group consecutive exploring tool calls into collapsed sections
  const groupedItems = useGroupedMessages(visibleMessages, isStreaming);

  // Find the last assistant message index from grouped items for pending tool calls placement
  const lastAssistantIndex = groupedItems.reduce(
    (last, item, i) => (item.type === 'message' && item.message?.role === 'assistant' ? i : last),
    -1,
  );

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
      {/* System prompt editor + plan mode indicator */}
      <div className="border-b border-border/30">
        <div className="flex items-center justify-between">
          <AgentSystemPrompt sessionId={sessionId} />
          {planMode && (
            <Badge variant="outline" className="mr-2 gap-1 text-[10px] shrink-0">
              <ListChecks className="size-2.5" />
              Plan Mode
            </Badge>
          )}
        </div>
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
            {groupedItems.map((item, index) => {
              // Exploring group rendering
              if (item.type === 'exploring_group' && item.exploringItems) {
                return (
                  <div key={`exploring-${item.exploringItems[0]?.id ?? index}`} className="px-2 py-1">
                    <AgentExploringGroup
                      items={item.exploringItems}
                      isStreaming={item.isStreaming ?? false}
                    />
                  </div>
                );
              }

              // Non-exploring tool_call items rendered individually
              if (item.type === 'tool_call' && item.message) {
                const toolMsg = item.message;
                return (
                  <div key={toolMsg.id}>
                    <AgentMessage message={toolMsg} />
                  </div>
                );
              }

              const message = item.message;
              if (!message) return null;

              // Find the original index in visibleMessages for editingMessageIndex
              const originalIndex = visibleMessages.indexOf(message);

              return (
                <div key={message.id}>
                  {/* User message with edit pencil on hover */}
                  {message.role === 'user' && editingMessageIndex === originalIndex ? (
                    <div className="px-2 py-1.5 flex justify-end">
                      <div className="max-w-[85%]">
                        <MessageEdit
                          sessionId={sessionId}
                          messageIndex={originalIndex}
                          originalText={message.content}
                          onCancel={() => setEditingMessageIndex(null)}
                        />
                      </div>
                    </div>
                  ) : message.role === 'user' ? (
                    <div className="group relative">
                      <AgentMessage message={message} />
                      {/* Edit pencil -- visible on hover */}
                      <button
                        onClick={() => setEditingMessageIndex(originalIndex)}
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 inline-flex items-center justify-center size-6 rounded-sm text-muted-foreground hover:text-foreground"
                        aria-label="Edit message"
                      >
                        <Pencil className="size-3" />
                      </button>
                    </div>
                  ) : message.role === 'assistant' ? (
                    <div className="group relative">
                      <AgentMessage
                        message={message}
                        onCommitClick={(hash) => {
                          const project = useAppStore.getState().openProjects.find((p) => p.id === session.projectId);
                          if (project) {
                            useAppStore.getState().openCommitDiffTab(project.rootPath, hash);
                          }
                        }}
                        onPrClick={(url) => {
                          window.nexus.invoke('shell:open-external', url);
                        }}
                      />
                      {/* Fork + Rollback buttons -- visible on hover */}
                      <div className="absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity duration-150 flex items-center gap-1">
                        <ChatFork sessionId={sessionId} messageIndex={originalIndex} />
                        <button
                          onClick={() => rollbackWithUndo(sessionId, message.id)}
                          className="inline-flex items-center justify-center size-6 rounded-sm text-muted-foreground/60 hover:text-muted-foreground transition-opacity duration-150"
                          aria-label="Roll back to this message"
                          title="Roll back to this message"
                        >
                          <RotateCcw className="size-3" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <AgentMessage message={message} />
                  )}

                  {/* Previous attempt section -- shown after the last grouped item if session has previousAttempt */}
                  {previousAttempt &&
                    previousAttempt.length > 0 &&
                    index === groupedItems.length - 1 && (
                      <div className="px-2 py-1">
                        <Collapsible>
                          <CollapsibleTrigger className="flex items-center gap-1.5 text-[11px] text-ide-label text-muted-foreground hover:text-foreground transition-colors cursor-pointer py-1">
                            <span>Previous attempt ({previousAttempt.length} messages)</span>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="flex flex-col gap-1 mt-1 opacity-60">
                              {previousAttempt.map((msg) => (
                                <AgentMessage key={msg.id} message={msg} />
                              ))}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </div>
                    )}

                  {/* Render tool calls after the last assistant message */}
                  {message.role === 'assistant' &&
                    index === lastAssistantIndex &&
                    pendingToolCalls.map((tc) => {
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
                      return (
                        <AgentToolCall
                          key={tc.id}
                          toolCall={tc}
                          sessionId={sessionId}
                          onApprove={tc.status === 'pending' ? handleToolApprove : undefined}
                          onReject={tc.status === 'pending' ? handleToolReject : undefined}
                        />
                      );
                    })}

                  {/* Render pending diffs after the last assistant message */}
                  {message.role === 'assistant' &&
                    index === lastAssistantIndex &&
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
              );
            })}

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
                onCommitClick={(hash) => {
                  const project = useAppStore.getState().openProjects.find((p) => p.id === session.projectId);
                  if (project) {
                    useAppStore.getState().openCommitDiffTab(project.rootPath, hash);
                  }
                }}
                onPrClick={(url) => {
                  window.nexus.invoke('shell:open-external', url);
                }}
              />
            )}

            {/* Plan mode card -- shown when session has an active plan */}
            {activePlan && (
              <PlanModeCard sessionId={sessionId} plan={activePlan} />
            )}

            {/* Review Changes banner -- shown when agent has a worktree and is idle */}
            {hasWorktree && status === 'idle' && (
              <div className="mx-2 my-1.5 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs">
                  <GitMerge className="size-3.5 text-primary" />
                  <span className="text-muted-foreground">
                    Changes on <span className="font-mono text-foreground">{worktreeBranch}</span>
                  </span>
                </div>
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => useAppStore.getState().showWorktreeMerge(sessionId)}
                >
                  Review Changes
                </Button>
              </div>
            )}

            {/* Working indicator -- shown when agent is processing but no text yet */}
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

      {/* Status Card -- between messages and input */}
      <AgentStatusCard
        sessionId={sessionId}
        isStreaming={isStreaming}
        changedFiles={session.changedFiles ?? []}
        onStop={() => {
          window.nexus.invoke('agent:abort-session', sessionId);
        }}
        onReviewChanges={() => {
          useAppStore.getState().showWorktreeMerge(sessionId);
        }}
        onFileClick={(filePath) => {
          // Switch to IDE mode and open file in editor
          if (session.projectId) {
            useAppStore.getState().setActiveProject(session.projectId);
            const ext = filePath.split('.').pop() ?? '';
            useAppStore.getState().openTab({
              filePath,
              language: ext,
              projectId: session.projectId,
              isPreview: true,
            });
          }
        }}
      />

      {/* Input */}
      <AgentInput sessionId={sessionId} />

      {/* Queue Indicator -- below input area */}
      {(session.messageQueue?.length ?? 0) > 0 && (
        <AgentQueueIndicator
          sessionId={sessionId}
          queue={session.messageQueue}
          onRemove={(itemId) => {
            useAppStore.getState().cancelQueueItem(sessionId, itemId);
          }}
          onSendNow={(itemId) => {
            const item = session.messageQueue.find((q) => q.id === itemId);
            if (item) {
              useAppStore.getState().cancelQueueItem(sessionId, itemId);
              sendAgentMessage(sessionId, item.text);
            }
          }}
        />
      )}
    </div>
  );
}
