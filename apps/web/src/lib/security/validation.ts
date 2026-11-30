/**
 * Phase 17: Input Validation & Sanitization
 * Comprehensive validation utilities for API inputs
 */

import { z } from 'zod';

// Common validation schemas
export const commonSchemas = {
  // UUID validation
  uuid: z.string().uuid({ message: 'Invalid UUID format' }),

  // Email validation
  email: z.string().email({ message: 'Invalid email format' }).max(255),

  // Username validation
  username: z.string().min(3).max(50).regex(/^[a-zA-Z0-9_-]+$/, {
    message: 'Username can only contain letters, numbers, underscores, and hyphens',
  }),

  // Password validation
  password: z.string().min(8).max(128).regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'Password must contain at least one uppercase letter, one lowercase letter, and one number',
  }),

  // URL validation
  url: z.string().url({ message: 'Invalid URL format' }).max(2048),

  // Pagination
  pagination: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    offset: z.coerce.number().int().nonnegative().default(0),
  }),

  // Sorting
  sorting: z.object({
    sortBy: z.string().optional(),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  }),

  // Date range
  dateRange: z.object({
    from: z.string().datetime().optional(),
    to: z.string().datetime().optional(),
  }),

  // Search query
  searchQuery: z.string().max(500).optional(),

  // Tags array
  tags: z.array(z.string().max(50)).max(20).optional(),

  // File upload
  fileUpload: z.object({
    filename: z.string().max(255),
    contentType: z.string().max(100),
    size: z.number().positive().max(100 * 1024 * 1024),
  }),
};

// Sanitization functions
export function sanitizeString(input: string, options?: {
  maxLength?: number;
  allowHtml?: boolean;
  allowNewlines?: boolean;
}): string {
  let result = input;
  result = result.trim();
  if (options?.maxLength) {
    result = result.slice(0, options.maxLength);
  }
  if (!options?.allowHtml) {
    result = result.replace(/<[^>]*>/g, '');
  }
  if (!options?.allowNewlines) {
    result = result.replace(/\r?\n|\r/g, ' ');
  }
  result = result.replace(/\0/g, '');
  // Remove control characters except tab (\x09), newline (\x0A), and carriage return (\x0D)
  // Using String.fromCharCode to avoid no-control-regex ESLint error
  const controlChars = String.fromCharCode(
    0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
    0x0B, 0x0C, 0x0E, 0x0F, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x1B, 0x1C, 0x1D, 0x1E, 0x1F,
    0x7F
  );
  const controlCharRegex = new RegExp(`[${controlChars}]`, 'g');
  result = result.replace(controlCharRegex, '');
  return result;
}

export function sanitizeHtml(input: string): string {
  return input
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '&#39;')
    .replace(/\//g, '&#x2F;');
}

export function sanitizeSqlIdentifier(input: string): string {
  return input.replace(/[^a-zA-Z0-9_]/g, '');
}

export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; errors: z.ZodError } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return { success: false, errors: result.error };
}

export function validateRequest<T>(schema: z.ZodSchema<T>) {
  return async function validationMiddleware(
    request: Request,
    next: (data: T) => Promise<Response>
  ): Promise<Response> {
    let data: unknown;
    try {
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        data = await request.json();
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        const formData = await request.formData();
        data = Object.fromEntries(formData.entries());
      } else if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        data = Object.fromEntries(formData.entries());
      } else {
        data = {};
      }
    } catch {
      return new Response(
        JSON.stringify({ error: 'Bad Request', message: 'Invalid request body' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    const validation = validateInput(schema, data);
    if (!validation.success) {
      return new Response(
        JSON.stringify({
          error: 'Validation Error',
          message: 'Invalid request parameters',
          details: validation.errors.flatten().fieldErrors,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return next(validation.data);
  };
}

export const ALLOWED_FILE_TYPES = {
  images: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
  documents: ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  code: ['text/plain', 'application/json', 'text/javascript', 'text/typescript', 'text/x-python'],
  archives: ['application/zip', 'application/x-tar', 'application/gzip'],
} as const;

export const MAX_FILE_SIZES = {
  image: 10 * 1024 * 1024,
  document: 50 * 1024 * 1024,
  code: 5 * 1024 * 1024,
  archive: 100 * 1024 * 1024,
} as const;

export function validateFileUpload(
  file: File,
  allowedTypes: readonly string[] = [...ALLOWED_FILE_TYPES.images, ...ALLOWED_FILE_TYPES.documents, ...ALLOWED_FILE_TYPES.code],
  maxSize: number = 50 * 1024 * 1024
): { valid: boolean; error?: string } {
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: `File type ${file.type} is not allowed. Allowed types: ${allowedTypes.join(', ')}` };
  }
  if (file.size > maxSize) {
    return { valid: false, error: `File size ${file.size} bytes exceeds maximum allowed size of ${maxSize} bytes` };
  }
  return { valid: true };
}

export function escapeHtml(input: string): string {
  const escapeMap: Record<string, string> = {
    '&': '&',
    '<': '<',
    '>': '>',
    '"': '"',
    "'": '&#39;',
    '/': '&#x2F;',
  };
  return input.replace(/[&<>"'/]/g, (char) => escapeMap[char] || char);
}

export function sanitizeForSql(input: string): string {
  return input
    .replace(/'/g, "&#39;")
    .replace(/;/g, '')
    .replace(/--/g, '')
    .replace(/\/\*/g, '')
    .replace(/\*\//g, '');
}

export function sanitizePath(input: string): string {
  return input
    .replace(/\.\./g, '')
    .replace(/\/\//g, '/')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}
