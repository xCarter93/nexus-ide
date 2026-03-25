import OpenAI from 'openai';
import type { ChatRequest, StreamEvent, ModelInfo, ChatMessage } from '@nexus-ide/shared';
import type { ProviderAdapter } from './types';
import { getModelsForProvider } from './model-registry';

/**
 * Map ChatMessage[] to OpenAI chat completion message format.
 * - 'tool_result' role maps to OpenAI 'tool' role with tool_call_id
 */
function toOpenAIMessages(
  messages: ChatMessage[],
  systemPrompt?: string,
): OpenAI.ChatCompletionMessageParam[] {
  const result: OpenAI.ChatCompletionMessageParam[] = [];

  if (systemPrompt) {
    result.push({ role: 'system', content: systemPrompt });
  }

  for (const m of messages) {
    if (m.role === 'tool_result') {
      result.push({
        role: 'tool',
        content: m.content,
        tool_call_id: m.toolCallId!,
      });
    } else if (m.role === 'system') {
      result.push({ role: 'system', content: m.content });
    } else {
      result.push({
        role: m.role as 'user' | 'assistant',
        content: m.content,
      });
    }
  }

  return result;
}

export class OpenAIAdapter implements ProviderAdapter {
  readonly providerId: string;
  private readonly baseURL: string | undefined;

  constructor(providerId: string, baseURL?: string) {
    this.providerId = providerId;
    this.baseURL = baseURL;
  }

  models(): ModelInfo[] {
    return getModelsForProvider(this.providerId);
  }

  async stream(
    request: ChatRequest,
    apiKey: string,
    onEvent: (event: StreamEvent) => void,
    signal: AbortSignal,
  ): Promise<void> {
    const client = new OpenAI({
      apiKey,
      ...(this.baseURL ? { baseURL: this.baseURL } : {}),
    });

    const tools = request.tools?.map((t) => ({
      type: 'function' as const,
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));

    try {
      const stream = await client.chat.completions.create(
        {
          model: request.model,
          max_tokens: request.maxTokens ?? 4096,
          stream: true,
          stream_options: { include_usage: true },
          messages: toOpenAIMessages(request.messages, request.systemPrompt),
          ...(tools && tools.length > 0 ? { tools } : {}),
        },
        { signal },
      );

      const toolCallAccumulators = new Map<
        number,
        { id: string; name: string; args: string }
      >();

      for await (const chunk of stream) {
        const choice = chunk.choices[0];

        if (choice?.delta?.content) {
          onEvent({ type: 'text_delta', text: choice.delta.content });
        }

        if (choice?.delta?.tool_calls) {
          for (const tc of choice.delta.tool_calls) {
            if (tc.id) {
              toolCallAccumulators.set(tc.index, {
                id: tc.id,
                name: tc.function?.name ?? '',
                args: '',
              });
              onEvent({
                type: 'tool_call_start',
                id: tc.id,
                name: tc.function?.name ?? '',
              });
            }
            if (tc.function?.arguments) {
              const acc = toolCallAccumulators.get(tc.index);
              if (acc) {
                acc.args += tc.function.arguments;
                onEvent({
                  type: 'tool_call_delta',
                  id: acc.id,
                  args: tc.function.arguments,
                });
              }
            }
          }
        }

        if (choice?.finish_reason === 'tool_calls') {
          for (const [, acc] of toolCallAccumulators) {
            onEvent({ type: 'tool_call_end', id: acc.id });
          }
        }

        // Usage comes in the final chunk (with stream_options.include_usage)
        if (chunk.usage) {
          onEvent({
            type: 'message_end',
            usage: {
              inputTokens: chunk.usage.prompt_tokens,
              outputTokens: chunk.usage.completion_tokens,
            },
          });
        }
      }
    } catch (err: unknown) {
      const error = err as Error & { status?: number };
      onEvent({
        type: 'error',
        message: error.message,
        retryable: error.status === 429,
      });
    }
  }

  async testConnection(apiKey: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const client = new OpenAI({
        apiKey,
        ...(this.baseURL ? { baseURL: this.baseURL } : {}),
      });

      const models = this.models();
      const testModel = models[0]?.id ?? 'gpt-4o-mini';

      await client.chat.completions.create({
        model: testModel,
        max_tokens: 1,
        messages: [{ role: 'user', content: 'hi' }],
      });
      return { ok: true };
    } catch (e: unknown) {
      return { ok: false, error: (e as Error).message };
    }
  }
}
