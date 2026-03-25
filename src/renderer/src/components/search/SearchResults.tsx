import { type FC, useState, useCallback } from 'react';
import { FileIcon, ChevronRight, ChevronDown, Replace } from 'lucide-react';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@renderer/components/ui/collapsible';
import { Badge } from '@renderer/components/ui/badge';
import { Button } from '@renderer/components/ui/button';
import type { SearchResultGroup, SearchMatch } from '@nexus-ide/shared';

interface SearchResultsProps {
  results: SearchResultGroup[];
  query: string;
  onMatchClick: (match: SearchMatch) => void;
  replaceText?: string;
  onReplaceOne?: (match: SearchMatch) => void;
}

/**
 * Highlight the matched substring within a line of text.
 */
function HighlightedLine({ lineText, column, matchLength, query }: {
  lineText: string;
  column: number;
  matchLength: number;
  query: string;
}) {
  // Guard against out-of-bounds
  const start = Math.min(column, lineText.length);
  const end = Math.min(column + matchLength, lineText.length);

  if (start >= end) {
    return <span className="text-ide-body text-foreground">{lineText}</span>;
  }

  const before = lineText.slice(0, start);
  const matched = lineText.slice(start, end);
  const after = lineText.slice(end);

  return (
    <span className="text-ide-body text-foreground">
      {before}
      <span className="bg-primary/20 text-foreground font-semibold">{matched}</span>
      {after}
    </span>
  );
}

export const SearchResults: FC<SearchResultsProps> = ({
  results,
  query,
  onMatchClick,
  replaceText,
  onReplaceOne,
}) => {
  // Track which file groups are collapsed
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggleCollapsed = useCallback((file: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(file)) {
        next.delete(file);
      } else {
        next.add(file);
      }
      return next;
    });
  }, []);

  if (results.length === 0) return null;

  return (
    <ScrollArea className="flex-1">
      <div className="py-1">
        {results.map((group, groupIdx) => {
          // Default: expanded for first 10 files, collapsed for remainder
          const isOpen = !collapsed.has(group.file) && (collapsed.size > 0 || groupIdx < 10);

          return (
            <Collapsible
              key={group.file}
              open={isOpen}
              onOpenChange={() => toggleCollapsed(group.file)}
            >
              {/* File header */}
              <CollapsibleTrigger className="flex items-center gap-1.5 w-full px-2 py-0.5 hover:bg-accent/50 cursor-pointer text-left">
                {isOpen ? (
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                )}
                <FileIcon className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="text-ide-body text-foreground truncate">
                  {group.relativePath.split('/').pop()}
                </span>
                <Badge variant="secondary" className="ml-1 h-4 px-1.5 text-[0.6rem]">
                  {group.matches.length}
                </Badge>
                <span className="text-ide-label text-muted-foreground truncate ml-auto">
                  {group.relativePath}
                </span>
              </CollapsibleTrigger>

              {/* Matches */}
              <CollapsibleContent>
                {group.matches.map((match, matchIdx) => (
                  <div
                    key={`${match.line}-${match.column}-${matchIdx}`}
                    className="flex items-center h-6 px-2 pl-8 hover:bg-accent/50 cursor-pointer group/match"
                    onClick={() => onMatchClick(match)}
                  >
                    <span className="text-muted-foreground text-ide-label shrink-0 w-10 text-right mr-2">
                      L{match.line}:
                    </span>
                    <span className="truncate flex-1">
                      <HighlightedLine
                        lineText={match.lineText}
                        column={match.column}
                        matchLength={match.matchLength}
                        query={query}
                      />
                    </span>
                    {replaceText !== undefined && onReplaceOne && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        className="opacity-0 group-hover/match:opacity-100 shrink-0 ml-1"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReplaceOne(match);
                        }}
                        title="Replace"
                      >
                        <Replace className="size-3" />
                      </Button>
                    )}
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </div>
    </ScrollArea>
  );
};
