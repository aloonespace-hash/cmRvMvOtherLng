import type * as Monaco from 'monaco-editor';

let registered = false;

export function registerCrossLangThemes(monaco: typeof Monaco): void {
  if (registered) return;
  registered = true;

  monaco.editor.defineTheme('crosslang-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '636675', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'c4b5fd' },
      { token: 'string', foreground: 'a7f3d0' },
      { token: 'number', foreground: 'e2c290' },
      { token: 'type', foreground: 'bae6fd' },
      { token: 'function', foreground: 'e4e4e7' },
    ],
    colors: {
      'editor.background': '#0b0c0f',
      'editor.foreground': '#e4e4e7',
      'editorLineNumber.foreground': '#474a57',
      'editorLineNumber.activeForeground': '#d4d4d8',
      'editor.lineHighlightBackground': '#14151b',
      'editor.selectionBackground': '#2e314299',
      'editorGutter.background': '#0b0c0f',
      'editorIndentGuide.background1': '#1c1e26',
      'editorIndentGuide.activeBackground1': '#323544',
      'scrollbarSlider.background': '#36394566',
      'scrollbarSlider.hoverBackground': '#4a4e5e99',
    },
  });

  monaco.editor.defineTheme('crosslang-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
      { token: 'keyword', foreground: '7c3aed' },
      { token: 'string', foreground: '059669' },
      { token: 'number', foreground: 'd97706' },
      { token: 'type', foreground: '0284c7' },
    ],
    colors: {
      'editor.background': '#fcfcfd',
      'editor.foreground': '#0f172a',
      'editorLineNumber.foreground': '#94a3b8',
      'editorLineNumber.activeForeground': '#0f172a',
      'editor.lineHighlightBackground': '#f1f5f9',
      'editor.selectionBackground': '#c7d2fe88',
      'editorGutter.background': '#fcfcfd',
    },
  });
}
