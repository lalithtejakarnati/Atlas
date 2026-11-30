/**
 * Phase 17: GDPR Data Deletion API
 * POST /api/compliance/delete - Request account deletion
 * GET /api/compliance/delete - Get deletion request status
 * POST /api/compliance/delete/confirm - Confirm deletion request
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createDeletionRequest, confirmDeletionRequest, processDeletionRequest } from '@/lib/compliance/gdpr';
import { rateLimit, apiLimiter } from '@/lib/security';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const rateLimitResult = await rateLimit(request, apiLimiter);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Too many requests', retryAfter: rateLimitResult.retryAfter },
      { status: 429, headers: { 'Retry-After': String(rateLimitResult.retryAfter || 60) } }
    );
  }

  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const reason = body.reason;

    // Check for existing pending request
    const { data: existingRequest } = await supabase
      .from('deletion_requests')
      .select('id, status')
      .eq('user_id', user.id)
      .in('status', ['pending', 'processing'])
      .single();

    if (existingRequest) {
      return NextResponse.json(
        { error: 'Deletion request already in progress', requestId: existingRequest.id },
        { status: 409 }
      );
    }

    // Create deletion request
    const deletionRequest = await createDeletionRequest(user.id, reason);

    return NextResponse.json(
      {
        message: 'Deletion request created. Please confirm via email or the confirmation endpoint.',
        requestId: deletionRequest.id,
        status: deletionRequest.status,
        // In production, send confirmation email here
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('Deletion request error:', error);
    return NextResponse.json(
      { error: 'Failed to create deletion request' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const rateLimitResult = await rateLimit(request, apiLimiter);
  if (!rateLimitResult.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get('requestId');

    if (requestId) {
      const { data: deletionRequest, error } = await supabase
        .from('deletion_requests')
        .select('*')
        .eq('id', requestId)
        .eq('user_id', user.id)
        .single();

      if (error || !deletionRequest) {
        return NextResponse.json({ error: 'Request not found' }, { status: 404 });
      }

      return NextResponse.json(deletionRequest);
    }

    const { data: requests, error } = await supabase
      .from('deletion_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('requested_at', { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch requests' }, { status: 500 });
    }

    return NextResponse.json({ requests: requests || [] });
  } catch (error) {
    console.error('Deletion status error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch deletion status' },
      { status: 500 }
    );
  }
}