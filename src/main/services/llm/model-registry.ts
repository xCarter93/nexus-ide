import type { ModelInfo } from '@nexus-ide/shared';

const MODELS: ModelInfo[] = [
  // Anthropic
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', providerId: 'anthropic', contextWindow: 200000, maxOutput: 16000, supportsTools: true },
  { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', providerId: 'anthropic', contextWindow: 200000, maxOutput: 8192, supportsTools: true },
  // OpenAI
  { id: 'gpt-4o', name: 'GPT-4o', providerId: 'openai', contextWindow: 128000, maxOutput: 16384, supportsTools: true },
  { id: 'gpt-4o-mini', name: 'GPT-4o Mini', providerId: 'openai', contextWindow: 128000, maxOutput: 16384, supportsTools: true },
  { id: 'o3-mini', name: 'o3 Mini', providerId: 'openai', contextWindow: 200000, maxOutput: 100000, supportsTools: true },
  // Gemini
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', providerId: 'gemini', contextWindow: 1048576, maxOutput: 65536, supportsTools: true },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', providerId: 'gemini', contextWindow: 1048576, maxOutput: 65536, supportsTools: true },
  // OpenRouter (uses openai SDK with different base URL)
  { id: 'anthropic/claude-sonnet-4-20250514', name: 'Claude Sonnet 4 (OpenRouter)', providerId: 'openrouter', contextWindow: 200000, maxOutput: 16000, supportsTools: true },
  { id: 'openai/gpt-4o', name: 'GPT-4o (OpenRouter)', providerId: 'openrouter', contextWindow: 128000, maxOutput: 16384, supportsTools: true },
  { id: 'google/gemini-2.5-flash', name: 'Gemini 2.5 Flash (OpenRouter)', providerId: 'openrouter', contextWindow: 1048576, maxOutput: 65536, supportsTools: true },
];

export function getModelsForProvider(providerId: string): ModelInfo[] {
  return MODELS.filter((m) => m.providerId === providerId);
}

export function getAllModels(): ModelInfo[] {
  return MODELS;
}

export function getModelById(modelId: string): ModelInfo | undefined {
  return MODELS.find((m) => m.id === modelId);
}
