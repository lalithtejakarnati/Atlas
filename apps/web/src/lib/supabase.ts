import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Only create clients if env vars are available (for build-time compatibility)
let supabaseClient: ReturnType<typeof createClient> | null = null;

if (supabaseUrl && supabaseAnonKey) {
  // Client-side Supabase client (browser-safe, uses anon key only)
  supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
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