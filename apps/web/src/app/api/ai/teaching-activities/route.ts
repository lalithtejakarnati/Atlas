/**
 * Phase 12: Teaching Activities API
 * GET /api/ai/teaching-activities - List activities for a session
 * POST /api/ai/teaching-activities - Record a new teaching activity
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getTeachingSession, getTeachingActivities, getActivitiesByType, recordTeachingActivity } from '@/lib/ai/teaching-session';
import { TeachingActivityType } from '@/lib/ai/types';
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
    const sessionId = searchParams.get('session_id');
    const activityType = searchParams.get('activity_type') as TeachingActivityType | null;
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    if (!sessionId) {
      return NextResponse.json({ error: 'session_id is required' }, { status: 400 });
    }

    // Verify session belongs to user
    const session = await getTeachingSession(sessionId);

    if (!session) {
      return NextResponse.json({ error: 'Session not found or access denied' }, { status: 404 });
    }

    if (session.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let activities;
    if (activityType) {
      activities = await getActivitiesByType(sessionId, activityType);
    } else {
      activities = await getTeachingActivities(sessionId);
    }

    // Apply pagination
    const paginated = activities.slice(offset, offset + limit);

    return NextResponse.json({
      activities: paginated,
      total: activities.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error('[Teaching Activities API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch teaching activities' }, { status: 500 });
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
      sessionId,
      activityType,
      concept,
      explanation,
      visualArtifactId,
      exerciseId,
      codeDemonstrated,
      questionAsked,
      studentResponse,
      understood,
      studentFeedback,
      adaptationTriggered,
      adaptationType,
      metadata
    } = body;

    // Validate required fields
    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    if (!activityType) {
      return NextResponse.json({ error: 'activityType is required' }, { status: 400 });
    }

    // Validate activity type
    const validActivityTypes: TeachingActivityType[] = [
      'introduce_concept', 'explain_fundamentals', 'break_down_topic', 'give_example',
      'use_analogy', 'demonstrate_code', 'ask_question', 'check_understanding',
      'give_hint', 'explain_mistake', 'guide_debugging', 'provide_exercise',
      'guide_project', 'revisit_prerequisite', 'summarize', 'transition',
      'handle_doubt', 'adapt_approach'
    ];
    if (!validActivityTypes.includes(activityType)) {
      return NextResponse.json({ error: 'Invalid activityType' }, { status: 400 });
    }

    // Verify session belongs to user
    const session = await getTeachingSession(sessionId);

    if (!session) {
      return NextResponse.json({ error: 'Session not found or access denied' }, { status: 404 });
    }

    if (session.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Validate feedback if provided
    const validFeedback = ['helpful', 'confusing', 'too_fast', 'too_slow', 'just_right'];
    if (studentFeedback && !validFeedback.includes(studentFeedback)) {
      return NextResponse.json({ error: 'Invalid studentFeedback' }, { status: 400 });
    }

    // Validate adaptation type if provided
    const validAdaptationTypes = ['slowed_down', 'added_example', 'changed_analogy', 'simplified', 'deepened'];
    if (adaptationType && !validAdaptationTypes.includes(adaptationType)) {
      return NextResponse.json({ error: 'Invalid adaptationType' }, { status: 400 });
    }

    const activity = await recordTeachingActivity({
      sessionId,
      userId: user.id,
      activityType,
      concept,
      explanation,
      visualArtifactId,
      exerciseId,
      codeDemonstrated,
      questionAsked,
      studentResponse,
      understood,
      studentFeedback,
      adaptationTriggered: adaptationTriggered ?? false,
      adaptationType,
      metadata,
    });

    return NextResponse.json({ activity }, { status: 201 });
  } catch (error) {
    console.error('[Teaching Activities API] Error creating:', error);
    return NextResponse.json({ error: 'Failed to create teaching activity' }, { status: 500 });
  }
}