/**
 * Phase 12: Visual Artifact Individual API
 * GET /api/ai/visual-artifacts/[id] - Get a specific artifact
 * PATCH /api/ai/visual-artifacts/[id] - Update artifact (increment view count, validate)
 * DELETE /api/ai/visual-artifacts/[id] - Delete artifact
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getVisualArtifact, updateVisualArtifactValidation, incrementVisualArtifactView, deleteVisualArtifact } from '@/lib/ai/teaching-session';
import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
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
    const artifact = await getVisualArtifact(id);

    if (!artifact) {
      return NextResponse.json({ error: 'Artifact not found' }, { status: 404 });
    }

    // Verify ownership
    if (artifact.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Increment view count
    await incrementVisualArtifactView(id);

    return NextResponse.json({ artifact });
  } catch (error) {
    console.error('[Visual Artifact API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch visual artifact' }, { status: 500 });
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
    const { validate, config, title, description } = body;

    // We need to fetch from database directly to verify ownership
    const { data: existing } = await supabase
      .from('visual_learning_artifacts')
      .select('*')
      .eq('id', id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Artifact not found' }, { status: 404 });
    }

    // Verify ownership
    if (existing.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (validate === true) {
      const result = await updateVisualArtifactValidation(id, true);
      const artifact = await getVisualArtifact(id);
      return NextResponse.json({ artifact, validation: result });
    } else {
      // Update artifact
      const { data: artifact, error } = await supabase
        .from('visual_learning_artifacts')
        .update({
          config: config ?? existing.config,
          title: title ?? existing.title,
          description: description ?? existing.description,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to update visual artifact: ${error.message}`);
      }

      return NextResponse.json({ artifact });
    }
  } catch (error) {
    console.error('[Visual Artifact API] Error updating:', error);
    return NextResponse.json({ error: 'Failed to update visual artifact' }, { status: 500 });
  }
}

export async function DELETE(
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

    // Verify ownership
    const { data: existing } = await supabase
      .from('visual_learning_artifacts')
      .select('user_id')
      .eq('id', id)
      .single();

    if (!existing) {
      return NextResponse.json({ error: 'Artifact not found' }, { status: 404 });
    }

    if (existing.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await deleteVisualArtifact(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Visual Artifact API] Error deleting:', error);
    return NextResponse.json({ error: 'Failed to delete visual artifact' }, { status: 500 });
  }
}