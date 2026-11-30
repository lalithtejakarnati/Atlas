/**
 * Phase 12: Teacher Identity API
 * GET /api/ai/teacher-identity - Get user's teacher identity
 * POST /api/ai/teacher-identity - Create or update teacher identity
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getOrCreateTeacherIdentity, createTeacherIdentity, updateTeacherIdentity, getTeacherIdentity } from '@/lib/ai/teacher-identity';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const identity = await getTeacherIdentity(user.id);

    return NextResponse.json({ teacherIdentity: identity });
  } catch (error) {
    console.error('[Teacher Identity API] Error fetching:', error);
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json({ teacherIdentity: null }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to fetch teacher identity' }, { status: 500 });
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
    const { name, teachingPhilosophy, communicationStyle, explanationPreferences, teachingBehavior, supportedModalities, subjectDomains, personalization } = body;

    // Validate required fields
    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 });
    }

    const existing = await getTeacherIdentity(user.id);

    let identity;
    if (existing) {
      // Update existing identity
      identity = await updateTeacherIdentity(user.id, {
        name,
        teachingPhilosophy,
        communicationStyle,
        explanationPreferences,
        teachingBehavior,
        supportedModalities,
        subjectDomains,
        personalization,
      });
    } else {
      // Create new identity
      identity = await createTeacherIdentity(user.id, {
        name,
        teachingPhilosophy,
        communicationStyle,
        explanationPreferences,
        teachingBehavior,
        supportedModalities,
        subjectDomains,
        personalization,
      });
    }

    return NextResponse.json({ teacherIdentity: identity }, { status: existing ? 200 : 201 });
  } catch (error) {
    console.error('[Teacher Identity API] Error creating/updating:', error);
    return NextResponse.json({ error: 'Failed to create/update teacher identity' }, { status: 500 });
  }
}