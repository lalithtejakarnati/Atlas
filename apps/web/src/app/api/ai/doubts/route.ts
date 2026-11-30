/**
 * Phase 13: Teaching Doubts API
 * GET /api/ai/doubts - List user's teaching doubts
 * POST /api/ai/doubts - Create a new teaching doubt
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { DoubtType, DoubtStatus } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') as DoubtStatus | null;
    const sessionId = searchParams.get('session_id');
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('teaching_doubts')
      .select('*')
      .eq('user_id', user.id)
      .order('raised_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status) {
      query = query.eq('status', status);
    }
    if (sessionId) {
      query = query.eq('teaching_session_id', sessionId);
    }

    const { data: doubts, error } = await query;

    if (error) {
      console.error('[Doubts API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch doubts' }, { status: 500 });
    }

    return NextResponse.json({ doubts: doubts ?? [] });
  } catch (error) {
    console.error('[Doubts API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch doubts' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      teachingSessionId,
      doubtText,
      doubtType,
      contextConcept,
      contextLessonId,
      contextExerciseId,
    } = body;

    // Validate required fields
    if (!doubtText || typeof doubtText !== 'string') {
      return NextResponse.json({ error: 'doubtText is required' }, { status: 400 });
    }

    // Validate doubt type if provided
    const validDoubtTypes: DoubtType[] = ['clarification', 'confusion', 'error', 'curiosity', 'extension'];
    if (doubtType && !validDoubtTypes.includes(doubtType)) {
      return NextResponse.json({ error: 'Invalid doubtType' }, { status: 400 });
    }

    // Verify session belongs to user if provided
    if (teachingSessionId) {
      const { data: session } = await supabase
        .from('teaching_sessions')
        .select('id')
        .eq('id', teachingSessionId)
        .eq('user_id', user.id)
        .single();

      if (!session) {
        return NextResponse.json({ error: 'Teaching session not found or access denied' }, { status: 404 });
      }
    }

    // Create doubt record directly in database
    const { data: doubt, error } = await supabase
      .from('teaching_doubts')
      .insert({
        user_id: user.id,
        teaching_session_id: teachingSessionId ?? null,
        doubt_text: doubtText,
        doubt_type: doubtType ?? 'clarification',
        context_concept: contextConcept ?? null,
        context_lesson_id: contextLessonId ?? null,
        context_exercise_id: contextExerciseId ?? null,
        status: 'open',
      })
      .select()
      .single();

    if (error) {
      console.error('[Doubts API] Error creating:', error);
      return NextResponse.json({ error: 'Failed to create doubt' }, { status: 500 });
    }

    return NextResponse.json({ doubt }, { status: 201 });
  } catch (error) {
    console.error('[Doubts API] Error creating:', error);
    if (error instanceof Error && error.message.includes('Invalid')) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Failed to create doubt' }, { status: 500 });
  }
}