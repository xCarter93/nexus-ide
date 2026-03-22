import { useRef, useEffect, memo } from 'react';
import * as monaco from 'monaco-editor';
import { useAppStore } from '@renderer/stores';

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
      if (!model) {
        model = monaco.editor.createModel(content, language, uri);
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
      });

      editorRef.current = editor;

      // Cmd+\ split right (Monaco captures keys before window listeners)
      editor.addCommand(
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.Backslash,
        () => { useAppStore.getState().splitRight(); }
      );

      // Track dirty state on content changes
      editor.onDidChangeModelContent(() => {
        useAppStore.getState().markDirty(tabId, true);
      });
    };

    initEditor();

    return () => {
      disposed = true;
      if (editorRef.current) {
        editorRef.current.dispose();
        editorRef.current = null;
      }
    };
  }, [filePath, language, tabId]);

  return <div ref={containerRef} className="h-full w-full" />;
});
