import { notFound } from 'next/navigation';

import { Navigation } from '@/components/navigation';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

import { PilotCohortsClient } from './PilotCohortsClient';

interface PilotPageProps {
  params: Promise<Record<string, never>>;
}

async function getCohorts() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data: cohorts } = await supabase
    .from('pilot_cohorts')
    .select(`
      *,
      participants:pilot_participants(count),
      created_by_profile:profiles!pilot_cohorts_created_by_fkey(display_name, email)
    `)
    .order('created_at', { ascending: false });

  return cohorts || [];
}

async function getCurrentUser() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, display_name')
    .eq('id', user.id)
    .single();

  return profile;
}

export default async function PilotPage({ params }: PilotPageProps) {
  const [cohorts, user] = await Promise.all([getCohorts(), getCurrentUser()]);

  // Check admin access
  if (!user || user.role !== 'admin') {
    notFound();
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Pilot Administration</h1>
            <p className="text-muted-foreground">Manage pilot cohorts, participants, and view analytics</p>
          </div>
        </div>

        <PilotCohortsClient cohorts={cohorts} userId={user.id} />
      </main>
    </div>
  );
}