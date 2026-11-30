/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/assessments/[id]/attempts/[attemptId] - Get attempt details
 * PATCH /api/assessments/[id]/attempts/[attemptId]/answers - Save answer(s)
 * POST /api/assessments/[id]/attempts/[attemptId]/submit - Submit attempt
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAssessmentEngine } from '@/lib/assessment/engine';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attemptId: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { id, attemptId } = await params;

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const engine = createAssessmentEngine(supabase, user.id);
    const result = await engine.getResults(attemptId);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Get attempt results error:', error);
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}