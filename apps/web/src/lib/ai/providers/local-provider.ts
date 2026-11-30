/**
 * Phase 9: Local Provider Adapter
 * For Ollama, LM Studio, and other local LLM servers
 * Development/testing only - not for production use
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

// Local API types (Ollama-compatible)
interface LocalMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface LocalCompletionRequest {
  model: string;
  messages: LocalMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  stop?: string[];
  stream?: boolean;
}

interface LocalCompletionResponse {
  model: string;
  created_at: string;
  message: LocalMessage;
  done: boolean;
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  eval_count?: number;
}

interface LocalStreamChunk {
  model: string;
  created_at: string;
  message: LocalMessage;
  done: boolean;
  // These fields are present when done: true
  prompt_eval_count?: number;
  eval_count?: number;
  total_duration?: number;
  load_duration?: number;
}

interface LocalModel {
  name: string;
  model: string;
  modified_at: string;
  size: number;
  digest: string;
  details: {
    format: string;
    family: string;
    families: string[];
    parameter_size: string;
    quantization_level: string;
  };
}

interface LocalModelsResponse {
  models: LocalModel[];
}

// Default local models info (approximations)
const LOCAL_MODELS: Record<string, ModelInfo> = {
  'llama3.2': {
    id: 'llama3.2',
    name: 'Llama 3.2',
    provider: 'local',
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: false,
    pricing: { inputPer1k: 0, outputPer1k: 0 },
  },
  'llama3.1': {
    id: 'llama3.1',
    name: 'Llama 3.1',
    provider: 'local',
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: false,
    pricing: { inputPer1k: 0, outputPer1k: 0 },
  },
  'mistral': {
    id: 'mistral',
    name: 'Mistral 7B',
    provider: 'local',
    maxTokens: 32768,
    supportsStreaming: true,
    supportsTools: false,
    pricing: { inputPer1k: 0, outputPer1k: 0 },
  },
  'codellama': {
    id: 'codellama',
    name: 'Code Llama',
    provider: 'local',
    maxTokens: 16384,
    supportsStreaming: true,
    supportsTools: false,
    pricing: { inputPer1k: 0, outputPer1k: 0 },
  },
  'phi3': {
    id: 'phi3',
    name: 'Phi-3 Mini',
    provider: 'local',
    maxTokens: 128000,
    supportsStreaming: true,
    supportsTools: false,
    pricing: { inputPer1k: 0, outputPer1k: 0 },
  },
};

const DEFAULT_MODEL = 'llama3.2';

/**
 * Local Provider Implementation (Ollama/LM Studio compatible)
 * DEVELOPMENT ONLY - No authentication, no rate limiting, no SLA
 */
export class LocalProvider extends BaseProvider {
  public readonly type: AIProviderType = 'local';
  private baseUrl: string;
  private circuitBreaker: CircuitBreaker;
  private retryPolicy: RetryPolicy;

