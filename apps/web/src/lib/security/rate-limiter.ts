/**
 * Phase 17: Rate Limiting Middleware
 * Token bucket rate limiter with Redis-like in-memory store
 * For production, replace with Redis-based implementation
 */

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  keyPrefix?: string; // Prefix for rate limit keys
  skipSuccessfulRequests?: boolean; // Only count failed requests
  skipFailedRequests?: boolean; // Only count successful requests
}

interface RateLimitInfo {
  count: number;
  resetTime: number;
  blocked: boolean;
}

// In-memory store (replace with Redis in production)
const rateLimitStore = new Map<string, RateLimitInfo>();

// Cleanup interval
const CLEANUP_INTERVAL = 60000; // 1 minute
let cleanupTimer: NodeJS.Timeout | null = null;

function startCleanupTimer() {
  if (cleanupTimer) return;

  cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, info] of rateLimitStore.entries()) {
      if (info.resetTime < now) {
        rateLimitStore.delete(key);
      }
    }
  }, CLEANUP_INTERVAL);

  // Prevent timer from keeping process alive
  cleanupTimer.unref();
}

function stopCleanupTimer() {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}

export class RateLimiter {
  private config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig) {
    this.config = {
      windowMs: config.windowMs,
      maxRequests: config.maxRequests,
      keyPrefix: config.keyPrefix || 'ratelimit',
      skipSuccessfulRequests: config.skipSuccessfulRequests || false,
      skipFailedRequests: config.skipFailedRequests || false,
    };

    startCleanupTimer();
  }

  private getKey(identifier: string): string {
    return `${this.config.keyPrefix}:${identifier}`;
  }

  private getWindowStart(): number {
    return Date.now() - this.config.windowMs;
  }

  async checkLimit(identifier: string): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: number;
    total: number;
  }> {
    const key = this.getKey(identifier);
    const now = Date.now();
    const windowStart = this.getWindowStart();

    let info = rateLimitStore.get(key);

    // Reset if window has passed
    if (!info || info.resetTime < now) {
      info = {
        count: 0,
        resetTime: now + this.config.windowMs,
        blocked: false,
      };
      rateLimitStore.set(key, info);
    }

    // Check if blocked
    if (info.blocked && info.resetTime > now) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: info.resetTime,
        total: this.config.maxRequests,
      };
    }

    // Increment counter
    info.count++;

    const remaining = Math.max(0, this.config.maxRequests - info.count);
    const allowed = info.count <= this.config.maxRequests;

    // Block if exceeded
    if (!allowed) {
      info.blocked = true;
    }

    return {
      allowed,
      remaining,
      resetTime: info.resetTime,
      total: this.config.maxRequests,
    };
  }

  async recordRequest(identifier: string, success: boolean): Promise<void> {
    if (this.config.skipSuccessfulRequests && success) return;
    if (this.config.skipFailedRequests && !success) return;

    await this.checkLimit(identifier);
  }

  async reset(identifier: string): Promise<void> {
    const key = this.getKey(identifier);
    rateLimitStore.delete(key);
  }

  getStats(): { totalKeys: number; totalRequests: number } {
    let totalRequests = 0;
    for (const info of rateLimitStore.values()) {
      totalRequests += info.count;
    }
    return {
      totalKeys: rateLimitStore.size,
      totalRequests,
    };
  }
}

// Pre-configured rate limiters for different endpoints
export const rateLimiters = {
  // Strict rate limiting for auth endpoints
  auth: new RateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 10, // 10 requests per 15 minutes
    keyPrefix: 'auth',
  }),

  // Moderate rate limiting for API endpoints
  api: new RateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 60, // 60 requests per minute
    keyPrefix: 'api',
  }),

  // Lenient rate limiting for read operations
  read: new RateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 120, // 120 requests per minute
    keyPrefix: 'read',
  }),

  // Strict rate limiting for write operations
  write: new RateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 30, // 30 requests per minute
    keyPrefix: 'write',
  }),

  // Very strict for AI endpoints (costly)
  ai: new RateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 10, // 10 requests per minute
    keyPrefix: 'ai',
  }),

  // WebSocket connections
  websocket: new RateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 5, // 5 connections per minute
    keyPrefix: 'ws',
  }),

  // File uploads
  upload: new RateLimiter({
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 20, // 20 uploads per hour
    keyPrefix: 'upload',
  }),
};

// Alias for backward compatibility
export const rateLimiter = rateLimiters;

// Default API limiter
export const apiLimiter = rateLimiters.api;

// Rate limit function for simple use
export async function rateLimit(
  request: Request,
  limiter: RateLimiter = rateLimiters.api
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const identifier = getClientIdentifier(request);
  const result = await limiter.checkLimit(identifier);
  return {
    allowed: result.allowed,
    retryAfter: result.allowed ? undefined : Math.ceil((result.resetTime - Date.now()) / 1000),
  };
}

// Helper to get client identifier from request
export function getClientIdentifier(request: Request, userId?: string): string {
  // Use user ID if authenticated
  if (userId) return `user:${userId}`;

  // Fall back to IP address
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  return `ip:${ip}`;
}

// Middleware wrapper for Next.js API routes
export function withRateLimit(
  rateLimiter: RateLimiter,
  getIdentifier: (request: Request) => string
) {
  return async function rateLimitMiddleware(
    request: Request,
    next: () => Promise<Response>
  ): Promise<Response> {
    const identifier = getIdentifier(request);
    const { allowed, remaining, resetTime, total } = await rateLimiter.checkLimit(identifier);

    const headers = new Headers();
    headers.set('X-RateLimit-Limit', total.toString());
    headers.set('X-RateLimit-Remaining', remaining.toString());
    headers.set('X-RateLimit-Reset', Math.ceil(resetTime / 1000).toString());

    if (!allowed) {
      return new Response(
        JSON.stringify({
          error: 'Too Many Requests',
          message: 'Rate limit exceeded. Please try again later.',
          retryAfter: Math.ceil((resetTime - Date.now()) / 1000),
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': Math.ceil((resetTime - Date.now()) / 1000).toString(),
            ...Object.fromEntries(headers),
          },
        }
      );
    }

    const response = await next();

    // Add rate limit headers to response
    response.headers.set('X-RateLimit-Limit', total.toString());
    response.headers.set('X-RateLimit-Remaining', remaining.toString());
    response.headers.set('X-RateLimit-Reset', Math.ceil(resetTime / 1000).toString());

    return response;
  };
}