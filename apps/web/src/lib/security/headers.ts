/**
 * Phase 17: Security Headers & CSP Configuration
 * Security headers for production hardening
 */

// Content Security Policy directives
export const cspDirectives = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-inline'", // Required for Next.js inline scripts
    "'unsafe-eval'", // Required for Next.js development
    'https://cdn.jsdelivr.net',
    'https://cdn.tailwindcss.com',
    'https://unpkg.com',
  ],
  'style-src': [
    "'self'",
    "'unsafe-inline'", // Required for Tailwind and inline styles
    'https://fonts.googleapis.com',
    'https://cdn.tailwindcss.com',
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com',
    'data:',
  ],
  'img-src': [
    "'self'",
    'data:',
    'https:',
    'blob:',
  ],
  'connect-src': [
    "'self'",
    'https://*.supabase.co',
    'wss://*.supabase.co',
    'https://api.anthropic.com',
    'https://api.openai.com',
  ],
  'frame-src': [
    "'self'",
    'https://cdn.jsdelivr.net',
  ],
  'frame-ancestors': ["'none'"],
  'form-action': ["'self'"],
  'base-uri': ["'self'"],
  'object-src': ["'none'"],
  'media-src': ["'self'"],
  'worker-src': ["'self'", 'blob:'],
  'manifest-src': ["'self'"],
  'prefetch-src': ["'self'"],
} as const;

// Generate CSP header value
export function generateCSPHeader(nonce?: string): string {
  const directives: Record<string, string[]> = {};

  // Copy cspDirectives to mutable object
  for (const [key, values] of Object.entries(cspDirectives)) {
    directives[key] = [...values];
  }

  if (nonce) {
    directives['script-src'] = [
      "'self'",
      `'nonce-${nonce}'`,
      "'unsafe-eval'",
      'https://cdn.jsdelivr.net',
      'https://cdn.tailwindcss.com',
      'https://unpkg.com',
    ];
    directives['style-src'] = [
      "'self'",
      `'nonce-${nonce}'`,
      'https://fonts.googleapis.com',
      'https://cdn.tailwindcss.com',
    ];
  }

  return Object.entries(directives)
    .map(([key, values]) => `${key} ${values.join(' ')}`)
    .join('; ');
}

// Security headers for production
export const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  {
    key: 'Cross-Origin-Embedder-Policy',
    value: 'require-corp',
  },
  {
    key: 'Cross-Origin-Opener-Policy',
    value: 'same-origin',
  },
  {
    key: 'Cross-Origin-Resource-Policy',
    value: 'same-origin',
  },
];

// HSTS header (only for production with HTTPS)
export const hstsHeader = {
  key: 'Strict-Transport-Security',
  value: 'max-age=31536000; includeSubDomains; preload',
};

// Cache control headers
export const cacheHeaders = {
  static: 'public, max-age=31536000, immutable',
  html: 'no-cache, no-store, must-revalidate',
  api: 'no-store, max-age=0',
  apiWithCache: 'public, max-age=60, stale-while-revalidate=300',
};

// Generate all security headers
export function getSecurityHeaders(nonce?: string, isProduction = true): Record<string, string> {
  const headers: Record<string, string> = {};

  // Add standard security headers
  securityHeaders.forEach(({ key, value }) => {
    headers[key] = value;
  });

  // Add CSP
  headers['Content-Security-Policy'] = generateCSPHeader(nonce);

  // Add HSTS in production
  if (isProduction) {
    headers[hstsHeader.key] = hstsHeader.value;
  }

  return headers;
}