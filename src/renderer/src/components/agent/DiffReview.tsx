/**
 * DiffReview -- Monaco diff editor wrapper with Accept/Reject buttons.
 *
 * Renders agent-proposed file changes as a side-by-side Monaco diff editor
 * in the editor area tab system. Accept writes file to disk and sends success
 * to agent. Reject sends rejection without writing.
 *
 * Layout (per 06-UI-SPEC):
 * - 40px header: file icon + path (left), Reject + Accept buttons (right)
 * - Body: Monaco diff editor, side-by-side, read-only, no minimap
 */
import { useRef, useEffect, useCallback } from 'react';
import * as monaco from 'monaco-editor';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';
import { detectLanguage } from '@renderer/lib/language-detect';
import { toMonacoLanguageId } from '@renderer/lib/monaco-language';
import { FileIcon } from '@renderer/components/project/FileIcon';
import type { PendingDiff } from '@nexus-ide/shared';

interface DiffReviewProps {
  sessionId: string;
  diff: PendingDiff;
}

export function DiffReview({ sessionId, diff }: DiffReviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);
  const originalModelRef = useRef<monaco.editor.ITextModel | null>(null);
  const modifiedModelRef = useRef<monaco.editor.ITextModel | null>(null);

  const language = detectLanguage(diff.filePath);
  const monacoLang = toMonacoLanguageId(language);
  const fileName = diff.filePath.split('/').pop() ?? diff.filePath;

  useEffect(() => {
    if (!containerRef.current) return;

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

    const originalModel = monaco.editor.createModel(diff.original, monacoLang);
    const modifiedModel = monaco.editor.createModel(diff.modified, monacoLang);

    editor.setModel({ original: originalModel, modified: modifiedModel });

    editorRef.current = editor;
    originalModelRef.current = originalModel;
    modifiedModelRef.current = modifiedModel;

    return () => {
      editor.dispose();
      originalModel.dispose();
      modifiedModel.dispose();
      editorRef.current = null;
      originalModelRef.current = null;
      modifiedModelRef.current = null;
    };
  }, [diff.id, diff.original, diff.modified, monacoLang]);

  const handleAccept = useCallback(async () => {
    // 1. Write modified content to disk
    await window.nexus.invoke('fs:write-file', diff.filePath, diff.modified);
    // 2. Send success result to agent
    await window.nexus.invoke(
      'agent:submit-tool-result',
      sessionId,
      diff.id,
      JSON.stringify({ success: true, filePath: diff.filePath }),
    );
    // 3. Update diff status in store
    useAppStore.getState().updatePendingDiff(sessionId, diff.id, { status: 'accepted' });
    // 4. Close the diff tab
    useAppStore.getState().closeDiffTab(diff.id);
  }, [sessionId, diff.id, diff.filePath, diff.modified]);

  const handleReject = useCallback(async () => {
    // 1. Do NOT write to disk
    // 2. Send rejection result to agent
    await window.nexus.invoke(
      'agent:submit-tool-result',
      sessionId,
      diff.id,
      JSON.stringify({ rejected: true, filePath: diff.filePath }),
    );
    // 3. Update diff status in store
    useAppStore.getState().updatePendingDiff(sessionId, diff.id, { status: 'rejected' });
    // 4. Close the diff tab
    useAppStore.getState().closeDiffTab(diff.id);
  }, [sessionId, diff.id, diff.filePath]);

  return (
    <div className="flex flex-col h-full">
      {/* Header: 40px */}
      <div className="flex items-center justify-between px-3 h-[40px] min-h-[40px] border-b border-border/50 bg-card/50">
        <div className="flex items-center gap-2 min-w-0">
          <FileIcon name={fileName} isDirectory={false} />
          <span className="text-[13px] text-foreground truncate" title={diff.filePath}>
            {diff.filePath}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            className="min-h-[44px] px-4 text-destructive hover:text-destructive"
            onClick={handleReject}
          >
            Reject
          </Button>
          <Button
            variant="default"
            className="min-h-[44px] px-4"
            onClick={handleAccept}
          >
            Accept
          </Button>
        </div>
      </div>

      {/* Monaco diff editor body */}
      <div ref={containerRef} className="flex-1 min-h-0" />
    </div>
  );
}
