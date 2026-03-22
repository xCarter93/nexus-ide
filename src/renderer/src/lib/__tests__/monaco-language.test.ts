import { describe, it, expect } from 'vitest';
import { toMonacoLanguageId } from '../monaco-language';

describe('toMonacoLanguageId', () => {
  it('maps typescriptreact to typescript', () => {
    expect(toMonacoLanguageId('typescriptreact')).toBe('typescript');
  });

  it('maps javascriptreact to javascript', () => {
    expect(toMonacoLanguageId('javascriptreact')).toBe('javascript');
  });

  it('passes through typescript unchanged', () => {
    expect(toMonacoLanguageId('typescript')).toBe('typescript');
  });

  it('passes through javascript unchanged', () => {
    expect(toMonacoLanguageId('javascript')).toBe('javascript');
  });

  it('passes through json unchanged', () => {
    expect(toMonacoLanguageId('json')).toBe('json');
  });

  it('passes through css unchanged', () => {
    expect(toMonacoLanguageId('css')).toBe('css');
  });

  it('passes through python unchanged', () => {
    expect(toMonacoLanguageId('python')).toBe('python');
  });

  it('passes through plaintext unchanged', () => {
    expect(toMonacoLanguageId('plaintext')).toBe('plaintext');
  });
});
