'use server';

import 'server-only';

import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

/**
 * Server-only module for admin operations using service role key.
 * This module must never be imported by client components.
 *
 * The 'server-only' import ensures a build-time error if imported by client code.
 * The 'use server' directive ensures Next.js treats this as server-only code.
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Supabase admin client not configured. Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
}

const ADMIN_URL: string = supabaseUrl;
const ADMIN_KEY: string = supabaseServiceKey;

function getAdminClient() {
  return createClient(ADMIN_URL, ADMIN_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Alias for getAdminClient for backward compatibility
 */
export async function createAdminClient() {
  return getAdminClient();
}

/**
 * Get the authenticated user from their session cookie.
 * This uses the service-role client to verify the session.
 */
async function getAuthenticatedUser() {
  const admin = getAdminClient();

  // Get session from cookies
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('sb-access-token')?.value;
  const refreshToken = cookieStore.get('sb-refresh-token')?.value;

  if (!accessToken) {
    throw new Error('Unauthenticated: No access token');
  }

  // Verify the session
  const { data: { user }, error } = await admin.auth.getUser(accessToken);

  if (error || !user) {
    throw new Error('Unauthenticated: Invalid session');
  }

  // Get the user's profile to check role
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) {
    throw new Error('User profile not found');
  }

  return { user, profile };
}

/**
 * Verify the caller is an administrator.
 */
async function verifyAdmin() {
  const { profile } = await getAuthenticatedUser();
  if (profile.role !== 'admin') {
    throw new Error('Forbidden: Administrator access required');
  }
}

/**
 * Validate a challenge answer using the server-side function.
 * This avoids exposing the solution to the client.
 */
export async function validateChallengeAnswer(challengeId: string, answer: string): Promise<boolean> {
  // Verify authentication (but not admin - learners can validate answers)
  await getAuthenticatedUser();

  const admin = getAdminClient();

  const { data, error } = await admin.rpc('validate_challenge_answer', {
    p_challenge_id: challengeId,
    p_answer: answer,
  });

  if (error) {
    // Normalize error to prevent information leakage
    throw new Error('Challenge validation failed');
  }

  return data as boolean;
}

/**
 * Get challenge with full details (including solution) - admin only.
 * For use in admin panels only.
 */
export async function getChallengeWithSolution(challengeId: string) {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin
    .from('challenges')
    .select('*')
    .eq('id', challengeId)
    .single();

  if (error) {
    throw new Error(`Failed to fetch challenge: ${error.message}`);
  }

  return data;
}

/**
 * Create or update a challenge with solution - admin only.
 */
export async function upsertChallenge(challenge: {
  type: 'coding' | 'sql' | 'debugging' | 'quiz';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  domain_slug: string;
  title: string;
  description?: string;
  starter_code?: string;
  solution: string;
}) {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin
    .from('challenges')
    .upsert(challenge)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to upsert challenge: ${error.message}`);
  }

  return data;
}

/**
 * Get user competency records - for admin review.
 */
export async function getAllCompetencyRecords() {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin
    .from('competency_records')
    .select('*, profiles(display_name)')
    .order('last_updated', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch competency records: ${error.message}`);
  }

  return data;
}

/**
 * Update competency record - admin only.
 * Bypasses the trigger that prevents self-updates.
 */
export async function updateCompetencyRecordAdmin(userId: string, domainSlug: string, competency: string, evidence: string[]) {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin
    .from('competency_records')
    .upsert({
      user_id: userId,
      domain_slug: domainSlug,
      competency,
      evidence,
      last_updated: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to update competency record: ${error.message}`);
  }

  return data;
}

/**
 * Get assessment submissions for review - admin only.
 */
export async function getAssessmentSubmissionsForReview() {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin
    .from('assessment_submissions')
    .select(`
      *,
      profiles(display_name),
      assessments(title)
    `)
    .eq('reviewed', false)
    .order('submitted_at', { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch assessment submissions: ${error.message}`);
  }

  return data;
}

/**
 * Review an assessment submission - admin only.
 */
export async function reviewAssessmentSubmission(submissionId: string, competency: string, evidence: string) {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin
    .from('assessment_submissions')
    .update({
      competency,
      evidence,
      reviewed: true,
    })
    .eq('id', submissionId)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to review assessment: ${error.message}`);
  }

  return data;
}

/**
 * Create an achievement - service-role only.
 * Called by system workflows (e.g., after lesson completion).
 */
export async function createAchievement(userId: string, category: string, evidence?: string) {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin.rpc('create_achievement', {
    p_user_id: userId,
    p_category: category,
    p_evidence: evidence,
  });

  if (error) {
    throw new Error(`Failed to create achievement: ${error.message}`);
  }

  return data;
}

/**
 * Create a notification - service-role only.
 * Called by system workflows.
 */
export async function createNotification(userId: string, title: string, message: string, type: string) {
  await verifyAdmin();

  const admin = getAdminClient();

  const { data, error } = await admin.rpc('create_notification', {
    p_user_id: userId,
    p_title: title,
    p_message: message,
    p_type: type,
  });

  if (error) {
    throw new Error(`Failed to create notification: ${error.message}`);
  }

  return data;
}
