/**
 * Phase 12: Teaching Sessions API
 * GET /api/ai/teaching-sessions - List user's teaching sessions
 * POST /api/ai/teaching-sessions - Create a new teaching session
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createTeachingSession, getTeachingSessions } from '@/lib/ai/teaching-session';
import { TeachingSessionStatus, TeachingSessionType } from '@/lib/ai/types';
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
    const sessionType = searchParams.get('session_type') as TeachingSessionType | null;
    const status = searchParams.get('status') as TeachingSessionStatus | null;
    const lessonId = searchParams.get('lesson_id');
    const exerciseId = searchParams.get('exercise_id');
    const projectId = searchParams.get('project_id');
    const limit = parseInt(searchParams.get('limit') ?? '20', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    // Build query using Supabase directly for flexible filtering
    let query = supabase
      .from('teaching_sessions')
      .select('*')
      .eq('user_id', user.id)
      .order('last_activity_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (sessionType) {
      query = query.eq('session_type', sessionType);
    }
    if (status) {
      query = query.eq('status', status);
    }
    if (lessonId) {
      query = query.eq('lesson_id', lessonId);
    }
    if (exerciseId) {
      query = query.eq('exercise_id', exerciseId);
    }
    if (projectId) {
      query = query.eq('project_id', projectId);
    }

    const { data: sessions, error } = await query;

    if (error) {
      console.error('[Teaching Sessions API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch teaching sessions' }, { status: 500 });
    }

    return NextResponse.json({ sessions: sessions ?? [] });
  } catch (error) {
    console.error('[Teaching Sessions API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch teaching sessions' }, { status: 500 });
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
      conversationId,
      sessionType,
      lessonId,
      exerciseId,
      projectId,
      learningObjective,
      currentConcept
    } = body;

    // Validate required fields
    if (!conversationId) {
      return NextResponse.json({ error: 'conversationId is required' }, { status: 400 });
    }

    if (!sessionType) {
      return NextResponse.json({ error: 'sessionType is required' }, { status: 400 });
    }

    // Validate session type
    const validSessionTypes: TeachingSessionType[] = [
      'lesson_teaching', 'doubt_resolution', 'practice_guidance',
      'concept_explanation', 'review_session', 'project_guidance'
    ];
    if (!validSessionTypes.includes(sessionType)) {
      return NextResponse.json({ error: 'Invalid sessionType' }, { status: 400 });
    }

    // Verify conversation belongs to user
    const { data: conversation } = await supabase
      .from('ai_conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .single();

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found or access denied' }, { status: 404 });
    }

    const session = await createTeachingSession({
      userId: user.id,
      conversationId,
      sessionType,
      lessonId,
      exerciseId,
      projectId,
      learningObjective,
      currentConcept,
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error('[Teaching Sessions API] Error creating:', error);
    return NextResponse.json({ error: 'Failed to create teaching session' }, { status: 500 });
  }
}