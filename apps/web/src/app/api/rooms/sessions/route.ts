/**
 * Phase 15: Learning Rooms API - Upcoming Sessions
 * GET /api/rooms/sessions - Get upcoming sessions across rooms
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getUpcomingSessions, getUserRegistrations } from '@/lib/rooms/room-service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');
    const type = searchParams.get('type'); // 'upcoming' | 'my_registrations'

    if (type === 'my_registrations') {
      const registrations = await getUserRegistrations(supabase, user.id);
      return NextResponse.json({ registrations });
    }

    const sessions = await getUpcomingSessions(supabase, limit);

    // Get user's registration status for each session
    const sessionIds = sessions.map(s => s.id);
    const registrations: Record<string, any> = {};

    if (sessionIds.length > 0) {
      const { data: regs } = await supabase
        .from('room_session_registrations')
        .select('*')
        .eq('user_id', user.id)
        .in('session_id', sessionIds);

      if (regs) {
        for (const reg of regs) {
          registrations[reg.session_id] = reg;
        }
      }
    }

    const sessionsWithRegistration = sessions.map(session => ({
      ...session,
      user_registration: registrations[session.id] || null,
    }));

    return NextResponse.json({ sessions: sessionsWithRegistration });
  } catch (error) {
    console.error('Upcoming sessions GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}