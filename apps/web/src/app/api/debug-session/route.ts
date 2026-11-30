import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: 'No supabase client' });
  }

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  
  let profile = null;
  let profileError = null;
  
  if (user) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, role, display_name')
      .eq('id', user.id)
      .single();
    profile = data;
    profileError = error?.message;
  }

  const cookies = request.cookies.getAll();
  const authCookie = cookies.find(c => c.name === 'sb-127-auth-token');

  return NextResponse.json({
    hasUser: !!user,
    userId: user?.id,
    userEmail: user?.email,
    authError: authError?.message,
    profile,
    profileError,
    authCookiePresent: !!authCookie,
    authCookieLength: authCookie?.value?.length || 0,
    allCookies: cookies.map(c => c.name),
  });
}
