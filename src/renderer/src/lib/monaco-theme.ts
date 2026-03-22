// Nexus IDE dark theme for Monaco editor.
// Monaco requires hex colors (#RRGGBB) -- oklch/rgb/hsl are not supported.
import * as monaco from 'monaco-editor';

export function registerNexusTheme(): void {
  monaco.editor.defineTheme('nexus-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#0f1017',
      'editor.foreground': '#e0e0e0',
      'editor.lineHighlightBackground': '#1a1a2e',
      'editorCursor.foreground': '#00b4d8',
      'editor.selectionBackground': '#264f78',
      'editorLineNumber.foreground': '#4a4a6a',
      'editorIndentGuide.background': '#2a2a3e',
    },
  });
}

// Self-executing on import -- theme is registered before any editor instance is created
registerNexusTheme();
