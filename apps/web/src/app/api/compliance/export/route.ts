/**
 * Phase 17: GDPR Data Export API
 * POST /api/compliance/export - Request data export
 * GET /api/compliance/export - Get export request status
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createDataExportRequest, processDataExport } from '@/lib/compliance/gdpr';
import { rateLimit, apiLimiter } from '@/lib/security';
import { createServerClient } from '@/lib/server/supabase-server';

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Rate limiting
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

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if there's already a pending request
    const { data: existingRequest } = await supabase
      .from('data_export_requests')
      .select('id, status')
      .eq('user_id', user.id)
      .in('status', ['pending', 'processing'])
      .single();

    if (existingRequest) {
      return NextResponse.json(
        { error: 'Export request already in progress', requestId: existingRequest.id },
        { status: 409 }
      );
    }

    // Create export request
    const exportRequest = await createDataExportRequest(user.id);

    // Process asynchronously (in production, use a queue)
    processDataExport(exportRequest.id).catch(console.error);

    return NextResponse.json(
      {
        message: 'Data export requested successfully',
        requestId: exportRequest.id,
        status: exportRequest.status,
        estimatedCompletion: exportRequest.expiresAt,
      },
      { status: 202 }
    );
  } catch (error) {
    console.error('Export request error:', error);
    return NextResponse.json(
      { error: 'Failed to create export request' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest): Promise<NextResponse> {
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

    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get('requestId');

    if (requestId) {
      // Get specific request
      const { data: exportRequest, error } = await supabase
        .from('data_export_requests')
        .select('*')
        .eq('id', requestId)
        .eq('user_id', user.id)
        .single();

      if (error || !exportRequest) {
        return NextResponse.json({ error: 'Request not found' }, { status: 404 });
      }

      return NextResponse.json(exportRequest);
    }

    // Get all requests for user
    const { data: requests, error } = await supabase
      .from('data_export_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('requested_at', { ascending: false })
      .limit(20);

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch requests' }, { status: 500 });
    }

    return NextResponse.json({ requests: requests || [] });
  } catch (error) {
    console.error('Export status error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch export status' },
      { status: 500 }
    );
  }
}