import { GoogleGenAI, type Content, type Part } from '@google/genai';
import type { ChatRequest, StreamEvent, ModelInfo, ChatMessage } from '@nexus-ide/shared';
import type { ProviderAdapter } from './types';
import { getModelsForProvider } from './model-registry';

/**
 * Map ChatMessage[] to Gemini content format.
 * - 'user' and 'tool_result' map to role 'user'
 * - 'assistant' maps to role 'model'
 * - 'system' messages are filtered (handled via systemInstruction)
 */
function toGeminiContents(messages: ChatMessage[]): Content[] {
  return messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      if (m.role === 'tool_result') {
        return {
          role: 'user' as const,
          parts: [
            {
              functionResponse: {
                name: m.toolCallId ?? 'unknown',
                response: { result: m.content },
              },
            },
          ],
        };
      }

      const role = m.role === 'assistant' ? 'model' : 'user';
      return {
        role,
        parts: [{ text: m.content }] as Part[],
      };
    });
}

export class GeminiAdapter implements ProviderAdapter {
  readonly providerId = 'gemini';

  models(): ModelInfo[] {
    return getModelsForProvider('gemini');
  }

  async stream(
    request: ChatRequest,
    apiKey: string,
    onEvent: (event: StreamEvent) => void,
    signal: AbortSignal,
  ): Promise<void> {
    const ai = new GoogleGenAI({ apiKey });

    const tools = request.tools?.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: t.inputSchema,
    }));

    const functionDeclarations = tools && tools.length > 0 ? tools : undefined;

    try {
      const stream = await ai.models.generateContentStream({
        model: request.model,
        contents: toGeminiContents(request.messages),
        config: {
          maxOutputTokens: request.maxTokens ?? 4096,
          systemInstruction: request.systemPrompt,
          ...(functionDeclarations
            ? { tools: [{ functionDeclarations }] }
            : {}),
        },
      });

      let lastUsage: { promptTokenCount?: number; candidatesTokenCount?: number } | undefined;

      for await (const chunk of stream) {
        // Check abort signal each iteration
        if (signal.aborted) {
          break;
        }

        // Track usage from the last chunk (cumulative in Gemini streams)
        if (chunk.usageMetadata) {
          lastUsage = chunk.usageMetadata;
        }

        // Text content
        if (chunk.text) {
          onEvent({ type: 'text_delta', text: chunk.text });
        }

        // Function calls
        if (chunk.functionCalls) {
          for (const fc of chunk.functionCalls) {
            const callId = fc.name ?? 'unknown';
            onEvent({
              type: 'tool_call_start',
              id: callId,
              name: fc.name ?? 'unknown',
            });
            onEvent({
              type: 'tool_call_delta',
              id: callId,
              args: JSON.stringify(fc.args ?? {}),
            });
            onEvent({ type: 'tool_call_end', id: callId });
          }
        }
      }

      // Emit message_end with usage from last chunk
      onEvent({
        type: 'message_end',
        usage: {
          inputTokens: lastUsage?.promptTokenCount ?? 0,
          outputTokens: lastUsage?.candidatesTokenCount ?? 0,
        },
      });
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
      const ai = new GoogleGenAI({ apiKey });
      await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: 'hi',
        config: { maxOutputTokens: 1 },
      });
      return { ok: true };
    } catch (e: unknown) {
      return { ok: false, error: (e as Error).message };
    }
  }
}
