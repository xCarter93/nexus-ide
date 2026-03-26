import { useRef, useEffect, memo } from 'react';
import * as monaco from 'monaco-editor';
import { useAppStore } from '@renderer/stores';
import { toMonacoLanguageId } from '@renderer/lib/monaco-language';

// Monaco 0.55+ moved the typescript namespace to a top-level export but the
// bundled types still mark `monaco.languages.typescript` as `{ deprecated: true }`.
// The runtime API works fine — cast once to bypass the deprecated stub type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ts = monaco.languages.typescript as any;

interface MonacoEditorProps {
  filePath: string;
  language: string;
  tabId: string;
}

export const MonacoEditor = memo<MonacoEditorProps>(function MonacoEditor({
  filePath,
  language,
  tabId,
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    let disposed = false;

    const initEditor = async (): Promise<void> => {
      const content = await window.nexus.invoke('fs:read-file', filePath);

      if (disposed) return;

      // Get or create Monaco model
      const uri = monaco.Uri.file(filePath);
      let model = monaco.editor.getModel(uri);
      if (model) {
        // If no editor currently has this model, it's orphaned -- reset to disk content
        const existingEditors = monaco.editor.getEditors().filter(
          (e) => e.getModel() === model
        );
        if (existingEditors.length === 0 && model.getValue() !== content) {
          model.setValue(content);
        }
      } else {
        model = monaco.editor.createModel(content, toMonacoLanguageId(language), uri);
      }

      // If editor already exists, just switch the model
      if (editorRef.current) {
        editorRef.current.setModel(model);
        return;
      }

      // Create new editor instance
      const editor = monaco.editor.create(containerRef.current!, {
        model,
        theme: 'nexus-dark',
        automaticLayout: true,
        minimap: { enabled: false },
        fontSize: 13,
        fontFamily: "'Menlo', 'Monaco', 'Courier New', monospace",
        tabSize: 2,
        scrollBeyondLastLine: false,
        padding: { top: 8 },
        'semanticHighlighting.enabled': true,
      });

      editorRef.current = editor;

      // Cmd+\ split right (editor.onKeyDown works in Electron; addCommand does not — Monaco #3076/#4387)
      editor.onKeyDown((e) => {
        if (e.metaKey && e.code === 'Backslash') {
          e.preventDefault();
          e.stopPropagation();
          const tab = useAppStore.getState().tabs[tabId];
          if (tab) useAppStore.getState().splitRight(tab.projectId);
        }
      });

      // Track dirty state on content changes
      editor.onDidChangeModelContent(() => {
        useAppStore.getState().markDirty(tabId, true);
      });
    };

    initEditor();

    return () => {
      disposed = true;
      if (editorRef.current) {
        const model = editorRef.current.getModel();
        editorRef.current.dispose();
        editorRef.current = null;
        // Dispose model if no other editor references it (split-view guard)
        if (model) {
          const otherEditors = monaco.editor.getEditors().filter(
            (e) => e.getModel() === model
          );
          if (otherEditors.length === 0) {
            model.dispose();
          }
        }
      }
    };
  }, [filePath, language, tabId]);

  return <div ref={containerRef} className="h-full w-full" />;
});
