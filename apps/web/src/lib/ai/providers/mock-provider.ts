/**
 * Phase 9: Mock AI Provider
 * Deterministic provider for testing - no external credentials required
 */
// eslint-disable-next-line import/order
import {
  AIProviderType,
  ProviderConfig,
  ModelInfo,
  CompletionRequest,
  CompletionResponse,
  StreamChunk,
  TokenUsage,
} from '../types';
// eslint-disable-next-line import/order
import { BaseProvider, CircuitBreaker, RetryPolicy, executeWithRetry, withTimeout } from './provider';

/**
 * Mock response templates for different request types
 */
interface MockResponseTemplate {
  pattern: RegExp;
  response: string;
  tokens?: { input: number; output: number };
}

const MOCK_TEMPLATES: MockResponseTemplate[] = [
  // Hint requests
  {
    pattern: /hint|guide|suggest/i,
    response: 'Here\'s a hint: Break the problem into smaller steps. First, identify the input and expected output. Then, think about what data structures or algorithms might help.',
    tokens: { input: 50, output: 45 },
  },
  // Explanation requests
  {
    pattern: /explain|what is|how does|why/i,
    response: 'This concept works by... [Mock explanation tailored to the context]. The key idea is to understand the fundamental principle and apply it step by step.',
    tokens: { input: 60, output: 55 },
  },
  // Debug requests
  {
    pattern: /debug|error|fix|bug/i,
    response: 'I can see the issue. The problem is likely in your logic at line X. Try adding a console.log to inspect the variable values. The fix would be to...',
    tokens: { input: 55, output: 50 },
  },
  // Recommendation requests
  {
    pattern: /recommend|next|suggest|what should/i,
    response: 'Based on your progress, I recommend focusing on [topic]. This will help you build a stronger foundation before moving to advanced concepts.',
    tokens: { input: 55, output: 50 },
  },
  // General conversation
  {
    pattern: /.*/,
    response: 'I understand your question. Here\'s a helpful response based on the context provided. Let me know if you need more details!',
    tokens: { input: 40, output: 45 },
  },
];

/**
 * MockProvider - Deterministic AI provider for testing
 * No external API calls, fully controllable responses
 */
export class MockProvider extends BaseProvider {
  public readonly type: AIProviderType = 'mock';
  private responseDelay: number = 10; // ms
  private shouldFail: boolean = false;
  private failureError?: Error;
  private customResponses: Map<string, string> = new Map();
  private callLog: Array<{ request: CompletionRequest; response: CompletionResponse; timestamp: number }> = [];

  constructor(config?: Partial<ProviderConfig>) {
    const defaultConfig: ProviderConfig = {
      type: 'mock',
      model: 'mock-model-v1',
      maxTokens: 4096,
      temperature: 0.7,
      timeoutMs: 5000,
      maxRetries: 0,
      ...config,
    };

    const modelInfo: ModelInfo = {
      id: defaultConfig.model,
      name: 'Mock Model',
      provider: 'mock',
      maxTokens: defaultConfig.maxTokens,
      supportsStreaming: true,
      supportsTools: false,
      pricing: { inputPer1k: 0, outputPer1k: 0 },
    };

    super(defaultConfig, modelInfo);
  }

  /**
   * Set a custom response for a specific prompt pattern
   */
  setCustomResponse(pattern: string, response: string): void {
    this.customResponses.set(pattern, response);
  }

  /**
   * Configure mock to fail with specific error
   */
  setFailure(error: Error): void {
    this.shouldFail = true;
    this.failureError = error;
  }

  /**
   * Clear failure mode
   */
  clearFailure(): void {
    this.shouldFail = false;
    this.failureError = undefined;
  }

  /**
   * Set response delay (for testing timeout handling)
   */
  setResponseDelay(ms: number): void {
    this.responseDelay = ms;
  }

  /**
   * Get call log for verification
   */
  getCallLog(): typeof this.callLog {
    return [...this.callLog];
  }

