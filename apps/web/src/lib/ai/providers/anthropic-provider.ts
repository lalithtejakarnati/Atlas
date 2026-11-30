/**
 * Phase 9: Anthropic Provider Adapter
 * Production-ready Anthropic (Claude) API integration with retry, timeout, and circuit breaker
 */

import {
  AIProviderType,
  ProviderConfig,
  ModelInfo,
  CompletionRequest,
  CompletionResponse,
  StreamChunk,
  TokenUsage,
  ProviderError,
} from '../types';

import { BaseProvider, CircuitBreaker, RetryPolicy, executeWithRetry, withTimeout } from './provider';

// Anthropic API types
interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface AnthropicCompletionRequest {
  model: string;
  messages: AnthropicMessage[];
  system?: string;
  max_tokens: number;
  temperature?: number;
  top_p?: number;
  stop_sequences?: string[];
  stream?: boolean;
}

interface AnthropicCompletionResponse {
  id: string;
  type: string;
  role: string;
  content: Array<{ type: string; text: string }>;
  model: string;
  stop_reason: string | null;
  stop_sequence: string | null;
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
}

interface AnthropicStreamEvent {
  type: string;
  index?: number;
  delta?: { type: string; text: string };
  message?: AnthropicCompletionResponse;
}

// Model configurations
const ANTHROPIC_MODELS: Record<string, ModelInfo> = {
  'claude-3-5-sonnet-20241022': {
    id: 'claude-3-5-sonnet-20241022',
    name: 'Claude 3.5 Sonnet',
    provider: 'anthropic',
    maxTokens: 200000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.003, outputPer1k: 0.015 },
  },
  'claude-3-5-haiku-20241022': {
    id: 'claude-3-5-haiku-20241022',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    maxTokens: 200000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.0008, outputPer1k: 0.004 },
  },
  'claude-3-opus-20240229': {
    id: 'claude-3-opus-20240229',
    name: 'Claude 3 Opus',
    provider: 'anthropic',
    maxTokens: 200000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.015, outputPer1k: 0.075 },
  },
  'claude-3-sonnet-20240229': {
    id: 'claude-3-sonnet-20240229',
    name: 'Claude 3 Sonnet',
    provider: 'anthropic',
    maxTokens: 200000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.003, outputPer1k: 0.015 },
  },
  'claude-3-haiku-20240307': {
    id: 'claude-3-haiku-20240307',
    name: 'Claude 3 Haiku',
    provider: 'anthropic',
    maxTokens: 200000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.00025, outputPer1k: 0.00125 },
  },
};

const DEFAULT_MODEL = 'claude-3-5-haiku-20241022';

/**
 * Anthropic Provider Implementation
 */
export class AnthropicProvider extends BaseProvider {
  public readonly type: AIProviderType = 'anthropic';
  private baseUrl: string;
  private anthropicVersion: string;
  private circuitBreaker: CircuitBreaker;
  private retryPolicy: RetryPolicy;

