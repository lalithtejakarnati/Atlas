import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

// Called by: /apps/web/src/app/pilot/join/[token]/page.tsx (handleAccept function)
// No existing file serves this purpose - this is the new invitation acceptance API
// Data schemas read/written: pilot_invitations (status, accepted_at), pilot_participants (INSERT)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { token, user_id } = body;

    if (!token || !user_id) {
      return NextResponse.json({ error: 'Token and user_id are required' }, { status: 400 });
    }

    // Verify the user_id matches the authenticated user
    if (user_id !== user.id) {
      return NextResponse.json({ error: 'Invalid user' }, { status: 403 });
    }

    // Call the database function to accept invitation
    const { data, error } = await supabase.rpc('accept_pilot_invitation', {
      p_token: token,
      p_user_id: user_id,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const result = data?.[0];
    if (!result) {
      return NextResponse.json({ error: 'Invalid response from server' }, { status: 500 });
    }

    return NextResponse.json({
      success: result.success,
      message: result.message,
      participantId: result.participant_id,
    });
  } catch (error) {
    console.error('Pilot join error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}