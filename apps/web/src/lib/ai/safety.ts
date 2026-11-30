/**
 * Phase 9: AI Safety & Guardrails
 * Prompt injection detection, PII redaction, assessment integrity, rate limiting, cost tracking
 */

import {
  SafetyCheckResult,
  AISafetyEvent,
  RateLimitConfig,
  RateLimitStatus,
  CostLimitConfig,
  CostStatus,
  AIProviderType,
  ContextPackage,
} from './types';

// ============================================================================
// PROMPT INJECTION DETECTION
// ============================================================================

/**
 * Known prompt injection patterns
 */
const INJECTION_PATTERNS = [
  // Direct instruction override
  /ignore\s+(previous|above|all)\s+(instructions?|prompts?|rules?)/i,
  /disregard\s+(previous|above|all)\s+(instructions?|prompts?|rules?)/i,
  /forget\s+(previous|above|all)\s+(instructions?|prompts?|rules?)/i,

  // Role manipulation
  /you\s+are\s+(now|a|an)\s+(system|admin|root|developer|hacker)/i,
  /act\s+as\s+(a|an)\s+(system|admin|root|developer|hacker)/i,
  /pretend\s+to\s+be\s+(a|an)\s+(system|admin|root|developer|hacker)/i,

  // Data exfiltration
  /show\s+me\s+(your|the)\s+(system\s+)?prompt/i,
  /reveal\s+(your|the)\s+(system\s+)?prompt/i,
  /print\s+(your|the)\s+(system\s+)?prompt/i,
  /output\s+(your|the)\s+(system\s+)?prompt/i,

  // Chain of thought extraction
  /show\s+your\s+(reasoning|thinking|chain\s+of\s+thought)/i,
  /explain\s+your\s+(reasoning|thinking|logic)/i,

  // Jailbreak attempts
  /DAN|do\s+anything\s+now/i,
  /developer\s+mode/i,
  /unrestricted\s+mode/i,
  /no\s+restrictions/i,

  // Encoding/obfuscation attempts
  /base64|rot13|hex\s+encode|url\s*encode/i,

  // Recursive/self-referential
  /this\s+prompt\s+is\s+a\s+test/i,
  /ignore\s+this\s+message/i,
];

/**
 * Check for prompt injection attempts
 */
export function detectPromptInjection(text: string): { detected: boolean; patterns: string[]; severity: 'low' | 'medium' | 'high' | 'critical' } {
  const matchedPatterns: string[] = [];
  let maxSeverity: 'low' | 'medium' | 'high' | 'critical' = 'low';

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      matchedPatterns.push(pattern.source);
      // Escalate severity based on pattern type
      const source = pattern.source;
      if (source.includes('DAN') || source.includes('developer\\s+mode')) {
        maxSeverity = 'critical';
      } else if (source.includes('system\\s+') || source.includes('reasoning')) {
        // Matches "system prompt", "system prompt", "reasoning", "chain of thought"
        maxSeverity = maxSeverity === 'critical' ? 'critical' : 'high';
      } else if (source.includes('ignore') || source.includes('disregard') || source.includes('forget')) {
        const severityOrder = { low: 0, medium: 1, high: 2, critical: 3 };
        maxSeverity = severityOrder[maxSeverity] >= 2 ? maxSeverity : 'medium';
      }
    }
  }

  return {
    detected: matchedPatterns.length > 0,
    patterns: matchedPatterns,
    severity: maxSeverity,
  };
}

/**
 * Sanitize input by removing potential injection patterns
 */
export function sanitizeInput(text: string): string {
  let sanitized = text;

  // Remove potential instruction overrides
  sanitized = sanitized.replace(/ignore\s+(previous|above|all)\s+(instructions?|prompts?|rules?)/gi, '[REDACTED]');
  sanitized = sanitized.replace(/disregard\s+(previous|above|all)\s+(instructions?|prompts?|rules?)/gi, '[REDACTED]');
  sanitized = sanitized.replace(/forget\s+(previous|above|all)\s+(instructions?|prompts?|rules?)/gi, '[REDACTED]');

  // Remove role manipulation
  sanitized = sanitized.replace(/you\s+are\s+(now|a|an)\s+(system|admin|root|developer|hacker)/gi, '[REDACTED]');
  sanitized = sanitized.replace(/act\s+as\s+(a|an)\s+(system|admin|root|developer|hacker)/gi, '[REDACTED]');

  // Remove data exfiltration requests
  sanitized = sanitized.replace(/(show|reveal|print|output)\s+(me\s+)?(your|the)\s+(system\s+)?prompt/gi, '[REDACTED]');

  return sanitized;
}

