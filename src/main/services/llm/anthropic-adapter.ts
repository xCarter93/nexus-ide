import Anthropic from '@anthropic-ai/sdk';
import type { ChatRequest, StreamEvent, ModelInfo, ChatMessage } from '@nexus-ide/shared';
import type { ProviderAdapter } from './types';
import { getModelsForProvider } from './model-registry';

/**
 * Map our normalized ChatMessage[] to Anthropic's message format.
 * - 'tool_result' role becomes a user message with tool_result content block
 * - 'system' messages are stripped (handled via system param)
 */
function toAnthropicMessages(
  messages: ChatMessage[],
): Anthropic.MessageParam[] {
  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      if (m.role === 'tool_result') {
        return {
          role: 'user' as const,
          content: [
            {
              type: 'tool_result' as const,
              tool_use_id: m.toolCallId!,
              content: m.content,
            },
          ],
        };
      }
      // Assistant message with tool_use blocks
      if (m.role === 'assistant' && m.toolUse && m.toolUse.length > 0) {
        const contentBlocks: Anthropic.ContentBlockParam[] = [];
        if (m.content) {
          contentBlocks.push({ type: 'text' as const, text: m.content });
        }
        for (const tu of m.toolUse) {
          contentBlocks.push({
            type: 'tool_use' as const,
            id: tu.id,
            name: tu.name,
            input: tu.input,
          });
        }
        return {
          role: 'assistant' as const,
          content: contentBlocks,
        };
      }
      return {
        role: m.role as 'user' | 'assistant',
        content: m.content,
      };
    });
}

export class AnthropicAdapter implements ProviderAdapter {
  readonly providerId = 'anthropic';

  models(): ModelInfo[] {
    return getModelsForProvider('anthropic');
  }

  async stream(
    request: ChatRequest,
    apiKey: string,
    onEvent: (event: StreamEvent) => void,
    signal: AbortSignal,
  ): Promise<void> {
    const client = new Anthropic({ apiKey });

    const tools = request.tools?.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
    }));

    try {
      console.log('[anthropic] starting stream:', { model: request.model, msgCount: request.messages.length });
      const streamParams: Record<string, unknown> = {
        model: request.model,
        max_tokens: request.maxTokens ?? 4096,
        messages: toAnthropicMessages(request.messages),
      };
      if (request.systemPrompt) {
        streamParams.system = request.systemPrompt;
      }
      if (tools && tools.length > 0) {
        streamParams.tools = tools;
      }

      const stream = client.messages.stream(
        streamParams as Parameters<typeof client.messages.stream>[0],
        { signal },
      );

      stream
        .on('text', (text) => {
          onEvent({ type: 'text_delta', text });
        })
        .on('contentBlock', (block) => {
          if (block.type === 'tool_use') {
            onEvent({
              type: 'tool_call_start',
              id: block.id,
              name: block.name,
            });
            onEvent({
              type: 'tool_call_delta',
              id: block.id,
              args: JSON.stringify(block.input),
            });
            onEvent({ type: 'tool_call_end', id: block.id });
          }
        })
        .on('finalMessage', (msg) => {
          console.log('[anthropic] finalMessage received');
          onEvent({
            type: 'message_end',
            usage: {
              inputTokens: msg.usage.input_tokens,
              outputTokens: msg.usage.output_tokens,
            },
          });
        });

      await stream.finalMessage();
      console.log('[anthropic] stream complete');
    } catch (err: unknown) {
      const error = err as Error & { status?: number };
      console.error('[anthropic] stream error:', error.message, error.status);
      onEvent({
        type: 'error',
        message: error.message,
        retryable: error.status === 429 || error.status === 529,
      });
    }
  }

  async testConnection(apiKey: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const client = new Anthropic({ apiKey });
      await client.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'hi' }],
      });
      return { ok: true };
    } catch (e: unknown) {
      return { ok: false, error: (e as Error).message };
    }
  }
}
