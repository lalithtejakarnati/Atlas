/**
 * Phase 12: Learner Memory Individual API
 * GET /api/ai/learner-memory/[id] - Get a specific memory
 * PATCH /api/ai/learner-memory/[id] - Update a memory
 * DELETE /api/ai/learner-memory/[id] - Delete/supersede a memory
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { getMemory, updateMemory, deleteMemory } from '@/lib/ai/learner-memory';
import { MemoryConfidence } from '@/lib/ai/types';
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
    const memory = await getMemory(id);

    if (!memory) {
      return NextResponse.json({ error: 'Memory not found' }, { status: 404 });
    }

    // Verify ownership
    if (memory.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    return NextResponse.json({ memory });
  } catch (error) {
    console.error('[Learner Memory API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch learner memory' }, { status: 500 });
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
    const { confidence, value, verifiedByStudent, contradictedBy, supersededBy, expiresAt } = body;

    const existing = await getMemory(id);

    if (!existing) {
      return NextResponse.json({ error: 'Memory not found' }, { status: 404 });
    }

    // Verify ownership
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Validate confidence if provided
    const validConfidences: MemoryConfidence[] = ['low', 'medium', 'high', 'verified'];
    if (confidence && !validConfidences.includes(confidence)) {
      return NextResponse.json({ error: 'Invalid confidence' }, { status: 400 });
    }

    // Handle supersede separately
    if (supersededBy) {
      await supabase
        .from('learner_memory')
        .update({ superseded_by: supersededBy })
        .eq('id', id);
      const memory = await getMemory(id);
      return NextResponse.json({ memory });
    }

    const memory = await updateMemory(id, {
      confidence,
      value,
      verifiedByStudent,
      contradictedBy,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });

    return NextResponse.json({ memory });
  } catch (error) {
    console.error('[Learner Memory API] Error updating:', error);
    return NextResponse.json({ error: 'Failed to update learner memory' }, { status: 500 });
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
    const { searchParams } = new URL(request.url);
    const supersededBy = searchParams.get('superseded_by');

    const existing = await getMemory(id);

    if (!existing) {
      return NextResponse.json({ error: 'Memory not found' }, { status: 404 });
    }

    // Verify ownership
    if (existing.userId !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (supersededBy) {
      // Supersede with another existing memory - just update the link
      await supabase
        .from('learner_memory')
        .update({ superseded_by: supersededBy })
        .eq('id', id);
    } else {
      // Hard delete
      await deleteMemory(id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Learner Memory API] Error deleting:', error);
    return NextResponse.json({ error: 'Failed to delete learner memory' }, { status: 500 });
  }
}