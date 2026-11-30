/**
 * Phase 7: Assessment & Competency Tracking
 * PATCH /api/assessments/[id]/attempts/[attemptId]/answers - Save answer
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAssessmentEngine } from '@/lib/assessment/engine';
import { createServerClient } from '@/lib/server/supabase-server';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attemptId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { attemptId } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { question_id, answer } = body;

    if (!question_id || answer === undefined) {
      return NextResponse.json({ error: 'question_id and answer are required' }, { status: 400 });
    }

    const engine = createAssessmentEngine(supabase, user.id);
    const result = await engine.saveAnswer(attemptId, question_id, answer);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Save answer error:', error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}