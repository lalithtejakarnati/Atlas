import { NextRequest, NextResponse } from 'next/server';

import { createSupabaseServerClient } from '@/lib/server/supabase-server';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Check admin role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data: cohorts } = await supabase
    .from('pilot_cohorts')
    .select(`
      *,
      participants:pilot_participants(count),
      created_by_profile:profiles!pilot_cohorts_created_by_fkey(display_name, email)
    `)
    .order('created_at', { ascending: false });

  return NextResponse.json({ cohorts: cohorts || [] });
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Database not configured' }, { status: 503 });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Check admin role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { name, description, start_date, end_date, status = 'draft' } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Cohort name is required' }, { status: 400 });
    }

    const { data: cohort, error } = await supabase
      .from('pilot_cohorts')
      .insert({
        name: name.trim(),
        description: description?.trim() || null,
        start_date: start_date || null,
        end_date: end_date || null,
        status,
        created_by: user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ cohort }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
}