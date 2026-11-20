/**
 * Phase 7: Assessment & Competency Tracking
 * POST /api/assessments/[id]/attempts - Start new attempt
 * GET /api/assessments/[id]/attempts - List user's attempts
 */

import { createServerClient } from '@/lib/server/supabase-server';
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createAssessmentEngine } from '@/lib/assessment/engine';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(cookieStore);
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const engine = createAssessmentEngine(supabase, user.id);

    // Check if user can start attempt
    const canStart = await engine.canStartAttempt(id);
    if (!canStart.allowed) {
      return NextResponse.json({ error: canStart.reason }, { status: 400 });
    }

    // Start attempt
    const result = await engine.startAttempt(id);

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error('Start attempt error:', error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = createServerClient(cookieStore);
    const { id } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const engine = createAssessmentEngine(supabase, user.id);
    const attempts = await engine.getAttemptHistory(id);

    return NextResponse.json({ attempts });
  } catch (error) {
    console.error('Get attempts error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}