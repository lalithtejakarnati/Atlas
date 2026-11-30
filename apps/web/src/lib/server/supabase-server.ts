import { createServerClient as createSupabaseSSRClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Server-side Supabase client for Next.js App Router Server Components.
 * Uses anon key + cookie-based session from Next.js cookies().
 * Server Components can only read cookies, not write them.
 * Session refresh happens in Middleware.
 */
export async function createSupabaseServerClient(): Promise<ReturnType<typeof createSupabaseSSRClient> | null> {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }
  const cookieStore = await cookies();
  return createSupabaseSSRClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      // Server Components cannot set cookies - only Middleware and Route Handlers can
      setAll() {
        // No-op: cookies are set by Middleware/Route Handlers
      },
    },
    // Explicitly set the cookie name to match what middleware expects
    cookieOptions: {
      name: 'sb-127-auth-token',
    },
  });
}

/**
 * Server-side Supabase client for Route Handlers and Middleware.
 * Uses anon key + cookie-based session from passed cookie store.
 * Uses getAll/setAll pattern for Route Handlers and Middleware compatibility.
 */
export async function createSupabaseServerClientForHandler(
  cookieStore: Awaited<ReturnType<typeof cookies>> | ReturnType<typeof cookies>
): Promise<ReturnType<typeof createSupabaseSSRClient> | null> {
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  // Handle both sync and async cookies() return types (Next.js 15 compatibility)
  const resolvedCookies = cookieStore instanceof Promise ? await cookieStore : cookieStore;

  return createSupabaseSSRClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return resolvedCookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
        cookiesToSet.forEach(({ name, value, options }) => {
          resolvedCookies.set(name, value, options);
        });
      },
    },
    // Explicitly set the cookie name to match what middleware expects
    cookieOptions: {
      name: 'sb-127-auth-token',
    },
  });
}

/**
 * Alias for createSupabaseServerClientForHandler for backward compatibility
 */
export async function createServerClient(
  cookieStore: Awaited<ReturnType<typeof cookies>> | ReturnType<typeof cookies>
): Promise<ReturnType<typeof createSupabaseSSRClient> | null> {
  return createSupabaseServerClientForHandler(cookieStore);
}