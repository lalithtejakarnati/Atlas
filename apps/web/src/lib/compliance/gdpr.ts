/**
 * Phase 17: GDPR Compliance Utilities
 * Data protection, privacy, and user rights management
 */

import { cookies } from 'next/headers';

import { createServerClient } from '@/lib/server/supabase-server';

export interface PersonalData {
  userId: string;
  email: string;
  profile: Record<string, unknown>;
  rooms: string[];
  messages: string[];
  sessions: string[];
  assessments: string[];
  progress: Record<string, unknown>;
  preferences: Record<string, unknown>;
  voicePreferences: Record<string, unknown>;
  cameraPreferences: Record<string, unknown>;
  assistancePreferences: Record<string, unknown>;
  consentRecords: Record<string, unknown>;
  createdAt: string;
  lastActive: string;
}

export interface DataExportRequest {
  id?: string;
  userId: string;
  requestedAt: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  downloadUrl?: string;
  expiresAt?: string;
}

export interface DeletionRequest {
  id?: string;
  userId: string;
  requestedAt: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  reason?: string;
  confirmedAt?: string;
  completedAt?: string;
}

const DATA_RETENTION_DAYS = {
  messages: 365, // 1 year
  sessions: 730, // 2 years
  assessments: 1095, // 3 years
  progress: 1095, // 3 years
  logs: 90, // 90 days
  analytics: 365, // 1 year
} as const;

export async function exportUserData(userId: string): Promise<PersonalData> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Fetch user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  // Fetch user's rooms
  const { data: memberships } = await supabase
    .from('room_memberships')
    .select('room_id, role, status, joined_at')
    .eq('user_id', userId);

  // Fetch user's messages
  const { data: messages } = await supabase
    .from('room_messages')
    .select('id, room_id, content, message_type, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(10000);

  // Fetch user's sessions
  const { data: sessions } = await supabase
    .from('room_session_registrations')
    .select('id, session_id, status, registered_at')
    .eq('user_id', userId);

  // Fetch user's assessments
  const { data: assessments } = await supabase
    .from('assessment_attempts')
    .select('id, assessment_id, status, score, started_at, completed_at')
    .eq('user_id', userId);

  // Fetch user's progress
  const { data: progress } = await supabase
    .from('user_progress')
    .select('*')
    .eq('user_id', userId);

  // Fetch user's preferences
  const { data: preferences } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId);

  // Fetch voice preferences
  const { data: voicePreferences } = await supabase
    .from('voice_preferences')
    .select('*')
    .eq('user_id', userId)
    .single();

  // Fetch camera preferences
  const { data: cameraPreferences } = await supabase
    .from('camera_preferences')
    .select('*')
    .eq('user_id', userId)
    .single();

  // Fetch assistance preferences
  const { data: assistancePreferences } = await supabase
    .from('assistance_preferences')
    .select('*')
    .eq('user_id', userId)
    .single();

  // Fetch consent records
  const { data: consentRecords } = await supabase
    .from('consent_records')
    .select('*')
    .eq('user_id', userId);

  return {
    userId,
    email: profile?.email || '',
    profile: profile || {},
    rooms: memberships?.map((m: { room_id: string }) => m.room_id) || [],
    messages: messages?.map((m: { id: string }) => m.id) || [],
    sessions: sessions?.map((s: { session_id: string }) => s.session_id) || [],
    assessments: assessments?.map((a: { id: string }) => a.id) || [],
    progress: progress || {},
    preferences: preferences || {},
    voicePreferences: voicePreferences || {},
    cameraPreferences: cameraPreferences || {},
    assistancePreferences: assistancePreferences || {},
    consentRecords: consentRecords || {},
    createdAt: profile?.created_at || '',
    lastActive: profile?.last_active || '',
  };
}

export async function createDataExportRequest(userId: string): Promise<DataExportRequest & { id: string }> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const request: DataExportRequest = {
    userId,
    requestedAt: new Date().toISOString(),
    status: 'pending',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
  };

  const { data, error } = await supabase
    .from('data_export_requests')
    .insert(request)
    .select()
    .single();

  if (error) throw error;
  return data as DataExportRequest & { id: string };
}

export async function processDataExport(requestId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Get request
  const { data: request } = await supabase
    .from('data_export_requests')
    .select('*')
    .eq('id', requestId)
    .single();

  if (!request || request.status !== 'pending') return;

  // Update status to processing
  await supabase
    .from('data_export_requests')
    .update({ status: 'processing' })
    .eq('id', requestId);

  try {
    // Export data
    const userData = await exportUserData(request.userId);

    // In production, upload to secure storage (S3, etc.) and generate signed URL
    // For now, we'll store as JSON in database
    const exportData = JSON.stringify(userData, null, 2);

    // Store export record
    const { data: exportRecord } = await supabase
      .from('data_exports')
      .insert({
        user_id: request.userId,
        request_id: requestId,
        data: exportData,
        format: 'json',
        size: exportData.length,
        expires_at: request.expiresAt,
      })
      .select()
      .single();

    // Update request with download URL
    await supabase
      .from('data_export_requests')
      .update({
        status: 'completed',
        downloadUrl: `/api/compliance/download-export/${exportRecord?.id}`,
      })
      .eq('id', requestId);
  } catch (error) {
    await supabase
      .from('data_export_requests')
      .update({ status: 'failed' })
      .eq('id', requestId);
    throw error;
  }
}

export async function createDeletionRequest(
  userId: string,
  reason?: string
): Promise<DeletionRequest & { id: string }> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const request: DeletionRequest = {
    userId,
    requestedAt: new Date().toISOString(),
    status: 'pending',
    reason,
  };

  const { data, error } = await supabase
    .from('deletion_requests')
    .insert(request)
    .select()
    .single();

  if (error) throw error;
  return data as DeletionRequest & { id: string };
  return data;
}

