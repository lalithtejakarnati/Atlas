/**
 * Phase 9: MockProvider Tests
 * Tests for the deterministic mock AI provider
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

import { CompletionRequest } from '../../types';
import { MockProvider, createMockProvider } from '../mock-provider';

describe('MockProvider', () => {
  let provider: MockProvider;

  beforeEach(() => {
    provider = new MockProvider();
    provider.clearCallLog();
  });

  describe('complete', () => {
    it('should return a deterministic response for hint requests', async () => {
      const request: CompletionRequest = {
        prompt: 'Can you give me a hint for this problem?',
        options: { temperature: 0.5, maxTokens: 500 },
      };

      const response = await provider.complete(request);

      expect(response.content).toContain('hint');
      expect(response.usage).toBeDefined();
      expect(response.usage.inputTokens).toBeGreaterThan(0);
      expect(response.usage.outputTokens).toBeGreaterThan(0);
      expect(response.model).toBe('mock-model-v1');
      expect(response.finishReason).toBe('stop');
      expect(response.provider).toBe('mock');
    });

    it('should return a deterministic response for explanation requests', async () => {
      const request: CompletionRequest = {
        prompt: 'Explain how recursion works',
        options: { temperature: 0.4, maxTokens: 1000 },
      };

      const response = await provider.complete(request);

      expect(response.content).toContain('concept');
      expect(response.provider).toBe('mock');
    });

    it('should return a deterministic response for debug requests', async () => {
      const request: CompletionRequest = {
        prompt: 'Debug this code error',
        options: { temperature: 0.3, maxTokens: 1000 },
      };

      const response = await provider.complete(request);

      expect(response.content).toContain('issue');
      expect(response.provider).toBe('mock');
    });

    it('should handle system prompts', async () => {
      const request: CompletionRequest = {
        prompt: 'Hello',
        options: {
          systemPrompt: 'You are a helpful tutor',
          temperature: 0.7,
        },
      };

      const response = await provider.complete(request);

      expect(response.content).toBeDefined();
      expect(response.usage.inputTokens).toBeGreaterThan(0);
    });

    it('should handle message arrays', async () => {
      const request: CompletionRequest = {
        messages: [
          { role: 'system', content: 'You are a tutor' },
          { role: 'user', content: 'Help me' },
          { role: 'assistant', content: 'Sure!' },
          { role: 'user', content: 'Thanks' },
        ],
        options: { temperature: 0.7 },
      };

      const response = await provider.complete(request);

      expect(response.content).toBeDefined();
    });
  });

  describe('streamComplete', () => {
    it('should stream response in chunks', async () => {
      const request: CompletionRequest = {
        prompt: 'Give me a hint',
        options: { stream: true, temperature: 0.5 },
      };

      const chunks: string[] = [];
      for await (const chunk of provider.streamComplete(request)) {
        chunks.push(chunk.content);
      }

      expect(chunks.length).toBeGreaterThan(1);
      // Last chunk should be complete
      expect(chunks[chunks.length - 1]).toContain('hint');
    });

    it('should include usage in final chunk', async () => {
      const request: CompletionRequest = {
        prompt: 'Explain this',
        options: { stream: true },
      };

      let finalUsage: { inputTokens: number; outputTokens: number; totalTokens: number } | undefined;

      for await (const chunk of provider.streamComplete(request)) {
        if (chunk.isComplete && chunk.usage) {
          finalUsage = chunk.usage;
        }
      }

      expect(finalUsage).toBeDefined();
      expect(finalUsage!.totalTokens).toBeGreaterThan(0);
    });
  });

  describe('countTokens', () => {
    it('should estimate token count', async () => {
      const count = await provider.countTokens('Hello world');
      expect(count).toBe(3); // ~4 chars per token
    });

    it('should handle empty string', async () => {
      const count = await provider.countTokens('');
      expect(count).toBe(0);
    });
  });

  describe('countMessageTokens', () => {
    it('should count tokens in messages', async () => {
      const count = await provider.countMessageTokens([
        { role: 'user', content: 'Hello' },
        { role: 'assistant', content: 'Hi there' },
      ]);
      expect(count).toBeGreaterThan(0);
    });
  });

  describe('healthCheck', () => {
    it('should return true when healthy', async () => {
      const healthy = await provider.healthCheck();
      expect(healthy).toBe(true);
    });

    it('should return false when set to fail', async () => {
      provider.setFailure(new Error('Simulated failure'));
      const healthy = await provider.healthCheck();
      expect(healthy).toBe(false);
    });
  });

  describe('custom responses', () => {
    it('should use custom response for matching pattern', async () => {
      provider.setCustomResponse('special', 'Custom response for special case');

      const request: CompletionRequest = {
        prompt: 'This is a special request',
      };

      const response = await provider.complete(request);
      expect(response.content).toBe('Custom response for special case');
    });
  });

  describe('failure simulation', () => {
    it('should throw when failure is set', async () => {
      const error = new Error('Test error');
      provider.setFailure(error);

      const request: CompletionRequest = { prompt: 'test' };

      await expect(provider.complete(request)).rejects.toThrow('Test error');
    });

    it('should clear failure', async () => {
      provider.setFailure(new Error('Test error'));
      provider.clearFailure();

      const request: CompletionRequest = { prompt: 'test' };
      const response = await provider.complete(request);

      expect(response.content).toBeDefined();
    });
  });

  describe('call log', () => {
    it('should log calls', async () => {
      const request: CompletionRequest = { prompt: 'test' };
      await provider.complete(request);

      const log = provider.getCallLog();
      expect(log).toHaveLength(1);
      expect(log[0].request).toEqual(request);
      expect(log[0].response.content).toBeDefined();
    });

    it('should clear log', async () => {
      await provider.complete({ prompt: 'test' });
      provider.clearCallLog();

      const log = provider.getCallLog();
      expect(log).toHaveLength(0);
    });
  });

  describe('response delay', () => {
    it('should respect custom delay', async () => {
      // Use a longer delay to avoid flakiness in CI environments
      // where timer resolution and scheduling can cause sub-millisecond variance
      provider.setResponseDelay(50);

      const start = Date.now();
      await provider.complete({ prompt: 'test' });
      const elapsed = Date.now() - start;

      // Allow small variance (e.g., 45ms instead of 50ms) for CI timer scheduling
      expect(elapsed).toBeGreaterThanOrEqual(45);
    });

    it('should not delay when delay is 0', async () => {
      provider.setResponseDelay(0);

      const start = Date.now();
      await provider.complete({ prompt: 'test' });
      const elapsed = Date.now() - start;

      // Should complete quickly without artificial delay
      expect(elapsed).toBeLessThan(50);
    });
  });
});

describe('createMockProvider', () => {
  it('should create provider with custom delay', () => {
    const provider = createMockProvider({ delay: 50 });
    expect(provider).toBeInstanceOf(MockProvider);
  });

  it('should create provider with failure', () => {
    const error = new Error('Fail');
    const provider = createMockProvider({ failWith: error });
    expect(provider).toBeInstanceOf(MockProvider);
  });

  it('should create provider with custom responses', () => {
    const provider = createMockProvider({
      customResponses: { test: 'custom' },
    });
    expect(provider).toBeInstanceOf(MockProvider);
  });
});