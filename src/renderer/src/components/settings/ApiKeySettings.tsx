import { useState, useEffect } from 'react';
import { Brain, Sparkles, Gem, Globe, Eye, EyeOff, Loader2 } from 'lucide-react';
import { Input } from '@renderer/components/ui/input';
import { Button } from '@renderer/components/ui/button';
import { Badge } from '@renderer/components/ui/badge';
import { Separator } from '@renderer/components/ui/separator';
import type { LucideIcon } from 'lucide-react';

const PROVIDERS = [
  { id: 'anthropic', name: 'Anthropic', icon: Brain, color: 'oklch(0.72 0.12 30)' },
  { id: 'openai', name: 'OpenAI', icon: Sparkles, color: 'oklch(0.78 0.05 160)' },
  { id: 'gemini', name: 'Google Gemini', icon: Gem, color: 'oklch(0.72 0.15 250)' },
  { id: 'openrouter', name: 'OpenRouter', icon: Globe, color: 'oklch(0.72 0.08 290)' },
] as const;

type ProviderStatus = 'unknown' | 'connected' | 'error';

interface ProviderState {
  apiKey: string;
  savedKey: string;
  status: ProviderStatus;
  testing: boolean;
  error: string | null;
  showKey: boolean;
}

function ProviderSection({
  provider,
  state,
  onChange,
}: {
  provider: (typeof PROVIDERS)[number];
  state: ProviderState;
  onChange: (update: Partial<ProviderState>) => void;
}) {
  const Icon: LucideIcon = provider.icon;
  const isDirty = state.apiKey !== state.savedKey;

  const handleTestConnection = async () => {
    onChange({ testing: true, error: null });
    try {
      await window.nexus.invoke('agent:test-provider', provider.id, state.apiKey);
      onChange({ testing: false, status: 'connected', error: null });
    } catch (err) {
      onChange({
        testing: false,
        status: 'error',
        error: err instanceof Error ? err.message : 'Request failed',
      });
    }
  };

  const handleSave = async () => {
    try {
      await window.nexus.invoke('credentials:set', `api-key:${provider.id}`, state.apiKey);
      onChange({ savedKey: state.apiKey, status: 'unknown', error: null });
    } catch (err) {
      onChange({
        error: err instanceof Error ? err.message : 'Failed to save',
      });
    }
  };

  return (
    <div className="space-y-3 py-4">
      <div className="flex items-center gap-2">
        <Icon className="size-4" style={{ color: provider.color }} />
        <span className="text-sm font-medium">{provider.name}</span>
        {state.savedKey ? (
          state.status === 'connected' ? (
            <Badge variant="secondary" className="text-green-400 border-green-400/20 bg-green-400/10">
              Connected
            </Badge>
          ) : state.status === 'error' ? (
            <Badge variant="secondary" className="text-destructive border-destructive/20 bg-destructive/10">
              Error
            </Badge>
          ) : (
            <Badge variant="secondary">Key saved</Badge>
          )
        ) : (
          <Badge variant="outline" className="text-muted-foreground">
            Not configured
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Input
          type={state.showKey ? 'text' : 'password'}
          value={state.apiKey}
          onChange={(e) => onChange({ apiKey: e.target.value })}
          placeholder={`Enter ${provider.name} API key`}
          className="flex-1"
        />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onChange({ showKey: !state.showKey })}
          aria-label={state.showKey ? 'Hide API key' : 'Show API key'}
        >
          {state.showKey ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="default"
          className="min-h-[44px]"
          onClick={handleTestConnection}
          disabled={!state.apiKey || state.testing}
        >
          {state.testing ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Test Connection
        </Button>
        <Button
          variant="default"
          size="default"
          className="min-h-[44px]"
          onClick={handleSave}
          disabled={!isDirty || !state.apiKey}
        >
          Save API Key
        </Button>
      </div>

      {state.error && (
        <p className="text-xs text-destructive">
          Request failed: {state.error}. Check your API key or try again.
        </p>
      )}
    </div>
  );
}

const defaultProviderState = (): ProviderState => ({
  apiKey: '',
  savedKey: '',
  status: 'unknown',
  testing: false,
  error: null,
  showKey: false,
});

export function ApiKeySettings() {
  const [providers, setProviders] = useState<Record<string, ProviderState>>(() =>
    Object.fromEntries(PROVIDERS.map((p) => [p.id, defaultProviderState()]))
  );

  useEffect(() => {
    PROVIDERS.forEach(async (p) => {
      try {
        const key = await window.nexus.invoke('credentials:get', `api-key:${p.id}`);
        if (key) {
          setProviders((prev) => ({
            ...prev,
            [p.id]: { ...prev[p.id], apiKey: key, savedKey: key },
          }));
        }
      } catch {
        // No key stored yet
      }
    });
  }, []);

  const updateProvider = (id: string, update: Partial<ProviderState>) => {
    setProviders((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...update },
    }));
  };

  const hasAnyKey = PROVIDERS.some((p) => providers[p.id]?.savedKey);

  return (
    <div className="mx-auto max-w-xl space-y-2 p-6">
      <h2 className="text-xl font-semibold tracking-tight">API Keys & Providers</h2>
      <p className="text-sm text-muted-foreground">
        Configure API keys for LLM providers to enable agent capabilities.
      </p>

      {!hasAnyKey && (
        <div className="rounded-md border border-dashed border-muted-foreground/25 p-4 text-center">
          <p className="text-sm text-muted-foreground">No API keys configured</p>
          <p className="text-xs text-muted-foreground/70 mt-1">
            Add an API key for at least one provider to start using agents.
          </p>
        </div>
      )}

      {PROVIDERS.map((provider, i) => (
        <div key={provider.id}>
          {i > 0 && <Separator />}
          <ProviderSection
            provider={provider}
            state={providers[provider.id]}
            onChange={(update) => updateProvider(provider.id, update)}
          />
        </div>
      ))}
    </div>
  );
}
