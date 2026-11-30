/**
 * Phase 13: Visual Artifact Templates Discovery API
 * GET /api/ai/visual-templates - List available visual artifact templates
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { VisualArtifactType, VisualRenderFormat } from '@/lib/ai/types';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    // Templates are publicly readable, but we still check auth for rate limiting context
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const artifactType = searchParams.get('artifact_type') as VisualArtifactType | null;
    const renderFormat = searchParams.get('render_format') as VisualRenderFormat | null;
    const subjectDomain = searchParams.get('subject_domain');
    const concept = searchParams.get('concept');
    const builtInOnly = searchParams.get('built_in_only') === 'true';
    const limit = parseInt(searchParams.get('limit') ?? '50', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    let query = supabase
      .from('visual_artifact_templates')
      .select('*')
      .order('name', { ascending: true })
      .range(offset, offset + limit - 1);

    if (artifactType) {
      query = query.eq('artifact_type', artifactType);
    }
    if (renderFormat) {
      query = query.eq('render_format', renderFormat);
    }
    if (subjectDomain) {
      query = query.contains('subject_domains', [subjectDomain]);
    }
    if (concept) {
      query = query.contains('concepts', [concept]);
    }
    if (builtInOnly) {
      query = query.eq('is_built_in', true);
    }

    const { data: templates, error } = await query;

    if (error) {
      console.error('[Visual Templates API] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch visual templates' }, { status: 500 });
    }

    return NextResponse.json({ templates: templates ?? [] });
  } catch (error) {
    console.error('[Visual Templates API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch visual templates' }, { status: 500 });
  }
}