export async function confirmDeletionRequest(requestId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  await supabase
    .from('deletion_requests')
    .update({
      status: 'processing',
      confirmedAt: new Date().toISOString(),
    })
    .eq('id', requestId);
}

export async function processDeletionRequest(requestId: string): Promise<void> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  // Get request
  const { data: request } = await supabase
    .from('deletion_requests')
    .select('*')
    .eq('id', requestId)
    .single();

  if (!request || request.status !== 'processing') return;

  try {
    const userId = request.userId;

    // Soft delete user data (anonymize instead of hard delete for referential integrity)

    // 1. Anonymize profile
    await supabase
      .from('profiles')
      .update({
        email: `deleted_${userId}@deleted.local`,
        display_name: 'Deleted User',
        avatar_url: null,
        bio: null,
        location: null,
        website: null,
        social_links: {},
        deleted_at: new Date().toISOString(),
      })
      .eq('id', userId);

    // 2. Anonymize messages (keep for context but remove PII)
    await supabase
      .from('room_messages')
      .update({
        content: '[Message deleted by user]',
        metadata: {},
      })
      .eq('user_id', userId);

    // 3. Remove from rooms
    await supabase
      .from('room_memberships')
      .update({ status: 'left', left_at: new Date().toISOString() })
      .eq('user_id', userId);

    // 4. Cancel session registrations
    await supabase
      .from('room_session_registrations')
      .update({ status: 'cancelled' })
      .eq('user_id', userId);

    // 5. Delete preferences
    await supabase
      .from('user_preferences')
      .delete()
      .eq('user_id', userId);

    // 6. Delete progress (or anonymize)
    await supabase
      .from('user_progress')
      .delete()
      .eq('user_id', userId);

    // 7. Delete auth user (this will cascade to related tables if configured)
    // Note: This requires admin privileges
    // await supabase.auth.admin.deleteUser(userId);

    // Update request status
    await supabase
      .from('deletion_requests')
      .update({
        status: 'completed',
        completedAt: new Date().toISOString(),
      })
      .eq('id', requestId);
  } catch (error) {
    await supabase
      .from('deletion_requests')
      .update({ status: 'failed' })
      .eq('id', requestId);
    throw error;
  }
}

// Data retention cleanup
export async function cleanupExpiredData(): Promise<{
  messages: number;
  sessions: number;
  logs: number;
  analytics: number;
}> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const results = {
    messages: 0,
    sessions: 0,
    logs: 0,
    analytics: 0,
  };

  // Clean up old messages based on room settings
  // This would be more complex in production - respecting room-specific retention
  const messageCutoff = new Date(Date.now() - DATA_RETENTION_DAYS.messages * 24 * 60 * 60 * 1000).toISOString();
  const { count: msgCount } = await supabase
    .from('room_messages')
    .delete()
    .lt('created_at', messageCutoff);
  results.messages = msgCount || 0;

  // Clean up old completed sessions
  const sessionCutoff = new Date(Date.now() - DATA_RETENTION_DAYS.sessions * 24 * 60 * 60 * 1000).toISOString();
  const { count: sessCount } = await supabase
    .from('room_sessions')
    .delete()
    .eq('status', 'completed')
    .lt('ended_at', sessionCutoff);
  results.sessions = sessCount || 0;

  // Clean up old logs
  const logCutoff = new Date(Date.now() - DATA_RETENTION_DAYS.logs * 24 * 60 * 60 * 1000).toISOString();
  const { count: logCount } = await supabase
    .from('audit_logs')
    .delete()
    .lt('created_at', logCutoff);
  results.logs = logCount || 0;

  // Clean up old analytics events
  const analyticsCutoff = new Date(Date.now() - DATA_RETENTION_DAYS.analytics * 24 * 60 * 60 * 1000).toISOString();
  const { count: analyticsCount } = await supabase
    .from('analytics_events')
    .delete()
    .lt('created_at', analyticsCutoff);
  results.analytics = analyticsCount || 0;

  return results;
}

// Consent management
export interface ConsentRecord {
  userId: string;
  consentType: 'marketing' | 'analytics' | 'functional' | 'necessary' | 'voice_recording' | 'camera_access' | 'expression_analysis';
  granted: boolean;
  grantedAt?: string;
  revokedAt?: string;
  version: string;
  ipAddress?: string;
  userAgent?: string;
}

export async function recordConsent(
  userId: string,
  consentType: ConsentRecord['consentType'],
  granted: boolean,
  version: string,
  metadata?: { ipAddress?: string; userAgent?: string }
): Promise<ConsentRecord> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const record: ConsentRecord = {
    userId,
    consentType,
    granted,
    grantedAt: granted ? new Date().toISOString() : undefined,
    revokedAt: !granted ? new Date().toISOString() : undefined,
    version,
    ...metadata,
  };

  const { data, error } = await supabase
    .from('consent_records')
    .upsert(record, { onConflict: 'user_id,consent_type' })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getUserConsents(userId: string): Promise<ConsentRecord[]> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data, error } = await supabase
    .from('consent_records')
    .select('*')
    .eq('user_id', userId);

  if (error) throw error;
  return data || [];
}

export async function hasConsent(userId: string, consentType: ConsentRecord['consentType']): Promise<boolean> {
  const cookieStore = await cookies();
  const supabase = await createServerClient(cookieStore);

  const { data } = await supabase
    .from('consent_records')
    .select('granted')
    .eq('user_id', userId)
    .eq('consent_type', consentType)
    .single();

  return data?.granted === true;
}