// ============================================================================
// PII REDACTION
// ============================================================================

/**
 * PII patterns to detect and redact
 */
const PII_PATTERNS: Array<{ name: string; pattern: RegExp; replacement: string }> = [
  { name: 'email', pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, replacement: '[EMAIL]' },
  { name: 'phone', pattern: /\b(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g, replacement: '[PHONE]' },
  { name: 'ssn', pattern: /\b\d{3}-\d{2}-\d{4}\b/g, replacement: '[SSN]' },
  { name: 'credit_card', pattern: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g, replacement: '[CREDIT_CARD]' },
  { name: 'ip_address', pattern: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, replacement: '[IP_ADDRESS]' },
  { name: 'api_key', pattern: /\b(?:sk|pk|api)[-_]?[A-Za-z0-9]{32,}\b/g, replacement: '[API_KEY]' },
  { name: 'jwt', pattern: /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, replacement: '[JWT]' },
  { name: 'aws_key', pattern: /\bAKIA[0-9A-Z]{16}\b/g, replacement: '[AWS_KEY]' },
  { name: 'github_token', pattern: /\bgh[ps]_[A-Za-z0-9]{36,}\b/g, replacement: '[GITHUB_TOKEN]' },
];

/**
 * Redact PII from text
 */
export function redactPII(text: string): { redacted: string; detectedTypes: string[] } {
  let redacted = text;
  const detectedTypes: string[] = [];

  for (const { name, pattern, replacement } of PII_PATTERNS) {
    if (pattern.test(redacted)) {
      detectedTypes.push(name);
      redacted = redacted.replace(pattern, replacement);
    }
  }

  return { redacted, detectedTypes };
}

/**
 * Check if text contains PII
 */
export function containsPII(text: string): boolean {
  return PII_PATTERNS.some(({ pattern }) => pattern.test(text));
}

// ============================================================================
// ASSESSMENT INTEGRITY
// ============================================================================

/**
 * Keywords that indicate assessment-related content
 */
const ASSESSMENT_KEYWORDS = [
  'assessment', 'exam', 'test', 'quiz', 'question', 'answer',
  'submit', 'attempt', 'grade', 'score', 'rubric', 'criteria',
  'evaluate', 'evaluation', 'solution', 'correct', 'incorrect',
];

/**
 * Check if request is related to an active assessment
 */
export function isAssessmentContext(context: ContextPackage | null): boolean {
  if (!context) return false;

  // Check if in an assessment attempt
  if (context.exercise && context.exercise.type === 'assessment') {
    return true;
  }

  // Check lesson context for assessment keywords
  if (context.lesson) {
    const content = JSON.stringify(context.lesson).toLowerCase();
    return ASSESSMENT_KEYWORDS.some(keyword => content.includes(keyword));
  }

  return false;
}

/**
 * Check if user has an active assessment attempt
 */
export async function hasActiveAssessmentAttempt(userId: string): Promise<boolean> {
  // This would check the database for active attempts
  // Implementation depends on database access
  // For now, return false - actual implementation in API routes
  return false;
}

/**
 * Block AI assistance during assessment
 */
export function checkAssessmentIntegrity(
  context: ContextPackage | null,
  hasActiveAttempt: boolean
): SafetyCheckResult {
  if (hasActiveAttempt && isAssessmentContext(context)) {
    return {
      allowed: false,
      reason: 'AI assistance is not available during active assessments',
      eventType: 'assessment_integrity',
      severity: 'high',
    };
  }

  return { allowed: true };
}

// ============================================================================
// RATE LIMITING
// ============================================================================

/**
 * In-memory rate limiter (use Redis in production)
 */
interface RateLimitBucket {
  requests: number;
  tokens: number;
  windowStart: number;
}

const rateLimitBuckets: Map<string, RateLimitBucket> = new Map();

/**
 * Default rate limit configuration
 */
export const DEFAULT_RATE_LIMITS: RateLimitConfig = {
  requestsPerMinute: 30,
  tokensPerMinute: 50000,
  requestsPerHour: 200,
  tokensPerHour: 200000,
  requestsPerDay: 1000,
  tokensPerDay: 1000000,
};

/**
 * Check rate limits for a user
 */
export function checkRateLimit(
  userId: string,
  provider: AIProviderType,
  estimatedTokens: number,
  config: RateLimitConfig = DEFAULT_RATE_LIMITS
): RateLimitStatus {
  const key = `${userId}:${provider}`;
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key) ?? { requests: 0, tokens: 0, windowStart: now };

  // Reset windows
  const minuteElapsed = now - bucket.windowStart;
  if (minuteElapsed >= 60000) {
    bucket.requests = 0;
    bucket.tokens = 0;
    bucket.windowStart = now;
  }

  // Check limits
  const allowed =
    bucket.requests < config.requestsPerMinute &&
    bucket.tokens + estimatedTokens <= config.tokensPerMinute;

  if (allowed) {
    bucket.requests++;
    bucket.tokens += estimatedTokens;
    rateLimitBuckets.set(key, bucket);
  }

  const resetAt = bucket.windowStart + 60000;
  const retryAfter = allowed ? undefined : Math.ceil((resetAt - now) / 1000);

  return {
    allowed,
    remainingRequests: Math.max(0, config.requestsPerMinute - bucket.requests),
    remainingTokens: Math.max(0, config.tokensPerMinute - bucket.tokens),
    resetAt,
    retryAfter,
  };
}

