/**
 * Phase 12: Visual Learning Artifacts API
 * GET /api/ai/visual-artifacts - List user's visual artifacts
 * POST /api/ai/visual-artifacts - Create a new visual artifact
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createVisualArtifact, getVisualArtifactsForSession } from '@/lib/ai/teaching-session';
import { VisualArtifactType, VisualRenderFormat } from '@/lib/ai/types';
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
    const sessionId = searchParams.get('session_id');
    const artifactType = searchParams.get('artifact_type') as VisualArtifactType | null;
    const renderFormat = searchParams.get('render_format') as VisualRenderFormat | null;
    const limit = parseInt(searchParams.get('limit') ?? '20', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('visual_learning_artifacts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (sessionId) {
      query = query.eq('session_id', sessionId);
    }
    if (artifactType) {
      query = query.eq('artifact_type', artifactType);
    }
    if (renderFormat) {
      query = query.eq('render_format', renderFormat);
    }

    const { data: artifacts, error } = await query;

    if (error) {
      console.error('[Visual Artifacts API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch visual artifacts' }, { status: 500 });
    }

    return NextResponse.json({ artifacts: artifacts ?? [] });
  } catch (error) {
    console.error('[Visual Artifacts API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch visual artifacts' }, { status: 500 });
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
    const {
      sessionId,
      activityId,
      artifactType,
      renderFormat,
      title,
      description,
      sourceCode,
      config
    } = body;

    // Validate required fields
    if (!artifactType) {
      return NextResponse.json({ error: 'artifactType is required' }, { status: 400 });
    }
    if (!renderFormat) {
      return NextResponse.json({ error: 'renderFormat is required' }, { status: 400 });
    }
    if (!title) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 });
    }
    if (!sourceCode) {
      return NextResponse.json({ error: 'sourceCode is required' }, { status: 400 });
    }

    // Validate artifact type
    const validArtifactTypes: VisualArtifactType[] = [
      'flowchart', 'architecture_diagram', 'data_structure', 'algorithm_visualization',
      'process_diagram', 'network_diagram', 'database_relationship', 'execution_flow',
      'state_transition', 'interactive_simulation', 'code_execution_animation', 'animated_demo'
    ];
    if (!validArtifactTypes.includes(artifactType)) {
      return NextResponse.json({ error: 'Invalid artifactType' }, { status: 400 });
    }

    // Validate render format
    const validRenderFormats: VisualRenderFormat[] = [
      'mermaid', 'svg', 'react_flow', 'katex', 'monaco', 'pyodide', 'pglite', 'custom_js'
    ];
    if (!validRenderFormats.includes(renderFormat)) {
      return NextResponse.json({ error: 'Invalid renderFormat' }, { status: 400 });
    }

    // Verify session belongs to user if provided
    if (sessionId) {
      const { data: session } = await supabase
        .from('teaching_sessions')
        .select('id')
        .eq('id', sessionId)
        .eq('user_id', user.id)
        .single();

      if (!session) {
        return NextResponse.json({ error: 'Session not found or access denied' }, { status: 404 });
      }
    }

    // Verify activity belongs to user if provided
    if (activityId) {
      const { data: activity } = await supabase
        .from('teaching_activities')
        .select('id')
        .eq('id', activityId)
        .eq('user_id', user.id)
        .single();

      if (!activity) {
        return NextResponse.json({ error: 'Activity not found or access denied' }, { status: 404 });
      }
    }

    const artifact = await createVisualArtifact({
      userId: user.id,
      sessionId,
      activityId,
      artifactType,
      renderFormat,
      title,
      description,
      sourceCode,
      config: config ?? {},
    });

    return NextResponse.json({ artifact }, { status: 201 });
  } catch (error) {
    console.error('[Visual Artifacts API] Error creating:', error);
    return NextResponse.json({ error: 'Failed to create visual artifact' }, { status: 500 });
  }
}