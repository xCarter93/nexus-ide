import type { ProviderAdapter } from './types';

const adapters = new Map<string, ProviderAdapter>();

export function registerAdapter(adapter: ProviderAdapter): void {
  adapters.set(adapter.providerId, adapter);
}

export function getAdapter(providerId: string): ProviderAdapter | undefined {
  return adapters.get(providerId);
}

export function getAllProviderIds(): string[] {
  return Array.from(adapters.keys());
}
