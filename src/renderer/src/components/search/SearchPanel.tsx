import { type FC, useRef, useEffect, useCallback, useState } from 'react';
import {
  Search,
  ChevronDown,
  ChevronRight,
  Loader2,
  Filter,
} from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@renderer/components/ui/input';
import { Button } from '@renderer/components/ui/button';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@renderer/components/ui/collapsible';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@renderer/components/ui/dialog';
import { useAppStore } from '@renderer/stores';
import { detectLanguage } from '@renderer/lib/language-detect';
import { SearchResults } from './SearchResults';
import type { SearchMatch } from '@nexus-ide/shared';

interface SearchPanelProps {
  projectId: string;
}

export const SearchPanel: FC<SearchPanelProps> = ({ projectId }) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Store state
  const project = useAppStore((s) => s.openProjects.find((p) => p.id === projectId));
  const searchQuery = useAppStore((s) => s.searchQuery);
  const searchResults = useAppStore((s) => s.searchResults);
  const searchOptions = useAppStore((s) => s.searchOptions);
  const searchLoading = useAppStore((s) => s.searchLoading);
  const searchReplaceText = useAppStore((s) => s.searchReplaceText);
  const searchShowReplace = useAppStore((s) => s.searchShowReplace);
  const searchTotalMatches = useAppStore((s) => s.searchTotalMatches);
  const searchTotalFiles = useAppStore((s) => s.searchTotalFiles);
  const setSearchQuery = useAppStore((s) => s.setSearchQuery);
  const setSearchOptions = useAppStore((s) => s.setSearchOptions);
  const setSearchReplaceText = useAppStore((s) => s.setSearchReplaceText);
  const setSearchShowReplace = useAppStore((s) => s.setSearchShowReplace);
  const executeSearch = useAppStore((s) => s.executeSearch);
  const executeReplace = useAppStore((s) => s.executeReplace);
  const executeReplaceOne = useAppStore((s) => s.executeReplaceOne);

  // Local UI state
  const [showFilters, setShowFilters] = useState(false);
  const [includeGlob, setIncludeGlob] = useState('');
  const [excludeGlob, setExcludeGlob] = useState('');
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);

  const projectPaths = project ? [project.rootPath] : [];

  // Debounced search
  const triggerSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      executeSearch(projectPaths);
    }, 300);
  }, [executeSearch, projectPaths.join(',')]);

  // Handle query input change
  const handleQueryChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      triggerSearch();
    },
    [setSearchQuery, triggerSearch],
  );

  // Handle immediate search on Enter
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        executeSearch(projectPaths);
      }
    },
    [executeSearch, projectPaths.join(',')],
  );

  // Update glob options when filter inputs change
  useEffect(() => {
    setSearchOptions({
      includeGlob: includeGlob || undefined,
      excludeGlob: excludeGlob || undefined,
    });
  }, [includeGlob, excludeGlob, setSearchOptions]);

  // Listen for Cmd+Shift+F shortcut
  useEffect(() => {
    const unsub = window.nexus.on('shortcut:focus-search', () => {
      useAppStore.getState().setActiveSidebarTab('search');
      // Focus the input after a tick so the panel is visible
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      });
    });
    return unsub;
  }, []);

  // Listen for Cmd+Shift+G shortcut
  useEffect(() => {
    const unsub = window.nexus.on('shortcut:focus-git', () => {
      useAppStore.getState().setActiveSidebarTab('git');
    });
    return unsub;
  }, []);

  // Handle match click: open file in editor at line
  const handleMatchClick = useCallback(
    (match: SearchMatch) => {
      const language = detectLanguage(match.file);
      useAppStore.getState().openTab({
        filePath: match.file,
        language,
        projectId,
        isPreview: true,
      });
    },
    [projectId],
  );

  // Handle replace one
  const handleReplaceOne = useCallback(
    (match: SearchMatch) => {
      executeReplaceOne(match, searchReplaceText, projectPaths);
    },
    [executeReplaceOne, searchReplaceText, projectPaths.join(',')],
  );

  // Handle Replace All with confirmation
  const handleReplaceAll = useCallback(() => {
    setConfirmReplaceOpen(true);
  }, []);

  const confirmReplaceAll = useCallback(() => {
    setConfirmReplaceOpen(false);
    executeReplace(projectPaths);
  }, [executeReplace, projectPaths.join(',')]);

  return (
    <div className="h-full flex flex-col">
      {/* Search input row */}
      <div className="px-2 pt-2 pb-1 space-y-1.5">
        <div className="flex items-center gap-1">
          {/* Replace toggle */}
          <button
            onClick={() => setSearchShowReplace(!searchShowReplace)}
            className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground"
            title="Toggle Replace"
          >
            {searchShowReplace ? (
              <ChevronDown className="size-3.5" />
            ) : (
              <ChevronRight className="size-3.5" />
            )}
          </button>

          {/* Search input */}
          <div className="flex-1 relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
            <Input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search across files..."
              className="h-7 pl-7 pr-20 text-ide-body"
            />
            {/* Option toggles */}
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
              <button
                onClick={() => setSearchOptions({ caseSensitive: !searchOptions.caseSensitive })}
                className={`w-5 h-5 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${
                  searchOptions.caseSensitive
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Case Sensitive"
              >
                Aa
              </button>
              <button
                onClick={() => setSearchOptions({ regex: !searchOptions.regex })}
                className={`w-5 h-5 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${
                  searchOptions.regex
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Regex"
              >
                .*
              </button>
              <button
                onClick={() => setSearchOptions({ wholeWord: !searchOptions.wholeWord })}
                className={`w-5 h-5 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${
                  searchOptions.wholeWord
                    ? 'bg-primary/20 text-primary'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                title="Whole Word"
              >
                Ab|
              </button>
            </div>
          </div>

          {/* Loading indicator */}
          {searchLoading && (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
          )}
        </div>

        {/* Replace input row */}
        {searchShowReplace && (
          <div className="flex items-center gap-1 pl-5">
            <Input
              value={searchReplaceText}
              onChange={(e) => setSearchReplaceText(e.target.value)}
              placeholder="Replace with..."
              className="h-7 flex-1 text-ide-body"
            />
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                // Replace first match
                const firstMatch = searchResults[0]?.matches[0];
                if (firstMatch) {
                  executeReplaceOne(firstMatch, searchReplaceText, projectPaths);
                }
              }}
              disabled={searchResults.length === 0}
              title="Replace first match"
            >
              Replace
            </Button>
            <Button
              variant="outline"
              size="xs"
              onClick={handleReplaceAll}
              disabled={searchResults.length === 0}
              title="Replace all matches"
            >
              Replace All
            </Button>
          </div>
        )}

        {/* Filter toggle */}
        <div className="flex items-center pl-5">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="flex items-center gap-1 text-muted-foreground hover:text-foreground text-ide-label"
          >
            <Filter className="size-3" />
            <span>Filters</span>
          </button>
        </div>

        {/* Filter inputs */}
        {showFilters && (
          <div className="space-y-1 pl-5">
            <Input
              value={includeGlob}
              onChange={(e) => setIncludeGlob(e.target.value)}
              placeholder="Files to include (e.g. *.ts, src/**)"
              className="h-6 text-ide-label"
            />
            <Input
              value={excludeGlob}
              onChange={(e) => setExcludeGlob(e.target.value)}
              placeholder="Files to exclude (e.g. node_modules, dist)"
              className="h-6 text-ide-label"
            />
          </div>
        )}
      </div>

      {/* Results header */}
      <div className="px-2 py-1 border-b border-sidebar-border">
        {searchQuery.trim() ? (
          searchLoading ? (
            <span className="text-ide-label text-muted-foreground">Searching...</span>
          ) : searchTotalMatches > 0 ? (
            <span className="text-ide-label text-muted-foreground">
              {searchTotalMatches} result{searchTotalMatches !== 1 ? 's' : ''} in{' '}
              {searchTotalFiles} file{searchTotalFiles !== 1 ? 's' : ''}
            </span>
          ) : (
            <div>
              <span className="text-ide-label text-muted-foreground block">No results found</span>
              <span className="text-ide-label text-muted-foreground/60 text-[10px]">
                Try adjusting your search query or filters.
              </span>
            </div>
          )
        ) : (
          <span className="text-ide-label text-muted-foreground">
            Type to search across project files
          </span>
        )}
      </div>

      {/* Search results */}
      <SearchResults
        results={searchResults}
        query={searchQuery}
        onMatchClick={handleMatchClick}
        replaceText={searchShowReplace ? searchReplaceText : undefined}
        onReplaceOne={searchShowReplace ? handleReplaceOne : undefined}
      />

      {/* Replace All confirmation dialog */}
      <Dialog open={confirmReplaceOpen} onOpenChange={setConfirmReplaceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Replace All</DialogTitle>
            <DialogDescription>
              Replace {searchTotalMatches} occurrence{searchTotalMatches !== 1 ? 's' : ''} across{' '}
              {searchTotalFiles} file{searchTotalFiles !== 1 ? 's' : ''}?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={confirmReplaceAll}>Replace All</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
