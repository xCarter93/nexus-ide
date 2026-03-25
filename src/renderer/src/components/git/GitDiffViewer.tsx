/**
 * GitDiffViewer -- Monaco side-by-side diff editor for git changes.
 *
 * Shows HEAD version (left) vs working tree version (right) in a read-only
 * Monaco diff editor. Follows the exact pattern from agent DiffReview.tsx.
 *
 * Layout:
 * - 40px header: file icon + path (left), Close button (right)
 * - Body: Monaco diff editor, side-by-side, read-only, no minimap
 */
import { useRef, useEffect } from 'react';
import * as monaco from 'monaco-editor';
import { Button } from '@renderer/components/ui/button';
import { X } from 'lucide-react';
import { detectLanguage } from '@renderer/lib/language-detect';
import { toMonacoLanguageId } from '@renderer/lib/monaco-language';
import { FileIcon } from '@renderer/components/project/FileIcon';
import type { GitDiffTab } from '@renderer/stores/git.slice';

interface GitDiffViewerProps {
  diffTab: GitDiffTab;
  onClose: () => void;
}

export function GitDiffViewer({ diffTab, onClose }: GitDiffViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneDiffEditor | null>(null);
  const originalModelRef = useRef<monaco.editor.ITextModel | null>(null);
  const modifiedModelRef = useRef<monaco.editor.ITextModel | null>(null);

  const language = detectLanguage(diffTab.filePath);
  const monacoLang = toMonacoLanguageId(language);
  const fileName = diffTab.filePath.split('/').pop() ?? diffTab.filePath;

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

    const originalModel = monaco.editor.createModel(diffTab.original, monacoLang);
    const modifiedModel = monaco.editor.createModel(diffTab.modified, monacoLang);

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
  }, [diffTab.filePath, diffTab.original, diffTab.modified, monacoLang]);

  return (
    <div className="flex flex-col h-full">
      {/* Header: 40px */}
      <div className="flex items-center justify-between px-3 h-[40px] min-h-[40px] border-b border-border/50 bg-card/50">
        <div className="flex items-center gap-2 min-w-0">
          <FileIcon name={fileName} isDirectory={false} />
          <span className="text-[13px] text-foreground truncate" title={diffTab.filePath}>
            {diffTab.filePath}
          </span>
          <span className="text-[11px] text-muted-foreground ml-1">(diff)</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
            title="Close diff"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Monaco diff editor body */}
      <div ref={containerRef} className="flex-1 min-h-0" />
    </div>
  );
}
