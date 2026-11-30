import { NextRequest, NextResponse } from 'next/server';

import { createSupabaseServerClient } from '@/lib/server/supabase-server';

/**
 * POST /api/consent
 * Persist consent grant/revocation to consent_records table
 * Uses RLS - user can only write their own records
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();

    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { consent_type, granted, metadata = {} } = body;

    // Validate consent_type
    const validConsentTypes = [
      'analytics',
      'marketing',
      'personalization',
      'voice_recording',
      'expression_analysis',
      'multimodal_assistance',
    ];

    if (!validConsentTypes.includes(consent_type)) {
      return NextResponse.json(
        { error: 'Invalid consent type' },
        { status: 400 }
      );
    }

    // Validate granted is boolean
    if (typeof granted !== 'boolean') {
      return NextResponse.json(
        { error: 'granted must be a boolean' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();

    // Upsert consent record
    const { data, error } = await supabase
      .from('consent_records')
      .upsert({
        user_id: user.id,
        consent_type,
        granted,
        granted_at: granted ? now : null,
        revoked_at: !granted ? now : null,
        metadata,
        updated_at: now,
      }, {
        onConflict: 'user_id,consent_type',
      })
      .select()
      .single();

    if (error) {
      console.error('Consent persistence error:', error);
      return NextResponse.json(
        { error: 'Failed to persist consent' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      consent: data
    });
  } catch (error) {
    console.error('Consent API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/consent
 * Fetch consent records for current user
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { data, error } = await supabase
      .from('consent_records')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Consent fetch error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch consent records' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      consents: data
    });
  } catch (error) {
    console.error('Consent API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}