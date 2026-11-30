/**
 * Phase 9: AI Provider Factory
 * Centralized provider creation and configuration management
 */

import {
  AIProviderType,
  ProviderConfig,
  ModelInfo,
} from '../types';

import { AnthropicProvider, createAnthropicProvider } from './anthropic-provider';
import { LocalProvider, createLocalProvider } from './local-provider';
import { MockProvider, createMockProvider } from './mock-provider';
import { OpenAIProvider, createOpenAIProvider } from './openai-provider';
import { AIProvider, BaseProvider, CircuitBreaker } from './provider';

/**
 * Provider factory configuration from environment
 */
export interface ProviderFactoryConfig {
  defaultProvider: AIProviderType;
  fallbackProvider: AIProviderType;
  providers: {
    mock?: Partial<ProviderConfig>;
    openai?: Partial<ProviderConfig>;
    anthropic?: Partial<ProviderConfig>;
    local?: Partial<ProviderConfig>;
  };
  enableCircuitBreaker: boolean;
  circuitBreakerConfig?: {
    failureThreshold: number;
    successThreshold: number;
    timeout: number;
  };
}

/**
 * Default factory configuration from environment variables
 */
function getDefaultFactoryConfig(): ProviderFactoryConfig {
  const providerType = (process.env.AI_PROVIDER as AIProviderType) ?? 'mock';

  return {
    defaultProvider: providerType,
    fallbackProvider: 'mock',
    providers: {
      mock: {
        type: 'mock',
        model: process.env.MOCK_MODEL ?? 'mock-model-v1',
        maxTokens: parseInt(process.env.MOCK_MAX_TOKENS ?? '4096', 10),
        temperature: parseFloat(process.env.MOCK_TEMPERATURE ?? '0.7'),
        timeoutMs: parseInt(process.env.MOCK_TIMEOUT_MS ?? '5000', 10),
        maxRetries: parseInt(process.env.MOCK_MAX_RETRIES ?? '0', 10),
      },
      openai: {
        type: 'openai',
        apiKey: process.env.OPENAI_API_KEY,
        baseUrl: process.env.OPENAI_BASE_URL,
        model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
        maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS ?? '4096', 10),
        temperature: parseFloat(process.env.OPENAI_TEMPERATURE ?? '0.7'),
        timeoutMs: parseInt(process.env.OPENAI_TIMEOUT_MS ?? '30000', 10),
        maxRetries: parseInt(process.env.OPENAI_MAX_RETRIES ?? '3', 10),
      },
      anthropic: {
        type: 'anthropic',
        apiKey: process.env.ANTHROPIC_API_KEY,
        baseUrl: process.env.ANTHROPIC_BASE_URL,
        model: process.env.ANTHROPIC_MODEL ?? 'claude-3-5-haiku-20241022',
        maxTokens: parseInt(process.env.ANTHROPIC_MAX_TOKENS ?? '4096', 10),
        temperature: parseFloat(process.env.ANTHROPIC_TEMPERATURE ?? '0.7'),
        timeoutMs: parseInt(process.env.ANTHROPIC_TIMEOUT_MS ?? '30000', 10),
        maxRetries: parseInt(process.env.ANTHROPIC_MAX_RETRIES ?? '3', 10),
      },
      local: {
        type: 'local',
        baseUrl: process.env.LOCAL_LLM_BASE_URL ?? 'http://localhost:11434',
        model: process.env.LOCAL_LLM_MODEL ?? 'llama3.2',
        maxTokens: parseInt(process.env.LOCAL_LLM_MAX_TOKENS ?? '4096', 10),
        temperature: parseFloat(process.env.LOCAL_LLM_TEMPERATURE ?? '0.7'),
        timeoutMs: parseInt(process.env.LOCAL_LLM_TIMEOUT_MS ?? '60000', 10),
        maxRetries: parseInt(process.env.LOCAL_LLM_MAX_RETRIES ?? '2', 10),
      },
    },
    enableCircuitBreaker: process.env.AI_CIRCUIT_BREAKER !== 'false',
    circuitBreakerConfig: {
      failureThreshold: parseInt(process.env.AI_CB_FAILURE_THRESHOLD ?? '5', 10),
      successThreshold: parseInt(process.env.AI_CB_SUCCESS_THRESHOLD ?? '2', 10),
      timeout: parseInt(process.env.AI_CB_TIMEOUT ?? '30000', 10),
    },
  };
}

/**
 * Singleton provider instances for reuse
 */
class ProviderRegistry {
  private providers: Map<AIProviderType, AIProvider> = new Map();
  private config: ProviderFactoryConfig;
  private initialized = false;

  constructor(config?: Partial<ProviderFactoryConfig>) {
    this.config = { ...getDefaultFactoryConfig(), ...config };
  }

  /**
   * Get or create a provider instance
   */
  getProvider(type?: AIProviderType): AIProvider {
    const providerType = type ?? this.config.defaultProvider;

    // Return cached instance if available
    if (this.providers.has(providerType)) {
      return this.providers.get(providerType)!;
    }

    // Create new provider
    const provider = this.createProvider(providerType);
    this.providers.set(providerType, provider);
    return provider;
  }

  /**
   * Get the default provider
   */
  getDefaultProvider(): AIProvider {
    return this.getProvider(this.config.defaultProvider);
  }

