import { describe, test } from 'vitest';

describe('Agent IPC Handlers', () => {
  describe('agent:send-message', () => {
    test.todo('routes to correct provider adapter');
    test.todo('returns error event when no API key configured');
    test.todo('returns error event when adapter not found');
  });

  describe('agent:cancel-stream', () => {
    test.todo('aborts active stream controller');
  });

  describe('agent:test-provider', () => {
    test.todo('delegates to adapter testConnection');
  });

  describe('session persistence', () => {
    test.todo('agent:save-session delegates to store');
    test.todo('agent:list-sessions delegates to store');
    test.todo('agent:delete-session delegates to store');
  });

  describe('tool results', () => {
    test.todo('agent:submit-tool-result resolves pending tool promise');
  });
});
