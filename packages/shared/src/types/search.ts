export interface SearchOptions {
  caseSensitive: boolean;
  regex: boolean;
  wholeWord: boolean;
  includeGlob?: string;
  excludeGlob?: string;
}

export interface SearchMatch {
  file: string; // absolute path
  line: number; // 1-based line number
  column: number; // 0-based column
  matchLength: number;
  lineText: string; // full line content
}

export interface SearchResultGroup {
  file: string;
  relativePath: string; // relative to project root
  matches: SearchMatch[];
}

export interface Replacement {
  file: string;
  line: number;
  column: number;
  matchLength: number;
  replacement: string;
}
