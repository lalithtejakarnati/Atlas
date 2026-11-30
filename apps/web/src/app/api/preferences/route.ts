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

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: preferences, error: prefsError } = await supabase
      .from('learning_preferences')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (prefsError) {
      // If no preferences exist, return defaults
      if (prefsError.code === 'PGRST116') {
        return NextResponse.json({ preferences: null });
      }
      return NextResponse.json({ error: 'Failed to fetch preferences' }, { status: 500 });
    }

    return NextResponse.json({ preferences });
  } catch (error) {
    console.error('Preferences GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createSupabaseServerClientForHandler(cookieStore);

    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    // Only allow updating permitted fields
    const allowedFields = [
      'preferred_format',
      'session_length',
      'learning_pace',
      'difficulty',
      'reminder_frequency',
      'challenge_frequency',
      'portfolio_visibility',
    ];

    const updates: Record<string, any> = {};

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    // Validate field values
    if (updates.preferred_format && !['video', 'text', 'interactive', 'mixed'].includes(updates.preferred_format)) {
      return NextResponse.json({ error: 'Invalid preferred_format' }, { status: 400 });
    }
    if (updates.learning_pace && !['slow', 'moderate', 'fast'].includes(updates.learning_pace)) {
      return NextResponse.json({ error: 'Invalid learning_pace' }, { status: 400 });
    }
    if (updates.difficulty && !['beginner', 'intermediate', 'advanced'].includes(updates.difficulty)) {
      return NextResponse.json({ error: 'Invalid difficulty' }, { status: 400 });
    }
    if (updates.portfolio_visibility && !['private', 'public'].includes(updates.portfolio_visibility)) {
      return NextResponse.json({ error: 'Invalid portfolio_visibility' }, { status: 400 });
    }

    const { data: preferences, error: prefsError } = await supabase
      .from('learning_preferences')
      .upsert({ user_id: user.id, ...updates }, { onConflict: 'user_id' })
      .select()
      .single();

    if (prefsError) {
      return NextResponse.json({ error: 'Failed to update preferences' }, { status: 500 });
    }

    return NextResponse.json({ preferences });
  } catch (error) {
    console.error('Preferences PATCH error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}