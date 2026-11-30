/**
 * Phase 17: GDPR Consent Management API
 * GET /api/compliance/consent - Get user consents
 * POST /api/compliance/consent - Record/update consent
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { recordConsent, getUserConsents, hasConsent } from '@/lib/compliance/gdpr';
import { rateLimit, apiLimiter } from '@/lib/security';
import { createServerClient } from '@/lib/server/supabase-server';

const consentSchema = z.object({
  consentType: z.enum(['marketing', 'analytics', 'functional', 'necessary']),
  granted: z.boolean(),
  version: z.string().min(1),
});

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
    const consentType = searchParams.get('type');

    if (consentType) {
      const granted = await hasConsent(user.id, consentType as any);
      return NextResponse.json({ consentType, granted });
    }

    const consents = await getUserConsents(user.id);
    return NextResponse.json({ consents });
  } catch (error) {
    console.error('Get consents error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch consents' },
      { status: 500 }
    );
  }
}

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
    const parsed = consentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { consentType, granted, version } = parsed.data;

    // Get client info for audit trail
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
                      request.headers.get('x-real-ip') ||
                      'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    const consent = await recordConsent(user.id, consentType, granted, version, {
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ consent });
  } catch (error) {
    console.error('Record consent error:', error);
    return NextResponse.json(
      { error: 'Failed to record consent' },
      { status: 500 }
    );
  }
}