/**
 * PlanModeCard -- inline card in chat stream showing agent-generated plan.
 *
 * States:
 * - pending: full card with Approve/Edit/Reject actions
 * - approved: green left border accent, "Approved" badge, actions hidden
 * - rejected: dimmed to 50% opacity, "Rejected" badge, strikethrough heading
 * - executing: pulsing indicator badge
 * - completed: green checkmark badge
 *
 * Collapsed by default, showing first 3 lines + "Show full plan" link.
 */
import { useState, useCallback } from 'react';
import { Check, X, Pencil, Loader2, CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { Card, CardHeader, CardContent, CardFooter } from '@renderer/components/ui/card';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import { Markdown } from '@renderer/components/agent/StreamMarkdown';
import { useAppStore } from '@renderer/stores';
import { executePlan } from '@renderer/hooks/useAgent';
import { cn } from '@renderer/lib/utils';

interface PlanModeCardProps {
  sessionId: string;
  plan: {
    id: string;
    content: string;
    status: 'pending' | 'approved' | 'rejected' | 'executing' | 'completed';
  };
}

export function PlanModeCard({ sessionId, plan }: PlanModeCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(plan.content);

  const updatePlanStatus = useAppStore((s) => s.updatePlanStatus);
  const setActivePlan = useAppStore((s) => s.setActivePlan);

  const isPending = plan.status === 'pending';
  const isApproved = plan.status === 'approved';
  const isRejected = plan.status === 'rejected';
  const isExecuting = plan.status === 'executing';
  const isCompleted = plan.status === 'completed';

  // Get first 3 lines for collapsed view
  const contentLines = plan.content.split('\n');
  const collapsedContent = contentLines.slice(0, 3).join('\n');
  const hasMoreContent = contentLines.length > 3;

  const handleApprove = useCallback(() => {
    executePlan(sessionId);
  }, [sessionId]);

  const handleReject = useCallback(() => {
    updatePlanStatus(sessionId, 'rejected');
  }, [sessionId, updatePlanStatus]);

  const handleEditSave = useCallback(() => {
    // Update the plan content with edits
    setActivePlan(sessionId, {
      id: plan.id,
      content: editContent,
      status: 'pending',
    });
    setIsEditing(false);
  }, [sessionId, plan.id, editContent, setActivePlan]);

  const handleEditCancel = useCallback(() => {
    setEditContent(plan.content);
    setIsEditing(false);
  }, [plan.content]);

  const toggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  return (
    <div
      className={cn(
        'px-2 py-1.5 transition-all duration-200',
        isRejected && 'opacity-50',
      )}
    >
      <Card
        className={cn(
          'border-primary/30',
          isApproved && 'border-l-4 border-l-green-500',
          isCompleted && 'border-l-4 border-l-green-500',
        )}
        size="sm"
      >
        <CardHeader>
          <div className="flex items-center justify-between">
            <h3
              className={cn(
                'text-ide-heading font-semibold',
                isRejected && 'line-through',
              )}
            >
              Proposed Plan
            </h3>
            <StatusBadge status={plan.status} />
          </div>
        </CardHeader>

        <CardContent>
          {isEditing ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className={cn(
                  'w-full resize-none rounded-md border border-input bg-input/20 px-3 py-2 text-[13px] leading-relaxed',
                  'placeholder:text-muted-foreground outline-none',
                  'focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30',
                  'dark:bg-input/30',
                )}
                rows={Math.min(contentLines.length + 2, 15)}
                autoFocus
              />
              <div className="flex items-center gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={handleEditCancel}>
                  Cancel
                </Button>
                <Button variant="default" size="sm" onClick={handleEditSave}>
                  Save Changes
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="transition-all duration-200 ease-in-out">
                <Markdown
                  content={isExpanded || !hasMoreContent ? plan.content : collapsedContent}
                  className="text-[13px] leading-relaxed"
                />
              </div>
              {hasMoreContent && (
                <button
                  onClick={toggleExpand}
                  className="mt-2 flex items-center gap-1 text-xs text-primary hover:text-primary/80 transition-colors cursor-pointer"
                >
                  {isExpanded ? (
                    <>
                      <ChevronDown className="size-3" />
                      Hide full plan
                    </>
                  ) : (
                    <>
                      <ChevronRight className="size-3" />
                      Show full plan ({contentLines.length - 3} more lines)
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </CardContent>

        {/* Action buttons -- only visible when pending and not editing */}
        {isPending && !isEditing && (
          <CardFooter className="gap-2">
            <Button size="sm" onClick={handleApprove}>
              <Check className="size-3.5 mr-1" />
              Approve Plan
            </Button>
            <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
              <Pencil className="size-3.5 mr-1" />
              Edit Plan
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:text-destructive"
              onClick={handleReject}
            >
              <X className="size-3.5 mr-1" />
              Reject Plan
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
}

// ── Status badge ─────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'pending':
      return <Badge variant="outline">Pending</Badge>;
    case 'approved':
      return (
        <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
          Approved
        </Badge>
      );
    case 'rejected':
      return <Badge variant="destructive">Rejected</Badge>;
    case 'executing':
      return (
        <Badge className="bg-primary/20 text-primary border-primary/30">
          <Loader2 className="size-2.5 mr-1 animate-spin" />
          Executing
        </Badge>
      );
    case 'completed':
      return (
        <Badge className="bg-green-500/20 text-green-400 border-green-500/30">
          <CheckCircle2 className="size-2.5 mr-1" />
          Completed
        </Badge>
      );
    default:
      return null;
  }
}
