// Nexus IDE dark theme for Monaco editor.
// Monaco requires hex colors (#RRGGBB) -- oklch/rgb/hsl are not supported.
import * as monaco from 'monaco-editor';

export function registerNexusTheme(): void {
  monaco.editor.defineTheme('nexus-dark', {
    base: 'vs-dark',
    inherit: true,
    semanticHighlighting: true,
    rules: [
      { token: 'tag', foreground: '00b4d8' },
      { token: 'tag.html', foreground: '00b4d8' },
      { token: 'tag.xml', foreground: '00b4d8' },
      { token: 'attribute.name', foreground: '9cdcfe' },
      { token: 'attribute.value', foreground: 'ce9178' },
      { token: 'delimiter.html', foreground: '808080' },
      { token: 'delimiter.xml', foreground: '808080' },
      { token: 'metatag', foreground: '569cd6' },
      { token: 'metatag.content.html', foreground: 'ce9178' },
      { token: 'keyword', foreground: '569cd6' },
      { token: 'string', foreground: 'ce9178' },
      { token: 'number', foreground: 'b5cea8' },
      { token: 'comment', foreground: '6a9955' },
      { token: 'type', foreground: '4ec9b0' },
      { token: 'identifier', foreground: '9cdcfe' },
    ],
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
