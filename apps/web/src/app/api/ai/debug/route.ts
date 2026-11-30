/**
 * Phase 9: AI Debug Assistant API
 * POST /api/ai/debug - Get debugging help for code
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAIService } from '@/lib/ai/service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { code, error, expected, context_type, context_id } = body;

    if (!code || typeof code !== 'string') {
      return NextResponse.json({ error: 'Code is required' }, { status: 400 });
    }

    if (!error || typeof error !== 'string') {
      return NextResponse.json({ error: 'Error description is required' }, { status: 400 });
    }

    if (!expected || typeof expected !== 'string') {
      return NextResponse.json({ error: 'Expected behavior is required' }, { status: 400 });
    }

    if (!context_type || !['lesson', 'exercise', 'project'].includes(context_type)) {
      return NextResponse.json({ error: 'Invalid context_type' }, { status: 400 });
    }

    if (!context_id) {
      return NextResponse.json({ error: 'Context ID is required' }, { status: 400 });
    }

    // Verify user has access to this context
    const hasAccess = await verifyContextAccess(supabase, user.id, context_type, context_id);
    if (!hasAccess) {
      return NextResponse.json({ error: 'Access denied to this context' }, { status: 403 });
    }

    const service = await createAIService(user.id);

    const response = await service.getDebugHelp({
      code,
      error,
      expected,
      contextType: context_type,
      contextId: context_id,
    });

    return NextResponse.json({
      debugHelp: response.content,
      usage: response.usage,
    });
  } catch (error) {
    console.error('[AI Debug] Unexpected error:', error);
    if (error instanceof Error && error.message.includes('assessment')) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function verifyContextAccess(
  supabase: any,
  userId: string,
  contextType: string,
  contextId: string
): Promise<boolean> {
  switch (contextType) {
    case 'lesson': {
      const { data } = await supabase
        .from('lessons')
        .select('id')
        .eq('id', contextId)
        .single();
      return !!data;
    }
    case 'exercise': {
      const { data } = await supabase
        .from('exercises')
        .select('id')
        .eq('id', contextId)
        .single();
      return !!data;
    }
    case 'project': {
      const { data } = await supabase
        .from('projects')
        .select('id')
        .eq('id', contextId)
        .eq('is_published', true)
        .single();
      return !!data;
    }
    default:
      return false;
  }
}