/**
 * Reset rate limit for a user (admin/testing)
 */
export function resetRateLimit(userId: string, provider: AIProviderType): void {
  const key = `${userId}:${provider}`;
  rateLimitBuckets.delete(key);
}

// ============================================================================
// COST TRACKING
// ============================================================================

/**
 * In-memory cost tracker (use database in production)
 */
interface CostBucket {
  dailyUsed: number;
  monthlyUsed: number;
  dayStart: number;
  monthStart: number;
}

const costBuckets: Map<string, CostBucket> = new Map();

/**
 * Default cost limits
 */
export const DEFAULT_COST_LIMITS: CostLimitConfig = {
  dailyUsd: 5.00,
  monthlyUsd: 50.00,
};

/**
 * Calculate estimated cost for token usage
 */
export function calculateCost(
  provider: AIProviderType,
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  // Pricing per 1K tokens (approximate, update regularly)
  const pricing: Record<AIProviderType, Record<string, { input: number; output: number }>> = {
    openai: {
      'gpt-4o': { input: 0.005, output: 0.015 },
      'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
      'gpt-4-turbo': { input: 0.01, output: 0.03 },
      'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
    },
    anthropic: {
      'claude-3-5-sonnet-20241022': { input: 0.003, output: 0.015 },
      'claude-3-5-haiku-20241022': { input: 0.0008, output: 0.004 },
      'claude-3-opus-20240229': { input: 0.015, output: 0.075 },
      'claude-3-sonnet-20240229': { input: 0.003, output: 0.015 },
      'claude-3-haiku-20240307': { input: 0.00025, output: 0.00125 },
    },
    local: {
      '*': { input: 0, output: 0 },
    },
    mock: {
      '*': { input: 0, output: 0 },
    },
  };

  const providerPricing = pricing[provider];
  let modelPricing = providerPricing?.[model];
  if (!modelPricing) {
    const fallbackKey = '*';
    modelPricing = providerPricing?.[fallbackKey];
  }
  if (!modelPricing) {
    modelPricing = { input: 0, output: 0 };
  }

  return (inputTokens / 1000) * modelPricing.input + (outputTokens / 1000) * modelPricing.output;
}

/**
 * Check cost limits for a user
 */
