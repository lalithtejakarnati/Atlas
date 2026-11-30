import { Suspense } from 'react';

import { OnboardingClient } from './OnboardingClient';

interface PageProps {
  searchParams: Promise<{ cohort_id?: string }>;
}

export default async function OnboardingPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const cohortId = params.cohort_id ?? null;

  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
      <OnboardingClient cohortId={cohortId} />
    </Suspense>
  );
}