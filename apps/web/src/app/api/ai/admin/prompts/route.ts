/**
 * Phase 9: AI Admin Prompts API
 * GET /api/ai/admin/prompts - List all prompt versions (admin only)
 * POST /api/ai/admin/prompts - Create new prompt version (admin only)
 * PATCH /api/ai/admin/prompts - Update prompt (admin only)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

async function verifyAdmin(supabase: Awaited<ReturnType<typeof createServerClient>>) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Unauthorized', status: 401 };

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!profile || !['admin'].includes(profile.role)) {
    return { error: 'Forbidden: Admin access required', status: 403 };
  }

  return { user, profile };
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const auth = await verifyAdmin(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const name = searchParams.get('name');
    const activeOnly = searchParams.get('active') === 'true';

    let query = supabase
      .from('ai_prompt_versions')
      .select('*')
      .order('name', { ascending: true })
      .order('version', { ascending: false });

    if (name) {
      query = query.eq('name', name);
    }
    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data: prompts, error } = await query;

    if (error) {
      console.error('[Admin Prompts] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch prompts' }, { status: 500 });
    }

    return NextResponse.json({ prompts: prompts ?? [] });
  } catch (error) {
    console.error('[Admin Prompts] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const auth = await verifyAdmin(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { name, version, system_prompt, template, variables, is_active } = body;

    if (!name || !system_prompt || !template) {
      return NextResponse.json({ error: 'Name, system_prompt, and template are required' }, { status: 400 });
    }

    // Determine version
    let newVersion = version;
    if (!newVersion) {
      const { data: latest } = await supabase
        .from('ai_prompt_versions')
        .select('version')
        .eq('name', name)
        .order('version', { ascending: false })
        .limit(1)
        .single();
      newVersion = (latest?.version ?? 0) + 1;
    }

    // If setting as active, deactivate other versions
    if (is_active) {
      await supabase
        .from('ai_prompt_versions')
        .update({ is_active: false })
        .eq('name', name);
    }

    const { data: prompt, error } = await supabase
      .from('ai_prompt_versions')
      .insert({
        name,
        version: newVersion,
        system_prompt,
        template,
        variables: variables ?? [],
        is_active: is_active ?? false,
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (error) {
      console.error('[Admin Prompts] Error creating:', error);
      return NextResponse.json({ error: 'Failed to create prompt' }, { status: 500 });
    }

    return NextResponse.json({ prompt }, { status: 201 });
  } catch (error) {
    console.error('[Admin Prompts] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const auth = await verifyAdmin(supabase);
    if ('error' in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await request.json();
    const { id, name, version, system_prompt, template, variables, is_active } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID is required' }, { status: 400 });
    }

    // If setting as active, deactivate other versions of same name
    if (is_active && name) {
      await supabase
        .from('ai_prompt_versions')
        .update({ is_active: false })
        .eq('name', name)
        .neq('id', id);
    }

    const updates: Record<string, unknown> = {};
    if (name) updates.name = name;
    if (version !== undefined) updates.version = version;
    if (system_prompt) updates.system_prompt = system_prompt;
    if (template) updates.template = template;
    if (variables) updates.variables = variables;
    if (is_active !== undefined) updates.is_active = is_active;

    const { data: prompt, error } = await supabase
      .from('ai_prompt_versions')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('[Admin Prompts] Error updating:', error);
      return NextResponse.json({ error: 'Failed to update prompt' }, { status: 500 });
    }

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt not found' }, { status: 404 });
    }

    return NextResponse.json({ prompt });
  } catch (error) {
    console.error('[Admin Prompts] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}