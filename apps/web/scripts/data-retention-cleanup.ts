#!/usr/bin/env node
/**
 * Phase 17: Data Retention Cleanup Job
 * Automated cleanup of expired data based on retention policies
 * Run via cron job: 0 2 * * * (daily at 2 AM)
 */

import { resolve } from 'path';

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';

// Load environment
config({ path: resolve(process.cwd(), '.env.local') });
config({ path: resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing Supabase configuration');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { persistSession: false },
});

// Retention policies (in days)
const RETENTION_POLICIES = {
  // Messages: 1 year default, but respect room settings
  roomMessages: 365,

  // Sessions: 2 years for completed sessions
  roomSessions: 730,

  // Audit logs: 90 days
  auditLogs: 90,

  // Analytics events: 1 year
  analyticsEvents: 365,

  // Data export requests: 7 days after completion
  dataExportRequests: 7,

  // Deletion requests: 30 days after completion
  deletionRequests: 30,

  // Consent records: Keep indefinitely (legal requirement)
  // consentRecords: Infinity,

  // Rate limit records: 30 days
  rateLimitRecords: 30,

  // WebSocket connection logs: 7 days
  wsConnectionLogs: 7,

  // AI request logs: 90 days
  aiRequestLogs: 90,

  // Temporary files: 24 hours
  tempFiles: 1,

  // Session tokens (expired): 24 hours
  expiredSessionTokens: 1,

  // Password reset tokens (used): 1 hour
  usedPasswordResetTokens: 1 / 24,

  // Email verification tokens (used): 1 hour
  usedEmailVerificationTokens: 1 / 24,
};

interface CleanupResult {
  table: string;
  deleted: number;
  errors: string[];
}

