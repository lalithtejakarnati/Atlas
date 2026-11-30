// Called by: E2E tests for debugging auth cookie handling
// No existing file serves this purpose - test endpoint to verify auth cookie is being read by server-side Supabase client
// Data schemas read: auth session from sb-127-auth-token cookie via createSupabaseServerClient
// User instruction: "Debug why auth cookie isn't being recognized by Server Component on dashboard page"

import { createSupabaseServerClient } from '@/lib/server/supabase-server';
import { NextResponse } from 'next/server';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
  }

  const { data: { user }, error } = await supabase.auth.getUser();

  // Also get all cookies for debugging
  const cookieStore = await (await import('next/headers')).cookies();
  const allCookies = cookieStore.getAll();

  return NextResponse.json({
    user: user ? { id: user.id, email: user.email } : null,
    error: error?.message,
    cookies: allCookies.map(c => ({ name: c.name, value: c.value.substring(0, 50) })),
  });
}