  constructor(config?: Partial<ProviderConfig>) {
    const model = config?.model ?? DEFAULT_MODEL;
    const modelInfo = ANTHROPIC_MODELS[model] ?? ANTHROPIC_MODELS[DEFAULT_MODEL];

    const defaultConfig: ProviderConfig = {
      type: 'anthropic',
      apiKey: process.env.ANTHROPIC_API_KEY,
      baseUrl: process.env.ANTHROPIC_BASE_URL ?? 'https://api.anthropic.com',
      model,
      maxTokens: config?.maxTokens ?? modelInfo.maxTokens,
      temperature: config?.temperature ?? 0.7,
      timeoutMs: config?.timeoutMs ?? 30000,
      maxRetries: config?.maxRetries ?? 3,
      ...config,
    };

    if (!defaultConfig.apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is required for AnthropicProvider');
    }

    super(defaultConfig, modelInfo);
    this.baseUrl = defaultConfig.baseUrl!;
    this.anthropicVersion = '2023-06-01';
    this.circuitBreaker = new CircuitBreaker(5, 2, 30000);
    this.retryPolicy = {
      maxRetries: this.config.maxRetries,
      baseDelayMs: 1000,
      maxDelayMs: 10000,
      retryableCodes: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'timeout', 'rate_limit_exceeded'],
      retryableStatusCodes: [408, 429, 500, 502, 503, 504],
    };
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    return executeWithRetry(
      async () => {
        await this.checkCircuitBreaker();

        const payload = this.buildRequestPayload(request, false);
        const response = await this.makeRequest<AnthropicCompletionResponse>('/v1/messages', payload);

        return this.transformResponse(response);
      },
      this.retryPolicy,
      this.circuitBreaker
    );
  }

  async *streamComplete(request: CompletionRequest): AsyncIterable<StreamChunk> {
    await this.checkCircuitBreaker();

    const payload = this.buildRequestPayload(request, true);
    const stream = await this.makeStreamRequest('/v1/messages', payload);

    let accumulatedContent = '';
    let finalUsage: TokenUsage | undefined;

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta?.text) {
        accumulatedContent += event.delta.text;
      }

      if (event.type === 'message_delta' && event.message?.usage) {
        finalUsage = {
          inputTokens: event.message.usage.input_tokens,
          outputTokens: event.message.usage.output_tokens,
          totalTokens: event.message.usage.input_tokens + event.message.usage.output_tokens,
        };
      }

      if (event.type === 'message_stop') {
        yield {
          content: accumulatedContent,
          isComplete: true,
          usage: finalUsage,
        };
        break;
      }

      yield {
        content: accumulatedContent,
        isComplete: false,
      };
    }

    this.circuitBreaker.recordSuccess();
  }

  async countTokens(text: string): Promise<number> {
    // Anthropic uses similar tokenization to OpenAI - rough approximation
    // For production, use Anthropic's token counting API
    return Math.ceil(text.length / 4);
  }

  async countMessageTokens(messages: Array<{ role: string; content: string }>): Promise<number> {
    let total = 0;
    for (const msg of messages) {
      total += await this.countTokens(msg.content);
      total += 4; // Role overhead
    }
    return total;
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Anthropic doesn't have a models endpoint, so we do a minimal completion
      const response = await this.makeRequest<AnthropicCompletionResponse>('/v1/messages', {
        model: this.config.model,
        messages: [{ role: 'user', content: 'Hi' }],
        max_tokens: 1,
      });
      return !!response.id;
    } catch {
      return false;
    }
  }

  /**
   * Build the request payload for Anthropic API
   */
  private buildRequestPayload(request: CompletionRequest, stream: boolean): AnthropicCompletionRequest {
    const options = this.applyDefaults(request.options ?? {});
    const messages = this.buildMessages(request);

    // Separate system prompt from messages
    const systemPrompt = messages.find(m => m.role === 'system')?.content;
    const userMessages = messages.filter(m => m.role !== 'system') as AnthropicMessage[];

    return {
      model: this.config.model,
      messages: userMessages,
      system: systemPrompt ?? options.systemPrompt ?? undefined,
      max_tokens: options.maxTokens,
      temperature: options.temperature,
      top_p: options.topP,
      stop_sequences: options.stop.length > 0 ? options.stop : undefined,
      stream,
    };
  }

  /**
   * Make a standard HTTP request to Anthropic API
   */
  private async makeRequest<T>(endpoint: string, body: AnthropicCompletionRequest): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'x-api-key': this.config.apiKey!,
          'anthropic-version': this.anthropicVersion,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw this.createError(
          errorData.error?.message ?? `Anthropic API error: ${response.status}`,
          'ANTHROPIC_API_ERROR',
          response.status,
          this.isRetryableStatus(response.status)
        );
      }

      return await response.json() as T;
    } catch (error) {
      clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw this.createError('Request timeout', 'TIMEOUT', 408, true);
      }
      throw error;
    }
  }

  /**
   * Make a streaming request to Anthropic API
   */
  private async makeStreamRequest(
    endpoint: string,
    body: AnthropicCompletionRequest
  ): Promise<AsyncIterable<AnthropicStreamEvent>> {
    const url = `${this.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'x-api-key': this.config.apiKey!,
        'anthropic-version': this.anthropicVersion,
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw this.createError(
        errorData.error?.message ?? `Anthropic API error: ${response.status}`,
        'ANTHROPIC_API_ERROR',
        response.status,
        this.isRetryableStatus(response.status)
      );
    }

    if (!response.body) {
      throw this.createError('No response body', 'NO_RESPONSE_BODY', 500, false);
    }

    return this.parseSSEStream(response.body);
  }

  /**
   * Parse Server-Sent Events stream from Anthropic
   */
  private async *parseSSEStream(body: ReadableStream<Uint8Array>): AsyncIterable<AnthropicStreamEvent> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (!data) continue;
            try {
              yield JSON.parse(data) as AnthropicStreamEvent;
            } catch {
              // Ignore parse errors
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Transform Anthropic response to our standard format
   */
  private transformResponse(response: AnthropicCompletionResponse): CompletionResponse {
    const content = response.content.map(c => c.text).join('');
    return {
      content,
      usage: {
        inputTokens: response.usage.input_tokens,
        outputTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      },
      model: response.model,
      finishReason: this.mapFinishReason(response.stop_reason),
      provider: this.type,
    };
  }

  /**
   * Map Anthropic stop reason to our standard
   */
  private mapFinishReason(reason: string | null): CompletionResponse['finishReason'] {
    switch (reason) {
      case 'end_turn': return 'stop';
      case 'max_tokens': return 'length';
      case 'stop_sequence': return 'stop';
      case 'tool_use': return 'stop';
      default: return 'stop';
    }
  }

  /**
   * Check if status code is retryable
   */
  private isRetryableStatus(status: number): boolean {
    return this.retryPolicy.retryableStatusCodes.includes(status);
  }

  /**
   * Check circuit breaker before making request
   */
  private async checkCircuitBreaker(): Promise<void> {
    if (!this.circuitBreaker.canExecute()) {
      throw this.createError(
        'Circuit breaker is OPEN - too many failures',
        'CIRCUIT_BREAKER_OPEN',
        503,
        true
      );
    }
  }
}

/**
 * Factory function to create AnthropicProvider
 */
export function createAnthropicProvider(config?: Partial<ProviderConfig>): AnthropicProvider {
  return new AnthropicProvider(config);
}