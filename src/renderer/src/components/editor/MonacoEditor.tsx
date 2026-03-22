import { useRef, useEffect, memo } from 'react';
import * as monaco from 'monaco-editor';
import { useAppStore } from '@renderer/stores';
import { toMonacoLanguageId } from '@renderer/lib/monaco-language';

// Configure TypeScript worker for linter parity with VS Code
// Runs once at module load, before any editor instances
monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
  target: monaco.languages.typescript.ScriptTarget.ESNext,
  module: monaco.languages.typescript.ModuleKind.ESNext,
  moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
  jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
  allowSyntheticDefaultImports: true,
  esModuleInterop: true,
  allowNonTsExtensions: true,
  noEmit: true,
  strict: true,
  resolveJsonModule: true,
  isolatedModules: true,
});

// Also configure JavaScript defaults for .js/.jsx files
monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
  target: monaco.languages.typescript.ScriptTarget.ESNext,
  module: monaco.languages.typescript.ModuleKind.ESNext,
  moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
  jsx: monaco.languages.typescript.JsxEmit.ReactJSX,
  allowSyntheticDefaultImports: true,
  esModuleInterop: true,
  allowNonTsExtensions: true,
  allowJs: true,
  checkJs: false,
});

// Suppress import resolution errors -- Monaco cannot resolve project-level imports
// without feeding all type definitions via addExtraLib (out of scope for this phase)
monaco.languages.typescript.typescriptDefaults.setDiagnosticsOptions({
  noSemanticValidation: false,
  noSyntaxValidation: false,
  diagnosticCodesToIgnore: [
    2307, // Cannot find module '{0}' or its corresponding type declarations
    2304, // Cannot find name '{0}' (ambient types not loaded)
    2503, // Cannot find namespace '{0}'
    2875, // This JSX tag requires the module path 'react/jsx-runtime' to exist
    7016, // Could not find a declaration file for module '{0}'
    7026, // JSX element implicitly has type 'any' (JSX.IntrinsicElements not loaded)
  ],
});

monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
  noSemanticValidation: false,
  noSyntaxValidation: false,
  diagnosticCodesToIgnore: [
    2307,
    2304,
    2875, // This JSX tag requires the module path 'react/jsx-runtime' to exist
    7016,
    7026, // JSX element implicitly has type 'any' (JSX.IntrinsicElements not loaded)
  ],
});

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
