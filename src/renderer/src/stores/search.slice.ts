import { type StateCreator } from 'zustand';
import type { AppStore } from './index';
import type { SearchMatch, SearchOptions, SearchResultGroup } from '@nexus-ide/shared';
import { toast } from 'sonner';

/** Compute relative path from root to absolute path (browser-safe, no Node path module). */
function relativePath(root: string, abs: string): string {
  const normalized = abs.startsWith(root) ? abs.slice(root.length) : abs;
  return normalized.startsWith('/') ? normalized.slice(1) : normalized;
}

export interface SearchSlice {
  // State
  searchQuery: string;
  searchResults: SearchResultGroup[];
  searchOptions: SearchOptions;
  searchLoading: boolean;
  searchReplaceText: string;
  searchShowReplace: boolean;
  searchTotalMatches: number;
  searchTotalFiles: number;

  // Actions
  setSearchQuery(query: string): void;
  setSearchOptions(options: Partial<SearchOptions>): void;
  setSearchReplaceText(text: string): void;
  setSearchShowReplace(show: boolean): void;
  executeSearch(projectPaths: string[]): Promise<void>;
  cancelSearch(): void;
  executeReplace(projectPaths: string[]): Promise<void>;
  executeReplaceOne(match: SearchMatch, replacement: string, projectPaths: string[]): Promise<void>;
  clearSearchResults(): void;
}

/**
 * Group flat SearchMatch[] into SearchResultGroup[] keyed by file path.
 * Relative paths are computed from the matching project root.
 */
function groupByFile(matches: SearchMatch[], projectPaths: string[]): SearchResultGroup[] {
  const groups = new Map<string, SearchResultGroup>();
  for (const m of matches) {
    let group = groups.get(m.file);
    if (!group) {
      // Find the project root that contains this file
      const root = projectPaths.find((p) => m.file.startsWith(p)) ?? projectPaths[0] ?? '';
      group = {
        file: m.file,
        relativePath: root ? relativePath(root, m.file) : m.file,
        matches: [],
      };
      groups.set(m.file, group);
    }
    group.matches.push(m);
  }
  return Array.from(groups.values());
}

export const createSearchSlice: StateCreator<AppStore, [], [], SearchSlice> = (set, get) => ({
  // Default state
  searchQuery: '',
  searchResults: [],
  searchOptions: { caseSensitive: false, regex: false, wholeWord: false },
  searchLoading: false,
  searchReplaceText: '',
  searchShowReplace: false,
  searchTotalMatches: 0,
  searchTotalFiles: 0,

  // Simple setters
  setSearchQuery: (query) => set({ searchQuery: query }),

  setSearchOptions: (opts) =>
    set((state) => ({
      searchOptions: { ...state.searchOptions, ...opts },
    })),

  setSearchReplaceText: (text) => set({ searchReplaceText: text }),

  setSearchShowReplace: (show) => set({ searchShowReplace: show }),

  clearSearchResults: () =>
    set({
      searchResults: [],
      searchTotalMatches: 0,
      searchTotalFiles: 0,
    }),

  executeSearch: async (projectPaths) => {
    const { searchQuery, searchOptions } = get();
    if (!searchQuery.trim()) {
      set({ searchResults: [], searchTotalMatches: 0, searchTotalFiles: 0, searchLoading: false });
      return;
    }

    set({ searchLoading: true });
    try {
      const matches = await window.nexus.invoke(
        'search:query',
        projectPaths,
        searchQuery,
        searchOptions,
      );
      const grouped = groupByFile(matches, projectPaths);
      set({
        searchResults: grouped,
        searchTotalMatches: matches.length,
        searchTotalFiles: grouped.length,
        searchLoading: false,
      });
    } catch (err) {
      console.error('Search failed:', err);
      toast.error('Search failed');
      set({ searchLoading: false });
    }
  },

  cancelSearch: () => {
    window.nexus.invoke('search:cancel').catch(() => {});
    set({ searchLoading: false });
  },

  executeReplace: async (projectPaths) => {
    const { searchResults, searchReplaceText, searchQuery } = get();
    if (!searchQuery.trim() || searchResults.length === 0) return;

    const replacements = searchResults.flatMap((group) =>
      group.matches.map((m) => ({
        file: m.file,
        line: m.line,
        column: m.column,
        matchLength: m.matchLength,
        replacement: searchReplaceText,
      })),
    );

    try {
      const result = await window.nexus.invoke('search:replace', replacements);
      toast.success(
        `Replaced ${result.replacementsApplied} occurrences across ${result.filesModified} files`,
      );
      // Re-run search to update results
      await get().executeSearch(projectPaths);
    } catch (err) {
      console.error('Replace failed:', err);
      toast.error('Replace failed');
    }
  },

  executeReplaceOne: async (match, replacement, projectPaths) => {
    try {
      await window.nexus.invoke('search:replace', [
        {
          file: match.file,
          line: match.line,
          column: match.column,
          matchLength: match.matchLength,
          replacement,
        },
      ]);
      toast.success('Replaced 1 occurrence');
      // Re-run search to update results
      await get().executeSearch(projectPaths);
    } catch (err) {
      console.error('Replace failed:', err);
      toast.error('Replace failed');
    }
  },
});
