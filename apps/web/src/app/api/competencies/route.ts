/**
 * Phase 7: Assessment & Competency Tracking
 * GET /api/competencies - List competencies
 * POST /api/competencies - Create competency (admin)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/lib/server/supabase-admin';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const domainSlug = searchParams.get('domain_slug');
    const level = searchParams.get('level');
    const limit = parseInt(searchParams.get('limit') || '100');
    const offset = parseInt(searchParams.get('offset') || '0');

    let query = supabase
      .from('competencies')
      .select(`
        *,
        domains(name)
      `)
      .order('code')
      .range(offset, offset + limit - 1);

    if (domainSlug) query = query.eq('domain_slug', domainSlug);
    if (level) query = query.eq('level', level);

    const { data: competencies, error, count } = await query;

    if (error) {
      console.error('Error fetching competencies:', error);
      return NextResponse.json({ error: 'Failed to fetch competencies' }, { status: 500 });
    }

    return NextResponse.json({
      competencies: competencies || [],
      total: count || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Competencies GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (profile?.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden - Admin required' }, { status: 403 });
    }

    const body = await request.json();
    const { domain_slug, code, name, description, level = 'beginner' } = body;

    if (!domain_slug || !code || !name) {
      return NextResponse.json({ error: 'domain_slug, code, and name are required' }, { status: 400 });
    }

    const adminClient = await createAdminClient();
    const { data: competency, error } = await adminClient
      .from('competencies')
      .insert({
        domain_slug,
        code,
        name,
        description,
        level,
      })
      .select()
      .single();

    if (error) {
      console.error('Error creating competency:', error);
      if (error.code === '23505') {
        return NextResponse.json({ error: 'Competency code already exists' }, { status: 409 });
      }
      return NextResponse.json({ error: 'Failed to create competency' }, { status: 500 });
    }

    return NextResponse.json({ competency }, { status: 201 });
  } catch (error) {
    console.error('Competencies POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}