  /**
   * Get a provider with fallback
   */
  async getProviderWithFallback(type?: AIProviderType): Promise<AIProvider> {
    const primaryType = type ?? this.config.defaultProvider;
    const primaryProvider = this.getProvider(primaryType);

    // Health check primary
    const isHealthy = await primaryProvider.healthCheck();
    if (isHealthy) {
      return primaryProvider;
    }

    // Fallback to mock
    console.warn(`[ProviderFactory] Primary provider ${primaryType} unhealthy, falling back to ${this.config.fallbackProvider}`);
    return this.getProvider(this.config.fallbackProvider);
  }

  /**
   * Create a provider instance
   */
  private createProvider(type: AIProviderType): AIProvider {
    const providerConfig = this.config.providers[type as keyof typeof this.config.providers];

    switch (type) {
      case 'mock':
        return createMockProvider(providerConfig);

      case 'openai':
        if (!providerConfig?.apiKey) {
          console.warn('[ProviderFactory] OpenAI API key not configured, falling back to mock');
          return this.createProvider('mock');
        }
        return createOpenAIProvider(providerConfig);

      case 'anthropic':
        if (!providerConfig?.apiKey) {
          console.warn('[ProviderFactory] Anthropic API key not configured, falling back to mock');
          return this.createProvider('mock');
        }
        return createAnthropicProvider(providerConfig);

      case 'local':
        if (process.env.NODE_ENV === 'production') {
          console.warn('[ProviderFactory] Local provider not recommended for production, falling back to mock');
          return this.createProvider('mock');
        }
        return createLocalProvider(providerConfig);

      default:
        console.warn(`[ProviderFactory] Unknown provider type: ${type}, falling back to mock`);
        return this.createProvider('mock');
    }
  }

  /**
   * Pre-initialize all configured providers
   */
  async initializeAll(): Promise<void> {
    if (this.initialized) return;

    const providerTypes: AIProviderType[] = ['mock', 'openai', 'anthropic', 'local'];

    for (const type of providerTypes) {
      const providerConfig = this.config.providers[type as keyof typeof this.config.providers];
      // Only initialize if explicitly configured or is mock
      if (providerConfig || type === 'mock') {
        try {
          const provider = this.getProvider(type);
          const healthy = await provider.healthCheck();
          console.log(`[ProviderFactory] Provider ${type}: ${healthy ? 'healthy' : 'unhealthy'}`);
        } catch (error) {
          console.warn(`[ProviderFactory] Failed to initialize ${type}:`, error);
        }
      }
    }

    this.initialized = true;
  }

  /**
   * Get all available provider types
   */
  getAvailableProviders(): AIProviderType[] {
    return Array.from(this.providers.keys());
  }

  /**
   * Check if a provider type is available
   */
  isProviderAvailable(type: AIProviderType): boolean {
    return this.providers.has(type);
  }

  /**
   * Reset all providers (useful for testing)
   */
  reset(): void {
    this.providers.clear();
    this.initialized = false;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ProviderFactoryConfig>): void {
    this.config = { ...this.config, ...config };
    this.reset();
  }
}

// Singleton instance
let registryInstance: ProviderRegistry | null = null;

/**
 * Get the global provider registry
 */
export function getProviderRegistry(config?: Partial<ProviderFactoryConfig>): ProviderRegistry {
  if (!registryInstance) {
    registryInstance = new ProviderRegistry(config);
  }
  return registryInstance;
}

/**
 * Reset the global registry (for testing)
 */
export function resetProviderRegistry(): void {
  if (registryInstance) {
    registryInstance.reset();
    registryInstance = null;
  }
}

/**
 * Convenience function to get the default provider
 */
export async function getDefaultProvider(): Promise<AIProvider> {
  const registry = getProviderRegistry();
  return registry.getProviderWithFallback();
}

/**
 * Convenience function to get a specific provider
 */
export function getProvider(type: AIProviderType): AIProvider {
  const registry = getProviderRegistry();
  return registry.getProvider(type);
}

/**
 * Initialize all providers on startup
 */
export async function initializeProviders(config?: Partial<ProviderFactoryConfig>): Promise<void> {
  const registry = getProviderRegistry(config);
  await registry.initializeAll();
}

/**
 * Get model info for a provider type
 */
export function getModelInfo(type: AIProviderType): ModelInfo | null {
  const provider = getProvider(type);
  return provider.getModelInfo();
}

/**
 * List all available models across providers
 */
export function listAvailableModels(): Record<AIProviderType, ModelInfo> {
  const registry = getProviderRegistry();
  const models: Partial<Record<AIProviderType, ModelInfo>> = {};

  for (const type of registry.getAvailableProviders()) {
    models[type] = getModelInfo(type)!;
  }

  return models as Record<AIProviderType, ModelInfo>;
}

/**
 * Validate provider configuration
 */
export function validateProviderConfig(type: AIProviderType, config: Partial<ProviderConfig>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  switch (type) {
    case 'openai':
      if (!config.apiKey && !process.env.OPENAI_API_KEY) {
        errors.push('OpenAI API key is required (OPENAI_API_KEY env var or config.apiKey)');
      }
      break;

    case 'anthropic':
      if (!config.apiKey && !process.env.ANTHROPIC_API_KEY) {
        errors.push('Anthropic API key is required (ANTHROPIC_API_KEY env var or config.apiKey)');
      }
      break;

    case 'local':
      if (process.env.NODE_ENV === 'production') {
        errors.push('Local provider not recommended for production');
      }
      break;

    case 'mock':
      // Mock always valid
      break;

    default:
      errors.push(`Unknown provider type: ${type}`);
  }

  return { valid: errors.length === 0, errors };
}

export { ProviderRegistry };