  /**
   * Clear call log
   */
  clearCallLog(): void {
    this.callLog = [];
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    return executeWithRetry(async () => {
      if (this.shouldFail && this.failureError) {
        throw this.failureError;
      }

      await withTimeout(this.simulateDelay(), this.config.timeoutMs);

      const messages = this.buildMessages(request);
      const response = this.generateMockResponse(messages);
      const usage = this.calculateUsage(messages, response);

      const result: CompletionResponse = {
        content: response,
        usage,
        model: this.config.model,
        finishReason: 'stop',
        provider: this.type,
      };

      this.callLog.push({ request, response: result, timestamp: Date.now() });
      return result;
    }, { ...DEFAULT_RETRY_POLICY, maxRetries: this.config.maxRetries });
  }

  async *streamComplete(request: CompletionRequest): AsyncIterable<StreamChunk> {
    if (this.shouldFail && this.failureError) {
      throw this.failureError;
    }

    const messages = this.buildMessages(request);
    const fullResponse = this.generateMockResponse(messages);
    const usage = this.calculateUsage(messages, fullResponse);

    // Simulate streaming by yielding chunks
    const words = fullResponse.split(' ');
    let accumulated = '';

    for (let i = 0; i < words.length; i++) {
      await this.simulateDelay(5); // Small delay between chunks
      accumulated += (i > 0 ? ' ' : '') + words[i];
      yield {
        content: accumulated,
        isComplete: i === words.length - 1,
        usage: i === words.length - 1 ? usage : undefined,
      };
    }

    this.callLog.push({
      request,
      response: { content: fullResponse, usage, model: this.config.model, finishReason: 'stop', provider: this.type },
      timestamp: Date.now(),
    });
  }

  async countTokens(text: string): Promise<number> {
    // Simple approximation: ~4 characters per token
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
    return !this.shouldFail;
  }

  /**
   * Simulate network delay
   */
  private async simulateDelay(ms?: number): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, ms ?? this.responseDelay));
  }

  /**
   * Generate a mock response based on the messages
   */
  private generateMockResponse(messages: Array<{ role: string; content: string }>): string {
    // Check custom responses first
    const lastUserMessage = messages.filter(m => m.role === 'user').pop()?.content ?? '';
    const fullPrompt = messages.map(m => m.content).join(' ');

    for (const [pattern, response] of this.customResponses) {
      if (fullPrompt.includes(pattern) || lastUserMessage.includes(pattern)) {
        return response;
      }
    }

    // Match against templates
    for (const template of MOCK_TEMPLATES) {
      if (template.pattern.test(fullPrompt) || template.pattern.test(lastUserMessage)) {
        return template.response;
      }
    }

    // Default fallback
    return MOCK_TEMPLATES[MOCK_TEMPLATES.length - 1].response;
  }

  /**
   * Calculate token usage
   */
  private calculateUsage(
    messages: Array<{ role: string; content: string }>,
    response: string
  ): TokenUsage {
    const inputTokens = messages.reduce((sum, m) => sum + Math.ceil(m.content.length / 4), 0) + messages.length * 4;
    const outputTokens = Math.ceil(response.length / 4);

    return {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
    };
  }
}

// Import DEFAULT_RETRY_POLICY from provider
import { DEFAULT_RETRY_POLICY } from './provider';

/**
 * Factory function to create a configured MockProvider
 */
export function createMockProvider(config?: Partial<ProviderConfig> & {
  delay?: number;
  failWith?: Error;
  customResponses?: Record<string, string>;
}): MockProvider {
  const provider = new MockProvider(config);

  if (config?.delay) {
    provider.setResponseDelay(config.delay);
  }

  if (config?.failWith) {
    provider.setFailure(config.failWith);
  }

  if (config?.customResponses) {
    for (const [pattern, response] of Object.entries(config.customResponses)) {
      provider.setCustomResponse(pattern, response);
    }
  }

  return provider;
}