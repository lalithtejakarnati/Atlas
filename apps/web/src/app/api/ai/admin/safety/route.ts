/**
 * Phase 9: AI Admin Safety Events API
 * GET /api/ai/admin/safety - List safety events (admin/instructor only)
 * PATCH /api/ai/admin/safety - Resolve safety event (admin/instructor only)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

async function verifyAdminOrInstructor(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized', status: 401 };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || !['admin', 'instructor'].includes(profile.role)) {
    return { error: 'Forbidden: Admin or instructor access required', status: 403 };
  }

  return { user, profile };
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const auth = await verifyAdminOrInstructor(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('user_id');
    const eventType = searchParams.get('event_type');
    const severity = searchParams.get('severity');
    const resolved = searchParams.get('resolved');
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('ai_safety_events')
      .select(`
        *,
        user:profiles!ai_safety_events_user_id_fkey (
          id,
          email,
          full_name
        ),
        resolved_by_profile:profiles!ai_safety_events_resolved_by_fkey (
          id,
          email,
          full_name
        )
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (userId) {
      query = query.eq('user_id', userId);
    }
    if (eventType) {
      query = query.eq('event_type', eventType);
    }
    if (severity) {
      query = query.eq('severity', severity);
    }
    if (resolved !== null) {
      query = query.eq('resolved', resolved === 'true');
    }

    const { data: events, error } = await query;

    if (error) {
      console.error('[Admin Safety] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch safety events' }, { status: 500 });
    }

    return NextResponse.json({ events: events ?? [] });
  } catch (error) {
    console.error('[Admin Safety] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const auth = await verifyAdminOrInstructor(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { id, resolved } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    if (typeof resolved !== 'boolean') {
      return NextResponse.json({ error: 'Resolved must be a boolean' }, { status: 400 });
    }

    const updates: { resolved: boolean; resolved_at?: string; resolved_by?: string } = { resolved };
    if (resolved) {
      updates.resolved_at = new Date().toISOString();
      updates.resolved_by = auth.user.id;
    } else {
      updates.resolved_at = undefined;
      updates.resolved_by = undefined;
    }

    const { data: event, error } = await supabase
      .from('ai_safety_events')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('[Admin Safety] Error updating:', error);
      return NextResponse.json({ error: 'Failed to update safety event' }, { status: 500 });
    }

    if (!event) {
      return NextResponse.json({ error: 'Safety event not found' }, { status: 404 });
    }

    return NextResponse.json({ event });
  } catch (error) {
    console.error('[Admin Safety] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}