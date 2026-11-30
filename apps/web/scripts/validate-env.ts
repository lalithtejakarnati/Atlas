#!/usr/bin/env node
/**
 * Phase 17: Environment Configuration Validation
 * Validates all required environment variables and their formats
 */

import { resolve } from 'path';

import { config } from 'dotenv';

// Load environment files
config({ path: resolve(process.cwd(), '.env.local') });
config({ path: resolve(process.cwd(), '.env') });

interface EnvVar {
  name: string;
  required: boolean;
  validator?: (value: string) => boolean;
  description: string;
  example?: string;
}

const ENV_VARS: EnvVar[] = [
  // Supabase
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    required: true,
    validator: (v) => v.startsWith('https://') && v.includes('.supabase.co'),
    description: 'Supabase project URL',
    example: 'https://xxxxxxxxxx.supabase.co',
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    required: true,
    validator: (v) => v.length > 100 && v.startsWith('eyJ'),
    description: 'Supabase anonymous key (JWT)',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    required: true,
    validator: (v) => v.length > 100 && v.startsWith('eyJ'),
    description: 'Supabase service role key (JWT) - server only',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  },

  // Authentication
  {
    name: 'NEXTAUTH_SECRET',
    required: true,
    validator: (v) => v.length >= 32,
    description: 'NextAuth.js secret (min 32 chars)',
    example: 'generated-with-openssl-rand-base64-32',
  },
  {
    name: 'NEXTAUTH_URL',
    required: true,
    validator: (v) => v.startsWith('https://') || v.startsWith('http://localhost'),
    description: 'NextAuth.js callback URL',
    example: 'https://app.example.com',
  },

  // AI Providers
  {
    name: 'ANTHROPIC_API_KEY',
    required: true,
    validator: (v) => v.startsWith('sk-ant-'),
    description: 'Anthropic API key',
    example: 'sk-ant-api03-...',
  },
  {
    name: 'OPENAI_API_KEY',
    required: true,
    validator: (v) => v.startsWith('sk-'),
    description: 'OpenAI API key',
    example: 'sk-...',
  },

  // Optional AI Providers
  {
    name: 'GOOGLE_AI_API_KEY',
    required: false,
    validator: (v) => v.startsWith('AIza'),
    description: 'Google AI API key (optional)',
    example: 'AIzaSy...',
  },

  // Storage
  {
    name: 'AWS_ACCESS_KEY_ID',
    required: false,
    description: 'AWS access key for S3 uploads (optional)',
  },
  {
    name: 'AWS_SECRET_ACCESS_KEY',
    required: false,
    description: 'AWS secret key for S3 uploads (optional)',
  },
  {
    name: 'AWS_REGION',
    required: false,
    validator: (v) => /^[a-z]{2}-[a-z]+-\d$/.test(v),
    description: 'AWS region (optional)',
    example: 'us-east-1',
  },
  {
    name: 'S3_BUCKET_NAME',
    required: false,
    description: 'S3 bucket for file uploads (optional)',
  },

  // Monitoring
  {
    name: 'SENTRY_DSN',
    required: false,
    validator: (v) => v.startsWith('https://') && v.includes('@sentry.io'),
    description: 'Sentry DSN for error tracking (optional)',
    example: 'https://xxxx@sentry.io/123456',
  },
  {
    name: 'LOG_LEVEL',
    required: false,
    validator: (v) => ['debug', 'info', 'warn', 'error'].includes(v),
    description: 'Log level (debug, info, warn, error)',
    example: 'info',
  },

  // Rate Limiting
  {
    name: 'REDIS_URL',
    required: false,
    validator: (v) => v.startsWith('redis://') || v.startsWith('rediss://'),
    description: 'Redis URL for distributed rate limiting (optional)',
    example: 'redis://localhost:6379',
  },

  // Email
  {
    name: 'SMTP_HOST',
    required: false,
    description: 'SMTP server host (optional)',
  },
  {
    name: 'SMTP_PORT',
    required: false,
    validator: (v) => /^\d+$/.test(v) && parseInt(v, 10) > 0 && parseInt(v, 10) <= 65535,
    description: 'SMTP server port (optional)',
    example: '587',
  },
  {
    name: 'SMTP_USER',
    required: false,
    description: 'SMTP username (optional)',
  },
  {
    name: 'SMTP_PASSWORD',
    required: false,
    description: 'SMTP password (optional)',
  },
  {
    name: 'EMAIL_FROM',
    required: false,
    validator: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    description: 'From email address (optional)',
    example: 'noreply@example.com',
  },

  // Feature Flags
  {
    name: 'ENABLE_AI_FEATURES',
    required: false,
    validator: (v) => v === 'true' || v === 'false',
    description: 'Enable AI features (true/false)',
    example: 'true',
  },
  {
    name: 'ENABLE_COLLABORATION',
    required: false,
    validator: (v) => v === 'true' || v === 'false',
    description: 'Enable real-time collaboration (true/false)',
    example: 'true',
  },
  {
    name: 'ENABLE_WHITEBOARD',
    required: false,
    validator: (v) => v === 'true' || v === 'false',
    description: 'Enable collaborative whiteboard (true/false)',
    example: 'true',
  },

  // App Configuration
  {
    name: 'APP_VERSION',
    required: false,
    description: 'Application version',
    example: '1.0.0',
  },
  {
    name: 'NEXT_PUBLIC_APP_URL',
    required: false,
    validator: (v) => v.startsWith('https://') || v.startsWith('http://localhost'),
    description: 'Public app URL',
    example: 'https://app.example.com',
  },
];

