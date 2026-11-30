import { notFound } from 'next/navigation';

import { Navigation } from '@/components/navigation';
import { createSupabaseServerClient } from '@/lib/server/supabase-server';

import { CohortDetailClient } from './CohortDetailClient';

interface CohortDetailPageProps {
  params: Promise<{ cohortId: string }>;
}

async function getCohort(cohortId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: cohort, error } = await supabase
    .from('pilot_cohorts')
    .select(`
      *,
      participants:pilot_participants(
        id,
        user_id,
        enrolled_at,
        baseline_completed,
        final_completed,
        consent_given,
        user:profiles!pilot_participants_user_id_fkey(id, display_name)
      ),
      created_by_profile:profiles!pilot_cohorts_created_by_fkey(display_name)
    `)
    .eq('id', cohortId)
    .single();

  if (error) {
    console.error('getCohort error:', JSON.stringify(error, Object.getOwnPropertyNames(error)));
    return null;
  }

  return cohort;
}

async function getAnalyticsSummary(cohortId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: events } = await supabase
    .from('analytics_events')
    .select('event_type, created_at, user_id, payload')
    .eq('cohort_id', cohortId)
    .order('created_at', { ascending: false })
    .limit(1000);

  return events || [];
}

async function getFeedbackSummary(cohortId: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: feedback } = await supabase
    .from('learner_feedback')
    .select('*')
    .eq('cohort_id', cohortId)
    .order('created_at', { ascending: false });

  return feedback || [];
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

export default async function CohortDetailPage({ params }: CohortDetailPageProps) {
  const { cohortId } = await params;
  const [cohort, analyticsEvents, feedback, user] = await Promise.all([
    getCohort(cohortId),
    getAnalyticsSummary(cohortId),
    getFeedbackSummary(cohortId),
    getCurrentUser(),
  ]);

  // Check admin access
  if (!user || user.role !== 'admin') {
    notFound();
  }

  if (!cohort) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main id="main-content" className="container mx-auto px-4 py-8">
        <CohortDetailClient
          cohort={cohort}
          analyticsEvents={analyticsEvents}
          feedback={feedback}
        />
      </main>
    </div>
  );
}