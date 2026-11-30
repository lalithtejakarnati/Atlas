/**
 * Phase 9: OpenAI Provider Adapter
 * Production-ready OpenAI API integration with retry, timeout, and circuit breaker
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

// OpenAI API types
interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface OpenAICompletionRequest {
  model: string;
  messages: OpenAIMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  stop?: string[];
  stream?: boolean;
}

interface OpenAICompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: OpenAIMessage;
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

interface OpenAIStreamChunk {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    delta: { content?: string; role?: string };
    finish_reason: string | null;
  }>;
}

interface OpenAIModel {
  id: string;
  object: string;
  created: number;
  owned_by: string;
}

interface OpenAIModelsResponse {
  object: string;
  data: OpenAIModel[];
}

// Model configurations
const OPENAI_MODELS: Record<string, ModelInfo> = {
  'gpt-4o': {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.005, outputPer1k: 0.015 },
  },
  'gpt-4o-mini': {
    id: 'gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'openai',
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.00015, outputPer1k: 0.0006 },
  },
  'gpt-4-turbo': {
    id: 'gpt-4-turbo',
    name: 'GPT-4 Turbo',
    provider: 'openai',
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.01, outputPer1k: 0.03 },
  },
  'gpt-3.5-turbo': {
    id: 'gpt-3.5-turbo',
    name: 'GPT-3.5 Turbo',
    provider: 'openai',
    maxTokens: 16385,
    supportsStreaming: true,
    supportsTools: true,
    pricing: { inputPer1k: 0.0005, outputPer1k: 0.0015 },
  },
};

const DEFAULT_MODEL = 'gpt-4o-mini';

/**
 * OpenAI Provider Implementation
 */
export class OpenAIProvider extends BaseProvider {
  public readonly type: AIProviderType = 'openai';
  private baseUrl: string;
  private circuitBreaker: CircuitBreaker;
  private retryPolicy: RetryPolicy;

  constructor(config?: Partial<ProviderConfig>) {
    const model = config?.model ?? DEFAULT_MODEL;
    const modelInfo = OPENAI_MODELS[model] ?? OPENAI_MODELS[DEFAULT_MODEL];

    const defaultConfig: ProviderConfig = {
      type: 'openai',
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
      model,
      maxTokens: config?.maxTokens ?? modelInfo.maxTokens,
      temperature: config?.temperature ?? 0.7,
      timeoutMs: config?.timeoutMs ?? 30000,
      maxRetries: config?.maxRetries ?? 3,
      ...config,
    };

    if (!defaultConfig.apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is required for OpenAIProvider');
    }

    super(defaultConfig, modelInfo);
    this.baseUrl = defaultConfig.baseUrl!;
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
        const response = await this.makeRequest<OpenAICompletionResponse>('/chat/completions', payload);

        return this.transformResponse(response);
      },
      this.retryPolicy,
      this.circuitBreaker
    );
  }

  async *streamComplete(request: CompletionRequest): AsyncIterable<StreamChunk> {
    await this.checkCircuitBreaker();

    const payload = this.buildRequestPayload(request, true);
    const response = await this.makeStreamRequest('/chat/completions', payload);

    let accumulatedContent = '';
    let finalUsage: TokenUsage | undefined;

    for await (const chunk of response) {
      if (chunk.choices[0]?.delta?.content) {
        accumulatedContent += chunk.choices[0].delta.content;
      }

      if (chunk.choices[0]?.finish_reason) {
        finalUsage = {
          inputTokens: 0, // Will be calculated from full response
          outputTokens: 0,
          totalTokens: 0,
        };
      }

      yield {
        content: accumulatedContent,
        isComplete: !!chunk.choices[0]?.finish_reason,
        usage: finalUsage,
      };
    }

    this.circuitBreaker.recordSuccess();
  }

  async countTokens(text: string): Promise<number> {
    // Use tiktoken approximation for OpenAI models
    // This is a rough approximation - for production, use @dqbd/tiktoken
    return Math.ceil(text.length / 4);
  }

  async countMessageTokens(messages: Array<{ role: string; content: string }>): Promise<number> {
    let total = 0;
    for (const msg of messages) {
      total += await this.countTokens(msg.content);
      total += 4; // Role overhead (approximation)
    }
    total += 3; // Message formatting overhead
    return total;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.makeRequest<OpenAIModelsResponse>('/models', undefined, 'GET');
      return Array.isArray(response.data);
    } catch {
      return false;
    }
  }

  /**
   * Build the request payload for OpenAI API
   */
  private buildRequestPayload(request: CompletionRequest, stream: boolean): OpenAICompletionRequest {
    const options = this.applyDefaults(request.options ?? {});
    const messages = this.buildMessages(request);

    return {
      model: this.config.model,
      messages: messages as OpenAIMessage[],
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      top_p: options.topP,
      stop: options.stop.length > 0 ? options.stop : undefined,
      stream,
    };
  }

  /**
   * Make a standard HTTP request to OpenAI API
   */
  private async makeRequest<T>(endpoint: string, body?: unknown, method: string = 'POST'): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw this.createError(
          errorData.error?.message ?? `OpenAI API error: ${response.status}`,
          'OPENAI_API_ERROR',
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
   * Make a streaming request to OpenAI API
   */
  private async makeStreamRequest(
    endpoint: string,
    body: OpenAICompletionRequest
  ): Promise<AsyncIterable<OpenAIStreamChunk>> {
    const url = `${this.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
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
        errorData.error?.message ?? `OpenAI API error: ${response.status}`,
        'OPENAI_API_ERROR',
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
   * Parse Server-Sent Events stream
   */
  private async *parseSSEStream(body: ReadableStream<Uint8Array>): AsyncIterable<OpenAIStreamChunk> {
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
            if (data === '[DONE]') return;
            try {
              yield JSON.parse(data) as OpenAIStreamChunk;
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
   * Transform OpenAI response to our standard format
   */
  private transformResponse(response: OpenAICompletionResponse): CompletionResponse {
    const choice = response.choices[0];
    return {
      content: choice.message.content ?? '',
      usage: {
        inputTokens: response.usage.prompt_tokens,
        outputTokens: response.usage.completion_tokens,
        totalTokens: response.usage.total_tokens,
      },
      model: response.model,
      finishReason: this.mapFinishReason(choice.finish_reason),
      provider: this.type,
    };
  }

  /**
   * Map OpenAI finish reason to our standard
   */
  private mapFinishReason(reason: string): CompletionResponse['finishReason'] {
    switch (reason) {
      case 'stop': return 'stop';
      case 'length': return 'length';
      case 'content_filter': return 'content_filter';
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
 * Factory function to create OpenAIProvider
 */
export function createOpenAIProvider(config?: Partial<ProviderConfig>): OpenAIProvider {
  return new OpenAIProvider(config);
}