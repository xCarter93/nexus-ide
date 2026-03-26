/**
 * WorktreeMerge -- Full-screen overlay for reviewing and merging agent worktree changes.
 *
 * Displays a file list sidebar with status badges (M/A/D) and a Monaco diff editor
 * showing the selected file's original vs modified content. Users can Apply (merge)
 * or Discard all worktree changes.
 *
 * Wires to existing IPC channels:
 * - agent:worktree-diff  (fetch changed files)
 * - agent:merge-worktree  (apply changes to main worktree)
 * - agent:discard-worktree (discard agent branch changes)
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import * as monaco from 'monaco-editor';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import { X, GitMerge } from 'lucide-react';
import { detectLanguage } from '@renderer/lib/language-detect';
import { toMonacoLanguageId } from '@renderer/lib/monaco-language';

interface WorktreeFile {
  path: string;
  original: string;
  modified: string;
  status: string;
}

export function WorktreeMerge() {
  const sessionId = useAppStore((s) => s.worktreeMergeSessionId);
  const session = useAppStore((s) => (sessionId ? s.agentSessions[sessionId] : null));
  const hideWorktreeMerge = useAppStore((s) => s.hideWorktreeMerge);

  const [files, setFiles] = useState<WorktreeFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<WorktreeFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);
  const originalModelRef = useRef<monaco.editor.ITextModel | null>(null);
  const modifiedModelRef = useRef<monaco.editor.ITextModel | null>(null);

  // Fetch worktree diff when sessionId changes
  useEffect(() => {
    if (!sessionId) {
      setFiles([]);
      setSelectedFile(null);
      return;
    }
    setLoading(true);
    window.nexus
      .invoke('agent:worktree-diff', sessionId)
      .then((result) => {
        setFiles(result.files);
        if (result.files.length > 0) setSelectedFile(result.files[0]);
      })
      .catch((err) => console.error('Failed to fetch worktree diff:', err))
      .finally(() => setLoading(false));
  }, [sessionId]);

  // Create/update diff editor when selected file changes
  useEffect(() => {
    // Dispose previous
    editorRef.current?.dispose();
    originalModelRef.current?.dispose();
    modifiedModelRef.current?.dispose();
    editorRef.current = null;
    originalModelRef.current = null;
    modifiedModelRef.current = null;

    if (!containerRef.current || !selectedFile) return;

    const lang = toMonacoLanguageId(detectLanguage(selectedFile.path));
    const editor = monaco.editor.createDiffEditor(containerRef.current, {
      readOnly: true,
      renderSideBySide: true,
      minimap: { enabled: false },
      automaticLayout: true,
      theme: 'nexus-dark',
      scrollBeyondLastLine: false,
      fontSize: 13,
      fontFamily: "'Menlo', 'Monaco', 'Courier New', monospace",
    });

    const original = monaco.editor.createModel(selectedFile.original, lang);
    const modified = monaco.editor.createModel(selectedFile.modified, lang);
    editor.setModel({ original, modified });

    editorRef.current = editor;
    originalModelRef.current = original;
    modifiedModelRef.current = modified;

    return () => {
      editor.dispose();
      original.dispose();
      modified.dispose();
    };
  }, [selectedFile]);

  const handleApply = useCallback(async () => {
    if (!sessionId) return;
    setApplying(true);
    try {
      await window.nexus.invoke('agent:merge-worktree', sessionId);
      hideWorktreeMerge();
    } catch (err) {
      console.error('Failed to merge worktree:', err);
    } finally {
      setApplying(false);
    }
  }, [sessionId, hideWorktreeMerge]);

  const handleDiscard = useCallback(async () => {
    if (!sessionId) return;
    try {
      await window.nexus.invoke('agent:discard-worktree', sessionId);
      hideWorktreeMerge();
    } catch (err) {
      console.error('Failed to discard worktree:', err);
    }
  }, [sessionId, hideWorktreeMerge]);

  if (!sessionId) return null;

  return (
    <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center">
      <div className="w-[90vw] h-[80vh] bg-card border border-border rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-border bg-card shrink-0">
          <div className="flex items-center gap-2">
            <GitMerge className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Review Agent Changes</span>
            {session?.worktreeBranch && (
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                {session.worktreeBranch}
              </span>
            )}
          </div>
          <button
            onClick={hideWorktreeMerge}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex min-h-0">
          {/* File list sidebar */}
          <div className="w-56 border-r border-border overflow-y-auto shrink-0">
            {loading ? (
              <div className="p-4 text-sm text-muted-foreground">Loading...</div>
            ) : files.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">No changes</div>
            ) : (
              files.map((f) => (
                <button
                  key={f.path}
                  className={`w-full text-left px-3 py-1.5 text-xs hover:bg-accent flex items-center gap-2 ${
                    selectedFile?.path === f.path ? 'bg-accent' : ''
                  }`}
                  onClick={() => setSelectedFile(f)}
                >
                  <span
                    className={`shrink-0 font-mono text-[10px] ${
                      f.status === 'modified'
                        ? 'text-yellow-400'
                        : f.status === 'added'
                          ? 'text-green-400'
                          : f.status === 'deleted'
                            ? 'text-red-400'
                            : 'text-muted-foreground'
                    }`}
                  >
                    {f.status === 'modified'
                      ? 'M'
                      : f.status === 'added'
                        ? 'A'
                        : f.status === 'deleted'
                          ? 'D'
                          : '?'}
                  </span>
                  <span className="truncate">{f.path}</span>
                </button>
              ))
            )}
          </div>

          {/* Diff editor */}
          <div ref={containerRef} className="flex-1 min-h-0" />
        </div>

        {/* Footer */}
        <div className="h-14 flex items-center justify-end gap-3 px-4 border-t border-border bg-card shrink-0">
          <Button
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={handleDiscard}
          >
            Discard Changes
          </Button>
          <Button
            variant="default"
            onClick={handleApply}
            disabled={applying || files.length === 0}
          >
            {applying ? 'Applying...' : 'Apply Changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
