import type { ModelInfo } from '@nexus-ide/shared';

const MODELS: ModelInfo[] = [
  // Anthropic
  { id: 'claude-opus-4-6', name: 'Claude Opus 4.6', providerId: 'anthropic', contextWindow: 200000, maxOutput: 32000, supportsTools: true },
  { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', providerId: 'anthropic', contextWindow: 200000, maxOutput: 16000, supportsTools: true },
  { id: 'claude-opus-4-20250514', name: 'Claude Opus 4', providerId: 'anthropic', contextWindow: 200000, maxOutput: 32000, supportsTools: true },
  { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', providerId: 'anthropic', contextWindow: 200000, maxOutput: 16000, supportsTools: true },
  { id: 'claude-haiku-4-5-20251001', name: 'Claude Haiku 4.5', providerId: 'anthropic', contextWindow: 200000, maxOutput: 8192, supportsTools: true },
  // OpenAI
  { id: 'gpt-4.1', name: 'GPT-4.1', providerId: 'openai', contextWindow: 1047576, maxOutput: 32768, supportsTools: true },
  { id: 'gpt-4.1-mini', name: 'GPT-4.1 Mini', providerId: 'openai', contextWindow: 1047576, maxOutput: 32768, supportsTools: true },
  { id: 'o3', name: 'o3', providerId: 'openai', contextWindow: 200000, maxOutput: 100000, supportsTools: true },
  { id: 'o4-mini', name: 'o4 Mini', providerId: 'openai', contextWindow: 200000, maxOutput: 100000, supportsTools: true },
  // Gemini
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', providerId: 'gemini', contextWindow: 1048576, maxOutput: 65536, supportsTools: true },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', providerId: 'gemini', contextWindow: 1048576, maxOutput: 65536, supportsTools: true },
  // OpenRouter (uses openai SDK with different base URL)
  { id: 'anthropic/claude-opus-4-6', name: 'Claude Opus 4.6 (OpenRouter)', providerId: 'openrouter', contextWindow: 200000, maxOutput: 32000, supportsTools: true },
  { id: 'anthropic/claude-sonnet-4-6', name: 'Claude Sonnet 4.6 (OpenRouter)', providerId: 'openrouter', contextWindow: 200000, maxOutput: 16000, supportsTools: true },
  { id: 'openai/gpt-4.1', name: 'GPT-4.1 (OpenRouter)', providerId: 'openrouter', contextWindow: 1047576, maxOutput: 32768, supportsTools: true },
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
