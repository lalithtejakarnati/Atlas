import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Called by: /apps/web/src/app/pilot/join/[token]/page.tsx (line 16)
// No existing file serves this purpose - new individual invitation lookup API
// Data schemas read/written: pilot_invitations (SELECT with cohort join), pilot_cohorts (SELECT)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Create a Supabase client with service role key to bypass RLS for public invitation lookup
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const resolvedParams = await params;
    const token = resolvedParams.token;

    const { data: invitation, error } = await supabaseAdmin
      .from('pilot_invitations')
      .select(`
        *,
        cohort:pilot_cohorts (
          id,
          name,
          description,
          start_date,
          end_date,
          objectives,
          settings,
          capacity
        )
      `)
      .eq('token', token)
      .single();

    if (error || !invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
    }

    // Check if invitation is expired
    if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
      return NextResponse.json({
        ...invitation,
        status: 'expired'
      });
    }

    return NextResponse.json(invitation);
  } catch (error) {
    console.error('Get invitation by token error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}