/**
 * AgentModelPicker -- dropdown select for choosing AI model.
 *
 * On mount, fetches available models from the provider via IPC.
 * Groups models by provider. Shows model name + context window size.
 * compact mode uses smaller trigger for canvas header.
 */
import { useState, useEffect, useCallback } from 'react';
import type { ModelInfo } from '@nexus-ide/shared';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectGroup,
  SelectLabel,
  SelectItem,
} from '@renderer/components/ui/select';
import { cn } from '@renderer/lib/utils';

interface AgentModelPickerProps {
  providerId: string;
  modelId: string;
  onProviderChange: (id: string) => void;
  onModelChange: (id: string) => void;
  compact?: boolean;
}

function formatContextWindow(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return String(tokens);
}

export function AgentModelPicker({
  providerId,
  modelId,
  onProviderChange,
  onModelChange,
  compact,
}: AgentModelPickerProps) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchModels = useCallback(async (pid: string) => {
    setLoading(true);
    try {
      const result = await window.nexus.invoke('agent:list-models', pid);
      setModels(result);
    } catch {
      setModels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (providerId) {
      fetchModels(providerId);
    }
  }, [providerId, fetchModels]);

  // Group models by provider
  const grouped = models.reduce<Record<string, ModelInfo[]>>((acc, model) => {
    const key = model.providerId;
    if (!acc[key]) acc[key] = [];
    acc[key].push(model);
    return acc;
  }, {});

  const providerNames: Record<string, string> = {
    anthropic: 'Anthropic',
    openai: 'OpenAI',
    gemini: 'Google Gemini',
    openrouter: 'OpenRouter',
  };

  return (
    <div className={cn('flex items-center gap-2', compact && 'gap-1')}>
      {/* Provider select */}
      <Select value={providerId} onValueChange={onProviderChange}>
        <SelectTrigger
          className={cn(
            compact ? 'h-6 text-[11px] min-w-[90px]' : 'h-7 text-xs min-w-[110px]',
          )}
          aria-label="Select AI provider"
        >
          <SelectValue placeholder="Provider" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="anthropic">Anthropic</SelectItem>
          <SelectItem value="openai">OpenAI</SelectItem>
          <SelectItem value="gemini">Google Gemini</SelectItem>
          <SelectItem value="openrouter">OpenRouter</SelectItem>
        </SelectContent>
      </Select>

      {/* Model select */}
      <Select value={modelId} onValueChange={onModelChange}>
        <SelectTrigger
          className={cn(
            compact ? 'h-6 text-[11px] min-w-[140px]' : 'h-7 text-xs min-w-[180px]',
          )}
          aria-label="Select AI model"
        >
          <SelectValue placeholder={loading ? 'Loading...' : 'Select model'} />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(grouped).map(([pid, group]) => (
            <SelectGroup key={pid}>
              <SelectLabel>{providerNames[pid] ?? pid}</SelectLabel>
              {group.map((model) => (
                <SelectItem key={model.id} value={model.id}>
                  <span className="flex items-center gap-2">
                    <span>{model.name}</span>
                    <span className="text-muted-foreground text-[10px]">
                      {formatContextWindow(model.contextWindow)} ctx
                    </span>
                  </span>
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
          {models.length === 0 && !loading && (
            <div className="px-2 py-3 text-center text-xs text-muted-foreground">
              No models available
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
