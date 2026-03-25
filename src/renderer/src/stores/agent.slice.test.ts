import { describe, test } from 'vitest';

describe('AgentSlice', () => {
  describe('session management', () => {
    test.todo('createAgentSession creates session with correct defaults');
    test.todo('removeAgentSession removes session from state');
    test.todo('updateAgentSession updates partial session fields');
  });

  describe('streaming', () => {
    test.todo('appendStreamingContent concatenates text to session');
    test.todo('finalizeStreamingMessage creates assistant message from streaming content');
    test.todo('finalizeStreamingMessage clears streaming state');
  });

  describe('status transitions', () => {
    test.todo('transitionAgentStatus updates session status');
    test.todo('transitioning to streaming sets isStreaming true');
    test.todo('transitioning to error sets error message');
  });

  describe('model switching', () => {
    test.todo('updateAgentModel changes provider and model on session');
    test.todo('model can be switched mid-conversation without losing messages');
  });

  describe('diff state', () => {
    test.todo('addPendingDiff adds diff to session');
    test.todo('updatePendingDiff updates diff status');
    test.todo('openDiffTab adds to activeDiffTabs');
    test.todo('closeDiffTab removes from activeDiffTabs');
  });

  describe('multi-surface focus', () => {
    test.todo('sidebarActiveAgentId and canvas selection are independent');
    test.todo('setAgentSidebarVisible toggles sidebar state');
  });
});
