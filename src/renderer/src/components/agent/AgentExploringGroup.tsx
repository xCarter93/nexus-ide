/**
 * AgentExploringGroup -- collapses consecutive read-only tool calls
 * into a single expandable section.
 *
 * Auto-expanded while streaming, auto-collapsed when done.
 * Collapsed header shows "Explored N files, M searches".
 */
import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FolderSearch, ChevronRight, ChevronDown } from 'lucide-react';
import { getToolMeta } from '@renderer/components/agent/AgentToolRegistry';

export interface ExploringToolItem {
  id: string;
  toolName: string;
  args: Record<string, unknown>;
  status: 'pending' | 'running' | 'done' | 'error';
}

interface AgentExploringGroupProps {
  items: ExploringToolItem[];
  isStreaming: boolean;
}

const FILE_TOOLS = new Set(['read_file', 'list_files', 'glob']);
const SEARCH_TOOLS = new Set(['search_files', 'grep']);

function buildSummary(items: ExploringToolItem[]): string {
  const fileCount = items.filter((i) => FILE_TOOLS.has(i.toolName)).length;
  const searchCount = items.filter((i) => SEARCH_TOOLS.has(i.toolName)).length;
  const filePart = `Explored ${fileCount} file${fileCount !== 1 ? 's' : ''}`;
  const searchPart =
    searchCount > 0
      ? `, ${searchCount} search${searchCount !== 1 ? 'es' : ''}`
      : '';
  return `${filePart}${searchPart}`;
}

export function AgentExploringGroup({ items, isStreaming }: AgentExploringGroupProps) {
  const [expanded, setExpanded] = useState(true);

  // Auto-expand while streaming, auto-collapse when streaming ends
  useEffect(() => {
    if (isStreaming) {
      setExpanded(true);
    } else {
      const timer = setTimeout(() => setExpanded(false), 300);
      return () => clearTimeout(timer);
    }
  }, [isStreaming]);

  const canToggle = !isStreaming;
  const summary = buildSummary(items);

  const handleToggle = () => {
    if (canToggle) setExpanded((prev) => !prev);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!canToggle) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setExpanded((prev) => !prev);
    }
  };

  return (
    <div className="rounded-md bg-muted/20 border px-3 py-2">
      {/* Header row */}
      <button
        type="button"
        className="flex w-full items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none"
        onClick={handleToggle}
        onKeyDown={handleKeyDown}
        aria-expanded={expanded}
        disabled={!canToggle}
      >
        <FolderSearch className="size-3.5 shrink-0" />
        <span className="sr-only">Folder search</span>
        <span className="truncate">{summary}</span>
        {expanded ? (
          <ChevronDown className="ml-auto size-3 shrink-0" />
        ) : (
          <ChevronRight className="ml-auto size-3 shrink-0" />
        )}
      </button>

      {/* Expanded tool list */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="mt-1 max-h-[140px] overflow-y-auto">
              {items.map((item) => {
                const meta = getToolMeta(item.toolName);
                const Icon = meta.icon;
                const titleText = meta.title(item.args, item.status);
                const subtitleText = meta.subtitle(item.args);
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 py-1 text-xs text-muted-foreground"
                    style={{ height: 28 }}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">
                      {titleText}
                      {subtitleText ? ` ${subtitleText}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
