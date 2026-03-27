/**
 * AgentContextIndicator -- circular SVG progress ring showing
 * context window usage with tier-based coloring.
 *
 * Color shifts: muted (<50%), amber (50-80%), red (>80%).
 * Tooltip shows absolute token count and percentage.
 */
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@renderer/components/ui/tooltip';

interface AgentContextIndicatorProps {
  usedTokens: number;
  maxTokens: number;
  size?: number;
  className?: string;
}

function getColor(usage: number): string {
  if (usage >= 0.8) return 'oklch(0.65 0.2 25)';
  if (usage >= 0.5) return 'oklch(0.75 0.15 55)';
  return 'oklch(0.723 0.014 214.4 / 60%)';
}

export function AgentContextIndicator({
  usedTokens,
  maxTokens,
  size = 16,
  className,
}: AgentContextIndicatorProps) {
  const usage = maxTokens > 0 ? usedTokens / maxTokens : 0;
  const percentage = Math.min(100, Math.round(usage * 100));
  const color = getColor(usage);

  const tooltipText = `${usedTokens.toLocaleString()} / ${maxTokens.toLocaleString()} tokens (${percentage}%)`;

  return (
    <TooltipProvider delayDuration={300}>
    <Tooltip>
      <TooltipTrigger asChild>
        <svg
          width={size}
          height={size}
          viewBox="0 0 36 36"
          className={className}
          role="img"
          aria-label={`${percentage}% context used`}
        >
          <title>{`${percentage}% context used`}</title>
          {/* Background circle */}
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke="oklch(0.723 0.014 214.4 / 20%)"
            strokeWidth={3}
          />
          {/* Progress arc */}
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={`${percentage} ${100 - percentage}`}
            strokeDashoffset={25}
            style={{ transition: 'stroke-dashoffset 300ms ease' }}
          />
        </svg>
      </TooltipTrigger>
      <TooltipContent>
        <p className="text-xs">{tooltipText}</p>
      </TooltipContent>
    </Tooltip>
    </TooltipProvider>
  );
}
