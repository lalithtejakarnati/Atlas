/**
 * Phase 12: Teaching Session Individual API
 * GET /api/ai/teaching-sessions/[id] - Get a specific session
 * PATCH /api/ai/teaching-sessions/[id] - Update session (pause, resume, complete)
 * DELETE /api/ai/teaching-sessions/[id] - Abandon session
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { completeTeachingSession, getTeachingActivities, getTeachingSession, getVisualArtifactsForSession, pauseTeachingSession, resumeTeachingSession, updateTeachingSession } from '@/lib/ai/teaching-session';
import { TeachingSessionStatus } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const session = await getTeachingSession(id);

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Verify ownership
    if (session.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Also fetch related activities and artifacts
    const [activities, artifacts] = await Promise.all([
      getTeachingActivities(id),
      getVisualArtifactsForSession(id),
    ]);

    return NextResponse.json({
      session,
      activities,
      visualArtifacts: artifacts,
    });
  } catch (error) {
    console.error('[Teaching Session API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch teaching session' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, currentConcept, conceptsCovered, difficultyAdjustment, paceAdjustment, metadata } = body;

    const existing = await getTeachingSession(id);

    if (!existing) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Verify ownership
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    let session;

    if (status) {
      // Validate status
      const validStatuses: TeachingSessionStatus[] = ['active', 'paused', 'completed', 'abandoned'];
      if (!validStatuses.includes(status)) {
        return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
      }

      switch (status) {
        case 'paused':
          session = await pauseTeachingSession(id);
          break;
        case 'completed':
          session = await completeTeachingSession(id);
          break;
        case 'active':
          session = await resumeTeachingSession(user.id, existing.conversationId);
          break;
        case 'abandoned':
          // For abandoned, use updateTeachingSession
          session = await updateTeachingSession(id, { status: 'abandoned' });
          break;
      }
    } else {
      // General update
      session = await updateTeachingSession(id, {
        currentConcept,
        conceptsCovered,
        difficultyAdjustment,
        paceAdjustment,
        metadata,
      });
    }

    return NextResponse.json({ session });
  } catch (error) {
    console.error('[Teaching Session API] Error updating:', error);
    return NextResponse.json({ error: 'Failed to update teaching session' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const existing = await getTeachingSession(id);

    if (!existing) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    // Verify ownership
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await updateTeachingSession(id, { status: 'abandoned' });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Teaching Session API] Error abandoning:', error);
    return NextResponse.json({ error: 'Failed to abandon teaching session' }, { status: 500 });
  }
}