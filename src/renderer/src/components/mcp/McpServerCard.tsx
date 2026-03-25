import type { FC } from 'react';
import type { McpServerInfo } from '@nexus-ide/shared';
import { Play, Square, RotateCw, Trash2 } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { Badge } from '@renderer/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@renderer/components/ui/tooltip';

const STATUS_COLORS: Record<string, string> = {
  running: 'oklch(0.72 0.17 155)',
  starting: 'oklch(0.80 0.15 85)',
  stopped: 'oklch(0.55 0.01 215)',
  error: 'oklch(0.65 0.20 25)',
};

interface McpServerCardProps {
  server: McpServerInfo;
  onStart: () => void;
  onStop: () => void;
  onRestart: () => void;
  onRemove: () => void;
}

export const McpServerCard: FC<McpServerCardProps> = ({
  server,
  onStart,
  onStop,
  onRestart,
  onRemove,
}) => {
  const statusColor = STATUS_COLORS[server.status] ?? STATUS_COLORS.stopped;
  const isRunning = server.status === 'running';
  const isStarting = server.status === 'starting';

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-4 transition-colors duration-200 hover:border-primary/30">
      {/* Left: info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 shrink-0 rounded-full${isStarting ? ' animate-pulse' : ''}`}
            style={{ backgroundColor: statusColor }}
          />
          <span className="text-ide-body font-semibold truncate">{server.name}</span>
          {isRunning && server.toolCount > 0 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
              {server.toolCount} tool{server.toolCount !== 1 ? 's' : ''}
            </Badge>
          )}
        </div>
        {server.description && (
          <p className="text-ide-label text-muted-foreground mt-0.5 truncate">
            {server.description}
          </p>
        )}
        {server.error && (
          <p className="text-ide-label text-destructive mt-0.5 truncate">
            {server.error}
          </p>
        )}
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {isRunning || isStarting ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={onStop}
              disabled={isStarting}
            >
              <Square className="h-3.5 w-3.5 mr-1" />
              Stop
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onRestart}
              disabled={isStarting}
            >
              <RotateCw className="h-3.5 w-3.5 mr-1" />
              Restart
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="sm" onClick={onStart}>
            <Play className="h-3.5 w-3.5 mr-1" />
            Start
          </Button>
        )}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onRemove}
            >
              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Remove server</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
};
