// Supabase configuration for edge runtime compatibility
// This file is evaluated at build time, so process.env is available

export const supabaseConfig = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
};
