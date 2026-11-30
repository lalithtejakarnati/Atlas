/**
 * Phase 9: AI Provider Abstraction Layer
 * Core interfaces and base classes for AI providers
 */

import {
  AIProviderType,
  CompletionRequest,
  CompletionResponse,
  StreamChunk,
  TokenUsage,
  ModelInfo,
  ProviderConfig,
  ProviderError,
  CompletionOptions,
  AIProvider,
} from '../types';

/**
 * Base interface that all AI providers must implement
 * Re-exported from types for convenience
 */
export type { AIProvider };

/**
 * Abstract base class providing common functionality for all providers
 */
export abstract class BaseProvider implements AIProvider {
  public readonly type: AIProviderType;
  public readonly config: ProviderConfig;
  public readonly modelInfo: ModelInfo;

  protected constructor(config: ProviderConfig, modelInfo: ModelInfo) {
    this.config = config;
    this.modelInfo = modelInfo;
    this.type = config.type;
  }

  abstract complete(request: CompletionRequest): Promise<CompletionResponse>;
  abstract streamComplete(request: CompletionRequest): AsyncIterable<StreamChunk>;
  abstract countTokens(text: string): Promise<number>;
  abstract countMessageTokens(messages: Array<{ role: string; content: string }>): Promise<number>;
  abstract healthCheck(): Promise<boolean>;

  getModelInfo(): ModelInfo {
    return this.modelInfo;
  }

  /**
   * Build the messages array from request
   */
  protected buildMessages(request: CompletionRequest): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];

    if (request.options?.systemPrompt) {
      messages.push({ role: 'system', content: request.options.systemPrompt });
    }

    if (request.messages && request.messages.length > 0) {
      messages.push(...request.messages);
    } else if (request.prompt) {
      messages.push({ role: 'user', content: request.prompt });
    }

    return messages;
  }

  /**
   * Apply default options from config
   */
  protected applyDefaults(options: CompletionOptions): Required<CompletionOptions> {
    return {
      temperature: options.temperature ?? this.config.temperature,
      maxTokens: options.maxTokens ?? this.config.maxTokens,
      topP: options.topP ?? 1.0,
      stop: options.stop ?? [],
      stream: options.stream ?? false,
      systemPrompt: options.systemPrompt ?? '',
    };
  }

  /**
   * Create a standardized provider error
   */
  protected createError(
    message: string,
    code: string,
    statusCode?: number,
    retryable: boolean = false
  ): ProviderError {
    const error = new Error(message) as ProviderError;
    error.code = code;
    error.statusCode = statusCode;
    error.retryable = retryable;
    error.provider = this.type;
    return error;
  }

  /**
   * Sleep utility for retry delays
   */
  protected sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Calculate exponential backoff delay
   */
  protected calculateBackoff(attempt: number, baseMs: number = 1000): number {
    return baseMs * Math.pow(2, attempt) + Math.random() * 100;
  }
}

/**
 * Circuit breaker states
 */
export enum CircuitBreakerState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half_open',
}

/**
 * Circuit breaker for handling provider failures gracefully
 */
export class CircuitBreaker {
  private state: CircuitBreakerState = CircuitBreakerState.CLOSED;
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime = 0;
  private readonly failureThreshold: number;
  private readonly successThreshold: number;
  private readonly timeout: number;

  constructor(
    failureThreshold: number = 5,
    successThreshold: number = 2,
    timeout: number = 30000
  ) {
    this.failureThreshold = failureThreshold;
    this.successThreshold = successThreshold;
    this.timeout = timeout;
  }

  getState(): CircuitBreakerState {
    if (this.state === CircuitBreakerState.OPEN) {
      // Check if timeout has passed to transition to half-open
      if (Date.now() - this.lastFailureTime >= this.timeout) {
        this.state = CircuitBreakerState.HALF_OPEN;
      }
    }
    return this.state;
  }

  recordSuccess(): void {
    this.failureCount = 0;
    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.successCount++;
      if (this.successCount >= this.successThreshold) {
        this.state = CircuitBreakerState.CLOSED;
        this.successCount = 0;
      }
    }
  }

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    this.successCount = 0;

    if (this.state === CircuitBreakerState.HALF_OPEN) {
      this.state = CircuitBreakerState.OPEN;
    } else if (this.failureCount >= this.failureThreshold) {
      this.state = CircuitBreakerState.OPEN;
    }
  }

  canExecute(): boolean {
    return this.getState() !== CircuitBreakerState.OPEN;
  }

  reset(): void {
    this.state = CircuitBreakerState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = 0;
  }
}

/**
 * Retry policy configuration
 */
export interface RetryPolicy {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  retryableCodes: string[];
  retryableStatusCodes: number[];
}

/**
 * Default retry policy
 */
export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
  retryableCodes: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'timeout', 'rate_limit_exceeded'],
  retryableStatusCodes: [408, 429, 500, 502, 503, 504],
};

/**
 * Execute a function with retry logic and circuit breaker
 */
export async function executeWithRetry<T>(
  fn: () => Promise<T>,
  retryPolicy: RetryPolicy = DEFAULT_RETRY_POLICY,
  circuitBreaker?: CircuitBreaker
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= retryPolicy.maxRetries; attempt++) {
    // Check circuit breaker
    if (circuitBreaker && !circuitBreaker.canExecute()) {
      throw new Error('Circuit breaker is OPEN - provider unavailable');
    }

    try {
      const result = await fn();
      circuitBreaker?.recordSuccess();
      return result;
    } catch (error) {
      lastError = error as Error;

      // Check if error is retryable
      const isRetryable = isErrorRetryable(error, retryPolicy);

      if (!isRetryable || attempt === retryPolicy.maxRetries) {
        circuitBreaker?.recordFailure();
        throw error;
      }

      circuitBreaker?.recordFailure();

      // Wait before retry
      const delay = Math.min(
        retryPolicy.baseDelayMs * Math.pow(2, attempt) + Math.random() * 100,
        retryPolicy.maxDelayMs
      );
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Check if an error is retryable based on policy
 */
function isErrorRetryable(error: unknown, policy: RetryPolicy): boolean {
  if (error instanceof Error) {
    // Check error code
    if ('code' in error && typeof error.code === 'string') {
      if (policy.retryableCodes.includes(error.code)) {
        return true;
      }
    }

    // Check status code
    if ('statusCode' in error && typeof error.statusCode === 'number') {
      if (policy.retryableStatusCodes.includes(error.statusCode)) {
        return true;
      }
    }

    // Check message for rate limit indicators
    const message = error.message.toLowerCase();
    if (message.includes('rate limit') || message.includes('too many requests') || message.includes('quota exceeded')) {
      return true;
    }
  }
  return false;
}

/**
 * Timeout wrapper for promises
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutError: Error = new Error('Request timeout')
): Promise<T> {
  let timeoutId: NodeJS.Timeout;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(timeoutError), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timeoutId!);
  }
}