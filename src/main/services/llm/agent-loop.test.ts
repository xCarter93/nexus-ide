import { describe, test } from 'vitest';

describe('Agent Loop', () => {
  describe('runAgentLoop', () => {
    test.todo('streams response when no tool calls');
    test.todo('executes tool call and resumes streaming');
    test.todo('chains multiple tool calls in sequence');
    test.todo('stops after max iterations (10)');
    test.todo('respects abort signal');
  });

  describe('tool approval flow', () => {
    test.todo('pauses for approval on non-allowlisted commands');
    test.todo('continues after approval received');
    test.todo('sends rejection result on denied command');
  });
});