  constructor(config?: Partial<ProviderConfig>) {
    const model = config?.model ?? DEFAULT_MODEL;
    const modelInfo = LOCAL_MODELS[model] ?? LOCAL_MODELS[DEFAULT_MODEL];

    const defaultConfig: ProviderConfig = {
      type: 'local',
      baseUrl: process.env.LOCAL_LLM_BASE_URL ?? 'http://localhost:11434',
      model,
      maxTokens: config?.maxTokens ?? modelInfo.maxTokens,
      temperature: config?.temperature ?? 0.7,
      timeoutMs: config?.timeoutMs ?? 60000, // Longer timeout for local models
      maxRetries: config?.maxRetries ?? 2,
      ...config,
    };

    super(defaultConfig, modelInfo);
    this.baseUrl = defaultConfig.baseUrl!;
    this.circuitBreaker = new CircuitBreaker(3, 1, 60000);
    this.retryPolicy = {
      maxRetries: this.config.maxRetries,
      baseDelayMs: 2000,
      maxDelayMs: 15000,
      retryableCodes: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'timeout', 'connection_refused'],
      retryableStatusCodes: [408, 500, 502, 503, 504],
    };
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    return executeWithRetry(
      async () => {
        await this.checkCircuitBreaker();

        const payload = this.buildRequestPayload(request, false);
        const response = await this.makeRequest<LocalCompletionResponse>('/api/chat', payload);

        return this.transformResponse(response);
      },
      this.retryPolicy,
      this.circuitBreaker
    );
  }

  async *streamComplete(request: CompletionRequest): AsyncIterable<StreamChunk> {
    await this.checkCircuitBreaker();

    const payload = this.buildRequestPayload(request, true);
    const stream = await this.makeStreamRequest('/api/chat', payload);

    let accumulatedContent = '';
    let finalUsage: TokenUsage | undefined;

    for await (const chunk of stream) {
      if (chunk.message?.content) {
        accumulatedContent += chunk.message.content;
      }

      if (chunk.done) {
        finalUsage = {
          inputTokens: chunk.prompt_eval_count ?? 0,
          outputTokens: chunk.eval_count ?? 0,
          totalTokens: (chunk.prompt_eval_count ?? 0) + (chunk.eval_count ?? 0),
        };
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
    // Rough approximation for local models
    return Math.ceil(text.length / 4);
  }

  async countMessageTokens(messages: Array<{ role: string; content: string }>): Promise<number> {
    let total = 0;
    for (const msg of messages) {
      total += await this.countTokens(msg.content);
      total += 4;
    }
    return total;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await this.makeRequest<LocalModelsResponse>('/api/tags', undefined, 'GET');
      return Array.isArray(response.models) && response.models.length > 0;
    } catch {
      return false;
    }
  }

  /**
   * Get available local models
   */
  async listModels(): Promise<string[]> {
    try {
      const response = await this.makeRequest<LocalModelsResponse>('/api/tags', undefined, 'GET');
      return response.models.map(m => m.name);
    } catch {
      return [];
    }
  }

  /**
   * Pull a model (Ollama only)
   */
  async pullModel(modelName: string): Promise<boolean> {
    try {
      await this.makeRequest('/api/pull', { name: modelName, stream: false });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Build the request payload for local API
   */
  private buildRequestPayload(request: CompletionRequest, stream: boolean): LocalCompletionRequest {
    const options = this.applyDefaults(request.options ?? {});
    const messages = this.buildMessages(request);

    return {
      model: this.config.model,
      messages: messages as LocalMessage[],
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      top_p: options.topP,
      stop: options.stop.length > 0 ? options.stop : undefined,
      stream,
    };
  }

  /**
   * Make a standard HTTP request to local API
   */
  private async makeRequest<T>(endpoint: string, body?: unknown, method: string = 'POST'): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw this.createError(
          `Local LLM API error: ${response.status} ${errorText}`,
          'LOCAL_API_ERROR',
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
      if (error instanceof TypeError && error.message.includes('fetch')) {
        throw this.createError(
          'Cannot connect to local LLM server. Is Ollama/LM Studio running?',
          'CONNECTION_REFUSED',
          0,
          true
        );
      }
      throw error;
    }
  }

  /**
   * Make a streaming request to local API
   */
  private async makeStreamRequest(
    endpoint: string,
    body: LocalCompletionRequest
  ): Promise<AsyncIterable<LocalStreamChunk>> {
    const url = `${this.baseUrl}${endpoint}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeoutMs);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/x-ndjson',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw this.createError(
        `Local LLM API error: ${response.status} ${errorText}`,
        'LOCAL_API_ERROR',
        response.status,
        this.isRetryableStatus(response.status)
      );
    }

    if (!response.body) {
      throw this.createError('No response body', 'NO_RESPONSE_BODY', 500, false);
    }

    return this.parseNDJSONStream(response.body);
  }

  /**
   * Parse Newline Delimited JSON stream (Ollama format)
   */
  private async *parseNDJSONStream(body: ReadableStream<Uint8Array>): AsyncIterable<LocalStreamChunk> {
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
          if (!line.trim()) continue;
          try {
            yield JSON.parse(line) as LocalStreamChunk;
          } catch {
            // Ignore parse errors
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Transform local response to our standard format
   */
  private transformResponse(response: LocalCompletionResponse): CompletionResponse {
    return {
      content: response.message.content ?? '',
      usage: {
        inputTokens: response.prompt_eval_count ?? 0,
        outputTokens: response.eval_count ?? 0,
        totalTokens: (response.prompt_eval_count ?? 0) + (response.eval_count ?? 0),
      },
      model: response.model,
      finishReason: response.done ? 'stop' : 'length',
      provider: this.type,
    };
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
 * Factory function to create LocalProvider
 * DEVELOPMENT ONLY - Not for production use
 */
export function createLocalProvider(config?: Partial<ProviderConfig>): LocalProvider {
  if (process.env.NODE_ENV === 'production') {
    console.warn('[LocalProvider] WARNING: LocalProvider should not be used in production!');
  }
  return new LocalProvider(config);
}