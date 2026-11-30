/**
 * Phase 9: AI Recommendations API
 * GET /api/ai/recommendations - Get user's pending recommendations
 * POST /api/ai/recommendations - Generate new recommendations
 * PATCH /api/ai/recommendations/[id] - Update recommendation status (accept/dismiss)
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createAIService } from '@/lib/ai/service';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') ?? 'pending';
    const type = searchParams.get('type');
    const limit = parseInt(searchParams.get('limit') ?? '10', 10);

    let query = supabase
      .from('ai_recommendations')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', status)
      .order('priority', { ascending: false })
      .limit(limit);

    if (type) {
      query = query.eq('type', type);
    }

    // Filter out expired recommendations
    query = query.or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`);

    const { data: recommendations, error } = await query;

    if (error) {
      console.error('[AI Recommendations] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch recommendations' }, { status: 500 });
    }

    return NextResponse.json({ recommendations: recommendations ?? [] });
  } catch (error) {
    console.error('[AI Recommendations] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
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
    const { context_type, context_id } = body;

    if (!context_type || !['lesson', 'exercise', 'project', 'general'].includes(context_type)) {
      return NextResponse.json({ error: 'Invalid context_type' }, { status: 400 });
    }

    if (context_type !== 'general' && !context_id) {
      return NextResponse.json({ error: 'Context ID is required' }, { status: 400 });
    }

    // Verify access if context_id provided
    if (context_id) {
      const hasAccess = await verifyContextAccess(supabase, user.id, context_type, context_id);
      if (!hasAccess) {
        return NextResponse.json({ error: 'Access denied to this context' }, { status: 403 });
      }
    }

    const service = await createAIService(user.id);

    const response = await service.getRecommendations({
      contextType: context_type,
      contextId: context_id ?? '',
    });

    // Parse recommendations from AI response
    // In production, the AI would return structured JSON
    // For now, create a single recommendation from the response
    const recommendation = await createRecommendationFromResponse(
      supabase,
      user.id,
      response.content,
      context_type,
      context_id
    );

    return NextResponse.json({ recommendation }, { status: 201 });
  } catch (error) {
    console.error('[AI Recommendations] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status } = body;

    if (!status || !['accepted', 'dismissed'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    const updateData: { status: string; accepted_at?: string; dismissed_at?: string } = { status };
    if (status === 'accepted') {
      updateData.accepted_at = new Date().toISOString();
    } else {
      updateData.dismissed_at = new Date().toISOString();
    }

    const { data: recommendation, error } = await supabase
      .from('ai_recommendations')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      console.error('[AI Recommendations] Error updating:', error);
      return NextResponse.json({ error: 'Failed to update recommendation' }, { status: 500 });
    }

    if (!recommendation) {
      return NextResponse.json({ error: 'Recommendation not found' }, { status: 404 });
    }

    return NextResponse.json({ recommendation });
  } catch (error) {
    console.error('[AI Recommendations] Unexpected error:', error);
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
      return true; // general context
  }
}

async function createRecommendationFromResponse(
  supabase: any,
  userId: string,
  aiResponse: string,
  contextType: string,
  contextId: string | null
) {
  // In production, parse structured JSON from AI response
  // For now, create a generic recommendation
  const { data, error } = await supabase
    .from('ai_recommendations')
    .insert({
      user_id: userId,
      type: 'next_lesson',
      title: 'Continue Learning',
      description: aiResponse.slice(0, 500),
      reason: 'Based on your current progress',
      priority: 1,
      action_url: contextId ? `/learning/${contextType}/${contextId}` : '/dashboard',
      payload: { contextType, contextId },
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
    })
    .select()
    .single();

  if (error) {
    console.error('[AI Recommendations] Error creating:', error);
    throw new Error('Failed to create recommendation');
  }

  return data;
}