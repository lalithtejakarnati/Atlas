/**
 * Phase 8: Projects & Portfolio
 * PATCH /api/portfolio/visibility - Update portfolio visibility
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { visibility } = body;

    if (!visibility || !['private', 'public', 'unlisted'].includes(visibility)) {
      return NextResponse.json({ error: 'Invalid visibility value' }, { status: 400 });
    }

    // Update learning preferences
    const { data: preferences, error } = await supabase
      .from('learning_preferences')
      .upsert({
        user_id: user.id,
        portfolio_visibility: visibility,
      })
      .select()
      .single();

    if (error) {
      console.error('Error updating portfolio visibility:', error);
      return NextResponse.json({ error: 'Failed to update visibility' }, { status: 500 });
    }

    return NextResponse.json({
      portfolioVisibility: preferences.portfolio_visibility,
    });
  } catch (error) {
    console.error('PATCH /api/portfolio/visibility error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}