/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments/[id]/attempts/[attemptId]/sync - Get server-authoritative time remaining
 * Used by AttemptTimer for client-server synchronization
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { calculateTiming } from '@/lib/assessment/timing';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attemptId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id: assessmentId, attemptId } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch attempt with assessment
    const { data: attempt, error: attemptError } = await supabase
      .from('assessment_attempts')
      .select('*, assessments(*)')
      .eq('id', attemptId)
      .eq('assessment_id', assessmentId)
      .eq('user_id', user.id)
      .single();

    if (attemptError || !attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }

    // Calculate server-authoritative timing
    const timing = calculateTiming(attempt, attempt.assessments);

    // Update the attempt's time_remaining_seconds in database
    await supabase
      .from('assessment_attempts')
      .update({
        time_remaining_seconds: timing.time_remaining_seconds,
        updated_at: new Date().toISOString(),
      })
      .eq('id', attemptId);

    return NextResponse.json({
      time_remaining_seconds: timing.time_remaining_seconds,
      is_expired: timing.is_expired,
      server_time: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Timer sync error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}