function validateEnv(): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  console.log('🔍 Validating environment configuration...\n');

  for (const envVar of ENV_VARS) {
    const value = process.env[envVar.name];

    if (envVar.required) {
      if (!value) {
        errors.push(`❌ Missing required variable: ${envVar.name} - ${envVar.description}`);
        continue;
      }

      if (envVar.validator && !envVar.validator(value)) {
        errors.push(
          `❌ Invalid value for ${envVar.name}: ${envVar.description}${envVar.example ? ` (example: ${envVar.example})` : ''}`
        );
        continue;
      }

      console.log(`✅ ${envVar.name}: OK`);
    } else {
      if (!value) {
        warnings.push(`⚠️  Optional variable not set: ${envVar.name} - ${envVar.description}`);
        console.log(`⚪ ${envVar.name}: Not set (optional)`);
        continue;
      }

      if (envVar.validator && !envVar.validator(value)) {
        warnings.push(`⚠️  Invalid value for optional ${envVar.name}: ${envVar.description}`);
        console.log(`⚠️  ${envVar.name}: Invalid format`);
        continue;
      }

      console.log(`✅ ${envVar.name}: OK (optional)`);
    }
  }

  // Check for unknown variables (potential typos)
  const knownNames = new Set(ENV_VARS.map((v) => v.name));
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('NEXT_PUBLIC_') || key.startsWith('SUPABASE_') || key.startsWith('NEXTAUTH_')) {
      if (!knownNames.has(key)) {
        warnings.push(`⚠️  Unknown environment variable: ${key} (possible typo?)`);
      }
    }
  }

  console.log('\n📊 Validation Summary:');
  console.log(`   Required: ${ENV_VARS.filter((v) => v.required).length}`);
  console.log(`   Optional: ${ENV_VARS.filter((v) => !v.required).length}`);
  console.log(`   Errors: ${errors.length}`);
  console.log(`   Warnings: ${warnings.length}`);

  return { valid: errors.length === 0, errors, warnings };
}

function generateEnvExample(): void {
  console.log('\n📝 Generating .env.example...\n');

  const lines = [
    '# Atlas Platform - Environment Configuration Example',
    '# Copy this file to .env.local and fill in your values',
    '# Never commit .env.local to version control!',
    '',
  ];

  for (const envVar of ENV_VARS) {
    lines.push(`# ${envVar.description}`);
    if (envVar.example) {
      lines.push(`# Example: ${envVar.example}`);
    }
    lines.push(`${envVar.name}=${envVar.required ? '' : '# '}${envVar.example || ''}`);
    lines.push('');
  }

  const output = lines.join('\n');
  console.log(output);
}

// Main execution
const args = process.argv.slice(2);

if (args.includes('--generate-example')) {
  generateEnvExample();
  process.exit(0);
}

const result = validateEnv();

if (!result.valid) {
  console.error('\n❌ Environment validation failed!');
  for (const error of result.errors) {
    console.error(error);
  }
  process.exit(1);
}

if (result.warnings.length > 0) {
  console.warn('\n⚠️  Warnings:');
  for (const warning of result.warnings) {
    console.warn(warning);
  }
}

console.log('\n✅ Environment validation passed!');
process.exit(0);