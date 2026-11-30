// Exercise State API route for Phase 4
// This file will be called by:
// - apps/web/src/components/coding-exercise/CodingExercise.tsx (fetchState function line ~90, saveState function line ~115)
// No existing file serves this purpose - new Phase 4 API route
// Data schemas: reads/writes exercise_state table (created in migration 20261114051748_add_coding_exercises.sql)
// User instruction: "Create API routes for exercise state CRUD. Implement appropriate RLS for learner exercise state."

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createSupabaseServerClientForHandler } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createSupabaseServerClientForHandler(cookieStore);

    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const challengeId = searchParams.get('challenge_id');

    if (!challengeId) {
      return NextResponse.json({ error: 'challenge_id required' }, { status: 400 });
    }

    // Fetch exercise state (RLS ensures user only sees their own)
    const { data: state, error } = await supabase
      .from('exercise_state')
      .select('*')
      .eq('challenge_id', challengeId)
      .eq('user_id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      return NextResponse.json({ error: 'Failed to fetch exercise state' }, { status: 500 });
    }

    return NextResponse.json({ state: state || null });
  } catch (error) {
    console.error('Exercise state GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createSupabaseServerClientForHandler(cookieStore);

    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { challenge_id, source_code, solved, last_execution_status, last_execution_output, last_execution_error } = body;

    if (!challenge_id) {
      return NextResponse.json({ error: 'challenge_id required' }, { status: 400 });
    }

    // Upsert exercise state (RLS ensures user can only modify their own)
    const now = new Date().toISOString();
    const { data: state, error } = await supabase
      .from('exercise_state')
      .upsert({
        user_id: user.id,
        challenge_id,
        source_code: source_code || '',
        solved: solved ?? false,
        last_execution_status: last_execution_status || 'not_run',
        last_execution_output: last_execution_output || '',
        last_execution_error: last_execution_error || '',
        updated_at: now,
      }, {
        onConflict: 'user_id,challenge_id',
      })
      .select()
      .single();

    if (error) {
      console.error('Exercise state upsert error:', error);
      return NextResponse.json({ error: 'Failed to save exercise state' }, { status: 500 });
    }

    return NextResponse.json({ state });
  } catch (error) {
    console.error('Exercise state POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}