async function cleanupTable(
  table: string,
  dateColumn: string,
  retentionDays: number,
  additionalFilters: Record<string, unknown> = {}
): Promise<CleanupResult> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - retentionDays);
  const cutoffISO = cutoffDate.toISOString();

  const result: CleanupResult = {
    table,
    deleted: 0,
    errors: [],
  };

  try {
    let query = supabase.from(table).delete().lt(dateColumn, cutoffISO);

    // Apply additional filters
    for (const [key, value] of Object.entries(additionalFilters)) {
      query = query.eq(key, value);
    }

    const { count, error } = await query;

    if (error) {
      result.errors.push(error.message);
      console.error(`  ❌ ${table}: ${error.message}`);
    } else {
      result.deleted = count || 0;
      console.log(`  ✅ ${table}: Deleted ${result.deleted} records older than ${cutoffISO}`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    result.errors.push(msg);
    console.error(`  ❌ ${table}: ${msg}`);
  }

  return result;
}

async function cleanupRoomMessages(): Promise<CleanupResult> {
  // This is more complex - respect room-specific retention settings
  // For now, use global default
  return cleanupTable('room_messages', 'created_at', RETENTION_POLICIES.roomMessages);
}

async function cleanupRoomSessions(): Promise<CleanupResult> {
  // Only delete completed/ended sessions
  return cleanupTable(
    'room_sessions',
    'ended_at',
    RETENTION_POLICIES.roomSessions,
    { status: 'completed' }
  );
}

async function cleanupAuditLogs(): Promise<CleanupResult> {
  return cleanupTable('audit_logs', 'created_at', RETENTION_POLICIES.auditLogs);
}

async function cleanupAnalyticsEvents(): Promise<CleanupResult> {
  return cleanupTable('analytics_events', 'created_at', RETENTION_POLICIES.analyticsEvents);
}

async function cleanupDataExportRequests(): Promise<CleanupResult> {
  // Delete completed/failed requests older than retention period
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - RETENTION_POLICIES.dataExportRequests);
  const cutoffISO = cutoffDate.toISOString();

  const result: CleanupResult = {
    table: 'data_export_requests',
    deleted: 0,
    errors: [],
  };

  try {
    const { count, error } = await supabase
      .from('data_export_requests')
      .delete()
      .in('status', ['completed', 'failed'])
      .lt('updated_at', cutoffISO);

    if (error) {
      result.errors.push(error.message);
      console.error(`  ❌ data_export_requests: ${error.message}`);
    } else {
      result.deleted = count || 0;
      console.log(`  ✅ data_export_requests: Deleted ${result.deleted} completed/failed requests`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    result.errors.push(msg);
    console.error(`  ❌ data_export_requests: ${msg}`);
  }

  return result;
}

async function cleanupDeletionRequests(): Promise<CleanupResult> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - RETENTION_POLICIES.deletionRequests);
  const cutoffISO = cutoffDate.toISOString();

  const result: CleanupResult = {
    table: 'deletion_requests',
    deleted: 0,
    errors: [],
  };

  try {
    const { count, error } = await supabase
      .from('deletion_requests')
      .delete()
      .in('status', ['completed', 'failed'])
      .lt('updated_at', cutoffISO);

    if (error) {
      result.errors.push(error.message);
      console.error(`  ❌ deletion_requests: ${error.message}`);
    } else {
      result.deleted = count || 0;
      console.log(`  ✅ deletion_requests: Deleted ${result.deleted} completed/failed requests`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    result.errors.push(msg);
    console.error(`  ❌ deletion_requests: ${msg}`);
  }

  return result;
}

async function cleanupRateLimitRecords(): Promise<CleanupResult> {
  return cleanupTable('rate_limit_records', 'created_at', RETENTION_POLICIES.rateLimitRecords);
}

async function cleanupWSConnectionLogs(): Promise<CleanupResult> {
  return cleanupTable('ws_connection_logs', 'created_at', RETENTION_POLICIES.wsConnectionLogs);
}

async function cleanupAIRequestLogs(): Promise<CleanupResult> {
  return cleanupTable('ai_request_logs', 'created_at', RETENTION_POLICIES.aiRequestLogs);
}

async function cleanupTempFiles(): Promise<CleanupResult> {
  return cleanupTable('temp_files', 'created_at', RETENTION_POLICIES.tempFiles);
}

async function cleanupExpiredAuthTokens(): Promise<CleanupResult> {
  // Clean up expired session tokens
  const result: CleanupResult = {
    table: 'auth_tokens',
    deleted: 0,
    errors: [],
  };

  try {
    const { count, error } = await supabase
      .from('auth_tokens')
      .delete()
      .lt('expires_at', new Date().toISOString());

    if (error) {
      result.errors.push(error.message);
      console.error(`  ❌ auth_tokens: ${error.message}`);
    } else {
      result.deleted = count || 0;
      console.log(`  ✅ auth_tokens: Deleted ${result.deleted} expired tokens`);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    result.errors.push(msg);
    console.error(`  ❌ auth_tokens: ${msg}`);
  }

  return result;
}

async function runCleanup(): Promise<void> {
  console.log('🧹 Starting data retention cleanup...');
  console.log(`⏰ Started at: ${new Date().toISOString()}\n`);

  const cleanups = [
    { name: 'Room Messages', fn: cleanupRoomMessages },
    { name: 'Room Sessions', fn: cleanupRoomSessions },
    { name: 'Audit Logs', fn: cleanupAuditLogs },
    { name: 'Analytics Events', fn: cleanupAnalyticsEvents },
    { name: 'Data Export Requests', fn: cleanupDataExportRequests },
    { name: 'Deletion Requests', fn: cleanupDeletionRequests },
    { name: 'Rate Limit Records', fn: cleanupRateLimitRecords },
    { name: 'WebSocket Connection Logs', fn: cleanupWSConnectionLogs },
    { name: 'AI Request Logs', fn: cleanupAIRequestLogs },
    { name: 'Temporary Files', fn: cleanupTempFiles },
    { name: 'Expired Auth Tokens', fn: cleanupExpiredAuthTokens },
  ];

  const results: CleanupResult[] = [];
  let totalDeleted = 0;
  let totalErrors = 0;

  for (const cleanup of cleanups) {
    console.log(`\n📋 Cleaning ${cleanup.name}...`);
    const result = await cleanup.fn();
    results.push(result);
    totalDeleted += result.deleted;
    totalErrors += result.errors.length;
  }

  // Summary
  console.log('\n📊 Cleanup Summary:');
  console.log('==================');
  for (const result of results) {
    const status = result.errors.length > 0 ? '❌' : '✅';
    console.log(`${status} ${result.table}: ${result.deleted} deleted${result.errors.length > 0 ? ` (${result.errors.length} errors)` : ''}`);
  }
  console.log('==================');
  console.log(`Total records deleted: ${totalDeleted}`);
  console.log(`Total errors: ${totalErrors}`);
  console.log(`⏰ Completed at: ${new Date().toISOString()}`);

  if (totalErrors > 0) {
    console.error('\n❌ Cleanup completed with errors!');
    process.exit(1);
  }

  console.log('\n✅ Cleanup completed successfully!');
  process.exit(0);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n⚠️  Cleanup interrupted');
  process.exit(1);
});

process.on('SIGTERM', () => {
  console.log('\n⚠️  Cleanup terminated');
  process.exit(1);
});

// Run if executed directly
if (require.main === module) {
  runCleanup();
}

export { runCleanup, RETENTION_POLICIES };