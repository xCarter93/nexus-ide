import { describe, test } from 'vitest';

describe('ProviderAdapter Registry', () => {
  test.todo('registerAdapter stores adapter by providerId');
  test.todo('getAdapter retrieves registered adapter');
  test.todo('getAdapter returns undefined for unregistered provider');
  test.todo('getAllProviderIds returns all registered provider IDs');
});

describe('Provider testConnection', () => {
  test.todo('Anthropic adapter testConnection returns ok on valid key');
  test.todo('OpenAI adapter testConnection returns ok on valid key');
  test.todo('testConnection returns error message on invalid key');
});
