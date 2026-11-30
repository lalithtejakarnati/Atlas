/**
 * Phase 17: GDPR Deletion Confirmation
 * POST /api/compliance/delete/confirm - Confirm deletion request
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { confirmDeletionRequest, processDeletionRequest } from '@/lib/compliance/gdpr';
import { rateLimit, apiLimiter } from '@/lib/security';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const rateLimitResult = await rateLimit(request, apiLimiter);
  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429 }
    );
  }

  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { requestId, password } = body;

    if (!requestId) {
      return NextResponse.json({ error: 'Request ID required' }, { status: 400 });
    }

    // Verify the request belongs to the user
    const { data: deletionRequest, error: reqError } = await supabase
      .from('deletion_requests')
      .select('*')
      .eq('id', requestId)
      .eq('user_id', user.id)
      .single();

    if (reqError || !deletionRequest) {
      return NextResponse.json({ error: 'Request not found' }, { status: 404 });
    }

    if (deletionRequest.status !== 'pending') {
      return NextResponse.json(
        { error: `Request cannot be confirmed (status: ${deletionRequest.status})` },
        { status: 400 }
      );
    }

    // Verify password for security
    if (password) {
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password,
      });

      if (verifyError) {
        return NextResponse.json({ error: 'Invalid password' }, { status: 401 });
      }
    }

    // Confirm the request
    await confirmDeletionRequest(requestId);

    // Process deletion asynchronously
    processDeletionRequest(requestId).catch(console.error);

    return NextResponse.json({
      message: 'Deletion confirmed and processing started',
      requestId,
      status: 'processing',
    });
  } catch (error) {
    console.error('Deletion confirmation error:', error);
    return NextResponse.json(
      { error: 'Failed to confirm deletion' },
      { status: 500 }
    );
  }
}