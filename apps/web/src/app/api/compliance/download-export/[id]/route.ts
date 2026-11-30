/**
 * Phase 17: GDPR Data Export Download
 * GET /api/compliance/download-export/[id] - Download exported data
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    // Get export record
    const { data: exportRecord, error } = await supabase
      .from('data_exports')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (error || !exportRecord) {
      return NextResponse.json({ error: 'Export not found' }, { status: 404 });
    }

    // Check expiration
    if (exportRecord.expires_at && new Date(exportRecord.expires_at) < new Date()) {
      return NextResponse.json({ error: 'Export has expired' }, { status: 410 });
    }

    // Return the data as JSON file
    const data = typeof exportRecord.data === 'string'
      ? JSON.parse(exportRecord.data)
      : exportRecord.data;

    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="atlas-data-export-${exportRecord.user_id}-${Date.now()}.json"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (error) {
    console.error('Download export error:', error);
    return NextResponse.json(
      { error: 'Failed to download export' },
      { status: 500 }
    );
  }
}