/**
 * Phase 8: Projects & Portfolio
 * GET /api/learning-preferences - Get user learning preferences
 * PATCH /api/learning-preferences - Update user learning preferences
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: preferences, error } = await supabase
      .from('learning_preferences')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error fetching learning preferences:', error);
      return NextResponse.json({ error: 'Failed to fetch preferences' }, { status: 500 });
    }

    // Return defaults if not found
    const prefs = preferences || {
      user_id: user.id,
      preferred_format: 'mixed',
      session_length: 30,
      learning_pace: 'moderate',
      difficulty: 'beginner',
      reminder_frequency: 24,
      challenge_frequency: 48,
      portfolio_visibility: 'private',
    };

    return NextResponse.json({
      preferences: {
        userId: prefs.user_id,
        preferredFormat: prefs.preferred_format,
        sessionLength: prefs.session_length,
        learningPace: prefs.learning_pace,
        difficulty: prefs.difficulty,
        reminderFrequency: prefs.reminder_frequency,
        challengeFrequency: prefs.challenge_frequency,
        portfolioVisibility: prefs.portfolio_visibility,
      }
    });
  } catch (error) {
    console.error('GET /api/learning-preferences error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const {
      preferredFormat,
      sessionLength,
      learningPace,
      difficulty,
      reminderFrequency,
      challengeFrequency,
      portfolioVisibility
    } = body;

    const updates: Record<string, any> = {};
    if (preferredFormat !== undefined) updates.preferred_format = preferredFormat;
    if (sessionLength !== undefined) updates.session_length = sessionLength;
    if (learningPace !== undefined) updates.learning_pace = learningPace;
    if (difficulty !== undefined) updates.difficulty = difficulty;
    if (reminderFrequency !== undefined) updates.reminder_frequency = reminderFrequency;
    if (challengeFrequency !== undefined) updates.challenge_frequency = challengeFrequency;
    if (portfolioVisibility !== undefined) updates.portfolio_visibility = portfolioVisibility;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }

    // Upsert preferences
    const { data: preferences, error } = await supabase
      .from('learning_preferences')
      .upsert({
        user_id: user.id,
        ...updates,
      })
      .select()
      .single();

    if (error) {
      console.error('Error updating learning preferences:', error);
      return NextResponse.json({ error: 'Failed to update preferences' }, { status: 500 });
    }

    return NextResponse.json({
      preferences: {
        userId: preferences.user_id,
        preferredFormat: preferences.preferred_format,
        sessionLength: preferences.session_length,
        learningPace: preferences.learning_pace,
        difficulty: preferences.difficulty,
        reminderFrequency: preferences.reminder_frequency,
        challengeFrequency: preferences.challenge_frequency,
        portfolioVisibility: preferences.portfolio_visibility,
      }
    });
  } catch (error) {
    console.error('PATCH /api/learning-preferences error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}