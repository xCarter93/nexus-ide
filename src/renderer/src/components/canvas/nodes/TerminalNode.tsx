import { type NodeProps, Handle, Position } from '@xyflow/react';
import { Terminal, Minimize2 } from 'lucide-react';
import { memo, useState, useRef, useCallback } from 'react';
import { useAppStore } from '@renderer/stores';
import { getOrCreateTerminal } from '@renderer/hooks/useTerminal';
import { XTermView } from '@renderer/components/terminal/XTermView';

const COMPACT_W = 200;
const EXPANDED_W = 600;
const WIDTH_DELTA = EXPANDED_W - COMPACT_W;

function TerminalNodeComponent({ id, data, selected }: NodeProps) {
  const [expanded, setExpanded] = useState(false);
  const spawnedRef = useRef(false);

  const sessionId = String(data.sessionId ?? '');
  const session = useAppStore((s) => s.sessions[sessionId] ?? null);
  const title = session?.title ?? String(data.label ?? 'Terminal');
  const cwd = session?.cwd ?? '/';

  const terminalEntry = sessionId ? getOrCreateTerminal(sessionId) : null;

  const handleReady = useCallback(
    (cols: number, rows: number) => {
      if (!spawnedRef.current && sessionId) {
        window.nexus.invoke('pty:spawn', sessionId, cwd, cols, rows);
        spawnedRef.current = true;
      }
    },
    [sessionId, cwd],
  );

  const handleFocus = useCallback(() => {
    terminalEntry?.terminal.focus();
  }, [terminalEntry]);

  const handleExpand = useCallback(() => {
    setExpanded(true);
    useAppStore.getState().shiftSiblingsForResize(id, WIDTH_DELTA);
  }, [id]);

  const handleCollapse = useCallback(() => {
    setExpanded(false);
    useAppStore.getState().shiftSiblingsForResize(id, -WIDTH_DELTA);
  }, [id]);

  const selectedClass = selected
    ? 'ring-2 ring-primary shadow-[0_0_0_4px_oklch(0.45_0.085_224.283_/_25%)]'
    : '';

  // Expanded interactive terminal
  if (expanded && terminalEntry) {
    return (
      <div
        className={`w-[600px] h-[400px] rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${selectedClass}`}
      >
        {/* Header */}
        <div
          className="h-9 flex items-center gap-2 px-3 shrink-0"
          style={{ background: 'oklch(0.65 0.17 55)' }}
          onDoubleClick={handleCollapse}
        >
          <Terminal className="h-3.5 w-3.5 shrink-0 text-white" />
          <span className="text-ide-heading text-white truncate flex-1">
            {title}
          </span>
          <Minimize2
            className="h-3.5 w-3.5 text-white/70 hover:text-white cursor-pointer"
            onClick={handleCollapse}
          />
        </div>

        {/* Terminal body */}
        <div className="flex-1 bg-[#1a1b23]">
          <div className="h-full w-full nodrag nowheel">
            <XTermView
              sessionId={sessionId}
              terminal={terminalEntry.terminal}
              fitAddon={terminalEntry.fitAddon}
              onReady={handleReady}
              onFocus={handleFocus}
            />
          </div>
        </div>

        {/* 4 connection handles */}
        <Handle type="target" position={Position.Top} className="!bg-muted-foreground !border-none !w-2 !h-2" />
        <Handle type="source" position={Position.Bottom} className="!bg-muted-foreground !border-none !w-2 !h-2" />
        <Handle type="target" position={Position.Left} id="left-target" className="!bg-muted-foreground !border-none !w-2 !h-2" />
        <Handle type="source" position={Position.Right} id="right-source" className="!bg-muted-foreground !border-none !w-2 !h-2" />
      </div>
    );
  }

  // Compact card (default)
  return (
    <div
      className={`w-[200px] h-[80px] rounded-[var(--radius)] border border-border overflow-hidden flex flex-col ${selectedClass}`}
    >
      {/* Header */}
      <div
        className="h-9 flex items-center gap-2 px-3 shrink-0"
        style={{ background: 'oklch(0.65 0.17 55)' }}
      >
        <Terminal className="h-3.5 w-3.5 shrink-0 text-white" />
        <span className="text-ide-heading text-white truncate flex-1">
          {title}
        </span>
      </div>

      {/* Body - click to expand */}
      <div
        className="bg-card px-2 py-2 flex-1 flex items-center cursor-pointer nodrag nowheel"
        onClick={handleExpand}
      >
        <span className="text-ide-label text-muted-foreground truncate">
          {cwd}
        </span>
      </div>

      {/* 4 connection handles */}
      <Handle type="target" position={Position.Top} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Bottom} className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="target" position={Position.Left} id="left-target" className="!bg-muted-foreground !border-none !w-2 !h-2" />
      <Handle type="source" position={Position.Right} id="right-source" className="!bg-muted-foreground !border-none !w-2 !h-2" />
    </div>
  );
}

export const TerminalNode = memo(TerminalNodeComponent);
