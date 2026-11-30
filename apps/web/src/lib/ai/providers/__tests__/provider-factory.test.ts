/**
 * Phase 9: Provider Factory Tests
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

import { MockProvider } from '../mock-provider';
import {
  getProviderRegistry,
  resetProviderRegistry,
  getDefaultProvider,
  getProvider,
  initializeProviders,
  validateProviderConfig,
} from '../provider-factory';

describe('Provider Registry', () => {
  beforeEach(() => {
    resetProviderRegistry();
    vi.resetModules();
  });

  describe('getProviderRegistry', () => {
    it('should return singleton instance', () => {
      const registry1 = getProviderRegistry();
      const registry2 = getProviderRegistry();
      expect(registry1).toBe(registry2);
    });

    it('should create mock provider by default', () => {
      const registry = getProviderRegistry();
      const provider = registry.getProvider('mock');
      expect(provider).toBeInstanceOf(MockProvider);
    });
  });

  describe('getProvider', () => {
    it('should return mock provider', () => {
      const provider = getProvider('mock');
      expect(provider).toBeInstanceOf(MockProvider);
    });

    it('should cache provider instances', () => {
      const provider1 = getProvider('mock');
      const provider2 = getProvider('mock');
      expect(provider1).toBe(provider2);
    });

    it('should fallback to mock for unconfigured providers', () => {
      // OpenAI not configured in test env
      const provider = getProvider('openai');
      expect(provider).toBeInstanceOf(MockProvider);
    });

    it('should fallback to mock for anthropic', () => {
      const provider = getProvider('anthropic');
      expect(provider).toBeInstanceOf(MockProvider);
    });

    it('should fallback to mock for local in production', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const provider = getProvider('local');
      expect(provider).toBeInstanceOf(MockProvider);

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('getDefaultProvider', () => {
    it('should return a provider instance', async () => {
      const provider = await getDefaultProvider();
      expect(provider).toBeDefined();
      expect(typeof provider.complete).toBe('function');
    });
  });

  describe('initializeProviders', () => {
    it('should initialize without errors', async () => {
      await expect(initializeProviders()).resolves.not.toThrow();
    });
  });

  describe('validateProviderConfig', () => {
    it('should validate mock provider', () => {
      const result = validateProviderConfig('mock', {});
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject openai without API key', () => {
      const result = validateProviderConfig('openai', {});
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('OpenAI API key is required');
    });

    it('should reject anthropic without API key', () => {
      const result = validateProviderConfig('anthropic', {});
      expect(result.valid).toBe(false);
      expect(result.errors[0]).toContain('Anthropic API key is required');
    });

    it('should warn for local in production', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const result = validateProviderConfig('local', {});
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Local provider not recommended for production');

      process.env.NODE_ENV = originalEnv;
    });

    it('should reject unknown provider', () => {
      const result = validateProviderConfig('unknown' as any, {});
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Unknown provider type: unknown');
    });
  });

  describe('resetProviderRegistry', () => {
    it('should clear all providers', () => {
      getProvider('mock'); // Initialize
      resetProviderRegistry();

      const registry = getProviderRegistry();
      expect(registry.getAvailableProviders()).toHaveLength(0);
    });
  });
});