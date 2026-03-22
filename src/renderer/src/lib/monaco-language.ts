/**
 * Maps semantic language IDs (from detectLanguage) to Monaco Editor's registered language IDs.
 *
 * Monaco registers .tsx under 'typescript' and .jsx under 'javascript' --
 * the VS Code-style IDs 'typescriptreact' and 'javascriptreact' are NOT recognized
 * by Monaco's Monarch tokenizer and cause plaintext fallback.
 *
 * detectLanguage() continues returning semantic IDs for icons/labels.
 * This function is used ONLY at monaco.editor.createModel() call sites.
 */
const TO_MONACO: Record<string, string> = {
  typescriptreact: 'typescript',
  javascriptreact: 'javascript',
};

export function toMonacoLanguageId(language: string): string {
  return TO_MONACO[language] ?? language;
}
