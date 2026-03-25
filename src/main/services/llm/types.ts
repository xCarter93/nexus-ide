import type { ChatRequest, StreamEvent, ModelInfo } from '@nexus-ide/shared';

export interface ProviderAdapter {
  readonly providerId: string;
  models(): ModelInfo[];
  stream(
    request: ChatRequest,
    apiKey: string,
    onEvent: (event: StreamEvent) => void,
    signal: AbortSignal,
  ): Promise<void>;
  testConnection(apiKey: string): Promise<{ ok: boolean; error?: string }>;
}
