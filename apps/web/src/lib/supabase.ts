import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Only create clients if env vars are available (for build-time compatibility)
let supabaseClient: ReturnType<typeof createBrowserClient> | null = null;

if (supabaseUrl && supabaseAnonKey) {
  // Client-side Supabase client using @supabase/ssr for cookie-based auth
  // Must match the cookie name used by server-side client (sb-127-auth-token)
  supabaseClient = createBrowserClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        if (typeof document === 'undefined') return [];
        return document.cookie.split('; ').map(cookie => {
          const [name, ...valueParts] = cookie.split('=');
          return { name, value: valueParts.join('=') };
        });
      },
      setAll(cookiesToSet) {
        if (typeof document === 'undefined') return;
        cookiesToSet.forEach(({ name, value, options }) => {
          const cookieOptions = [
            `${name}=${value}`,
            `path=${options?.path || '/'}`,
            `max-age=${options?.maxAge || 34560000}`,
            `expires=${options?.expires || new Date(Date.now() + (options?.maxAge || 34560000) * 1000).toUTCString()}`,
            `samesite=${options?.sameSite || 'lax'}`,
            options?.domain ? `domain=${options.domain}` : '',
            options?.secure ? 'secure' : '',
            options?.httpOnly ? 'httponly' : '',
          ].filter(Boolean).join('; ');
          document.cookie = cookieOptions;
        });
      },
    },
    cookieOptions: {
      name: 'sb-127-auth-token',
    },
  });
}

// Export the client-side client (may be null during build)
export const supabase = supabaseClient;

// Helper to get current user (client-side only)
export async function getCurrentUser() {
  if (!supabaseClient) return null;
  const { data: { user }, error } = await supabaseClient.auth.getUser();
  if (error || !user) return null;
  return user;
}

// Helper to get user profile (client-side only)
export async function getUserProfile(userId: string) {
  if (!supabaseClient) return null;
  const { data, error } = await supabaseClient
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) return null;
  return data;
}