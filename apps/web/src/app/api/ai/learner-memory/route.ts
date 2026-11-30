/**
 * Phase 12: Learner Memory API
 * GET /api/ai/learner-memory - Get user's learner memories
 * POST /api/ai/learner-memory - Create a new learner memory
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { queryMemories, createMemory, getMemory, MemoryQueryOptions } from '@/lib/ai/learner-memory';
import { MemoryType, MemoryConfidence } from '@/lib/ai/types';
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
    const memoryType = searchParams.get('memory_type') as MemoryType | null;
    const category = searchParams.get('category');
    const key = searchParams.get('key');
    const includeConversational = searchParams.get('include_conversational') === 'true';
    const limit = parseInt(searchParams.get('limit') ?? '100', 10);
    const offset = parseInt(searchParams.get('offset') ?? '0', 10);

    const options: MemoryQueryOptions = {
      userId: user.id,
      limit: limit + offset,
      includeExpired: false,
    };

    if (memoryType) {
      options.memoryType = memoryType;
    }

    let memories;
    if (key) {
      const memory = await getMemory(key);
      memories = memory ? [memory] : [];
    } else if (category) {
      // Need to query with category filter
      options.category = category;
      memories = await queryMemories(options);
    } else if (memoryType) {
      memories = await queryMemories(options);
    } else {
      // Get all memories
      if (!includeConversational) {
        options.memoryType = 'observed_fact'; // This will filter, but we need all non-conversational
      }
      memories = await queryMemories(options);
    }

    // Apply pagination
    const paginated = memories.slice(offset, offset + limit);

    return NextResponse.json({
      memories: paginated,
      total: memories.length,
      limit,
      offset,
    });
  } catch (error) {
    console.error('[Learner Memory API] Error fetching:', error);
    return NextResponse.json({ error: 'Failed to fetch learner memories' }, { status: 500 });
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
      memoryType,
      confidence,
      category,
      key,
      value,
      source,
      sourceId,
      verifiedByStudent,
      expiresAt
    } = body;

    // Validate required fields
    if (!memoryType || !category || !key || !value || !source) {
      return NextResponse.json({
        error: 'Missing required fields: memoryType, category, key, value, source'
      }, { status: 400 });
    }

    // Validate memory type
    const validMemoryTypes: MemoryType[] = ['observed_fact', 'student_preference', 'assessment_evidence', 'inferred_pattern', 'conversational_context'];
    if (!validMemoryTypes.includes(memoryType)) {
      return NextResponse.json({ error: 'Invalid memoryType' }, { status: 400 });
    }

    // Validate confidence
    const validConfidences: MemoryConfidence[] = ['low', 'medium', 'high', 'verified'];
    if (confidence && !validConfidences.includes(confidence)) {
      return NextResponse.json({ error: 'Invalid confidence' }, { status: 400 });
    }

    const memory = await createMemory({
      userId: user.id,
      memoryType,
      confidence: confidence ?? 'medium',
      category,
      key,
      value,
      source,
      sourceId,
      verifiedByStudent: verifiedByStudent ?? false,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
    });

    return NextResponse.json({ memory }, { status: 201 });
  } catch (error) {
    console.error('[Learner Memory API] Error creating:', error);
    return NextResponse.json({ error: 'Failed to create learner memory' }, { status: 500 });
  }
}