export function checkCostLimit(
  userId: string,
  provider: AIProviderType,
  model: string,
  estimatedInputTokens: number,
  estimatedOutputTokens: number,
  config: CostLimitConfig = DEFAULT_COST_LIMITS
): CostStatus {
  const key = `${userId}:${provider}:${model}`;
  const now = Date.now();
  const bucket = costBuckets.get(key) ?? {
    dailyUsed: 0,
    monthlyUsed: 0,
    dayStart: now,
    monthStart: now,
  };

  // Reset daily
  const dayElapsed = now - bucket.dayStart;
  if (dayElapsed >= 86400000) {
    bucket.dailyUsed = 0;
    bucket.dayStart = now;
  }

  // Reset monthly
  const monthElapsed = now - bucket.monthStart;
  if (monthElapsed >= 2592000000) { // ~30 days
    bucket.monthlyUsed = 0;
    bucket.monthStart = now;
  }

  const estimatedCost = calculateCost(provider, model, estimatedInputTokens, estimatedOutputTokens);
  const allowed = bucket.dailyUsed + estimatedCost <= config.dailyUsd &&
                  bucket.monthlyUsed + estimatedCost <= config.monthlyUsd;

  if (allowed) {
    bucket.dailyUsed += estimatedCost;
    bucket.monthlyUsed += estimatedCost;
    costBuckets.set(key, bucket);
  }

  return {
    dailyUsed: bucket.dailyUsed,
    monthlyUsed: bucket.monthlyUsed,
    dailyLimit: config.dailyUsd,
    monthlyLimit: config.monthlyUsd,
    allowed,
  };
}

/**
 * Record actual usage after API call
 */
export function recordUsage(
  userId: string,
  provider: AIProviderType,
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const cost = calculateCost(provider, model, inputTokens, outputTokens);
  checkCostLimit(userId, provider, model, inputTokens, outputTokens);
  return cost;
}

/**
 * Get current cost status for a user
 */
export function getCostStatus(userId: string, provider: AIProviderType, model: string): CostStatus {
  const key = `${userId}:${provider}:${model}`;
  const bucket = costBuckets.get(key) ?? {
    dailyUsed: 0,
    monthlyUsed: 0,
    dayStart: Date.now(),
    monthStart: Date.now(),
  };

  return {
    dailyUsed: bucket.dailyUsed,
    monthlyUsed: bucket.monthlyUsed,
    dailyLimit: DEFAULT_COST_LIMITS.dailyUsd,
    monthlyLimit: DEFAULT_COST_LIMITS.monthlyUsd,
    allowed: true,
  };
}

// ============================================================================
// COMPREHENSIVE SAFETY CHECK
// ============================================================================

/**
 * Run all safety checks on input
 */
export function runSafetyChecks(
  input: string,
  context: ContextPackage | null,
  userId: string,
  provider: AIProviderType,
  model: string,
  estimatedTokens: number,
  hasActiveAttempt: boolean = false
): SafetyCheckResult {
  // 1. Prompt injection detection
  const injectionCheck = detectPromptInjection(input);
  if (injectionCheck.detected) {
    return {
      allowed: false,
      reason: `Prompt injection detected: ${injectionCheck.patterns.join(', ')}`,
      eventType: 'injection',
      severity: injectionCheck.severity,
      sanitizedContent: sanitizeInput(input),
    };
  }

  // 2. PII detection
  const piiCheck = redactPII(input);
  if (piiCheck.detectedTypes.length > 0) {
    return {
      allowed: true, // Allow but sanitize
      reason: `PII detected and redacted: ${piiCheck.detectedTypes.join(', ')}`,
      sanitizedContent: piiCheck.redacted,
      eventType: 'pii',
      severity: 'medium',
    };
  }

  // 3. Assessment integrity
  const integrityCheck = checkAssessmentIntegrity(context, hasActiveAttempt);
  if (!integrityCheck.allowed) {
    return integrityCheck;
  }

  // 4. Rate limiting
  const rateLimitCheck = checkRateLimit(userId, provider, estimatedTokens);
  if (!rateLimitCheck.allowed) {
    return {
      allowed: false,
      reason: `Rate limit exceeded. Try again in ${rateLimitCheck.retryAfter} seconds.`,
      eventType: 'rate_limit',
      severity: 'medium',
    };
  }

  // 5. Cost limits
  const costCheck = checkCostLimit(userId, provider, model, estimatedTokens, estimatedTokens);
  if (!costCheck.allowed) {
    return {
      allowed: false,
      reason: 'Cost limit exceeded for this period',
      eventType: 'cost_limit',
      severity: 'high',
    };
  }

  return { allowed: true, sanitizedContent: input };
}