'use client';

import { ArrowRight, ArrowLeft, CheckCircle, AlertCircle, Loader2, BookOpen, Code2, Database, Zap, Shield, Users, Target } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState, useEffect, useCallback } from 'react';

import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/card';
import { Navigation } from '@/components/navigation';
import { Progress } from '@/components/progress';
import { analytics } from '@/lib/analytics';

type OnboardingStep = 'welcome' | 'consent' | 'baseline' | 'journey' | 'complete';

interface OnboardingClientProps {
  cohortId: string | null;
}

const STEPS: { id: OnboardingStep; label: string; description: string }[] = [
  { id: 'welcome', label: 'Welcome', description: 'Introduction to the pilot program' },
  { id: 'consent', label: 'Consent', description: 'Review and agree to participation terms' },
  { id: 'baseline', label: 'Baseline', description: 'Complete a short skills assessment' },
  { id: 'journey', label: 'Journey', description: 'Choose your learning path' },
  { id: 'complete', label: 'Complete', description: "You're ready to start learning!" },
];

const JOURNEYS = [
  { slug: 'frontend-basics', name: 'Frontend Development', description: 'HTML, CSS, JavaScript, React, TypeScript, Next.js', icon: Code2, color: 'from-blue-500 to-cyan-500' },
  { slug: 'backend-basics', name: 'Backend Engineering', description: 'Python, Node.js, APIs, FastAPI, databases', icon: Database, color: 'from-green-500 to-emerald-500' },
  { slug: 'database-basics', name: 'Database Engineering', description: 'SQL, PostgreSQL, data modeling, query optimization', icon: Zap, color: 'from-purple-500 to-violet-500' },
];

const BASELINE_QUESTIONS = [
  {
    id: 'q1',
    question: 'How comfortable are you with HTML/CSS?',
    options: ['Never used', 'Basic knowledge', 'Comfortable', 'Expert'],
  },
  {
    id: 'q2',
    question: 'How comfortable are you with JavaScript?',
    options: ['Never used', 'Basic knowledge', 'Comfortable', 'Expert'],
  },
  {
    id: 'q3',
    question: 'How comfortable are you with Python?',
    options: ['Never used', 'Basic knowledge', 'Comfortable', 'Expert'],
  },
  {
    id: 'q4',
    question: 'How comfortable are you with SQL?',
    options: ['Never used', 'Basic knowledge', 'Comfortable', 'Expert'],
  },
  {
    id: 'q5',
    question: 'Have you built a complete web application before?',
    options: ['No', 'Simple projects', 'Several apps', 'Production apps'],
  },
  {
    id: 'q6',
    question: 'What is your primary goal for this pilot?',
    options: ['Learn fundamentals', 'Build portfolio projects', 'Prepare for job interviews', 'Explore career change'],
  },
  {
    id: 'q7',
    question: 'How many hours per week can you dedicate?',
    options: ['1-3 hours', '4-6 hours', '7-10 hours', '10+ hours'],
  },
  {
    id: 'q8',
    question: 'Rate your confidence in debugging code:',
    options: ['Not confident', 'Somewhat confident', 'Confident', 'Very confident'],
  },
  {
    id: 'q9',
    question: 'Have you used Git/GitHub for version control?',
    options: ['Never', 'Basic (clone/commit)', 'Regular (branches/PRs)', 'Advanced (rebasing, CI/CD)'],
  },
  {
    id: 'q10',
    question: 'What best describes your current role?',
    options: ['Student', 'Career switcher', 'Junior developer', 'Designer/non-tech', 'Returning to tech'],
  },
];

export function OnboardingClient({ cohortId }: OnboardingClientProps) {
  const router = useRouter();
  const [step, setStep] = useState<OnboardingStep>('welcome');
  const [completedSteps, setCompletedSteps] = useState<Set<OnboardingStep>>(new Set());
  const [consentGiven, setConsentGiven] = useState(false);
  const [baselineAnswers, setBaselineAnswers] = useState<Record<string, number>>({});
  const [selectedJourney, setSelectedJourney] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startTime] = useState(Date.now());

  // Check if user already completed onboarding
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const completed = localStorage.getItem('onboarding_completed');
      if (completed === 'true' && !cohortId) {
        router.push('/learning');
      }
    }
  }, [router, cohortId]);

  const currentStepIndex = STEPS.findIndex(s => s.id === step);
  const progress = ((currentStepIndex) / (STEPS.length - 1)) * 100;

  const handleNext = useCallback(async () => {
    if (step === 'consent' && !consentGiven) {
      setError('Please agree to the consent terms to continue');
      return;
    }
    if (step === 'baseline') {
      const unanswered = BASELINE_QUESTIONS.filter(q => baselineAnswers[q.id] === undefined);
      if (unanswered.length > 0) {
        setError(`Please answer all ${unanswered.length} remaining question(s)`);
        return;
      }
    }
    if (step === 'journey' && !selectedJourney) {
      setError('Please select a learning journey');
      return;
    }

    setError(null);
    setCompletedSteps(prev => new Set([...prev, step]));

    // Track step completion
    analytics.trackOnboardingStep(step, currentStepIndex, STEPS.length - 1);

    const nextStep = STEPS[currentStepIndex + 1]?.id;
    if (nextStep) {
      setStep(nextStep);
    }
  }, [step, consentGiven, baselineAnswers, selectedJourney, currentStepIndex]);

  const handleBack = useCallback(() => {
    const prevStep = STEPS[currentStepIndex - 1]?.id;
    if (prevStep) {
      setStep(prevStep);
    }
  }, [currentStepIndex]);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setError(null);

    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

      // Mark pilot participant as having completed baseline
      if (cohortId) {
        const { supabase } = await import('@/lib/supabase');
        if (!supabase) {
          console.warn('Supabase client not available');
        } else {
          const { data: { session } } = await supabase.auth.getSession();
          const accessToken = session?.access_token ?? '';

          const response = await fetch(`${supabaseUrl}/rest/v1/pilot_participants?cohort_id=eq.${cohortId}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'apikey': supabaseAnonKey,
              'Authorization': `Bearer ${accessToken}`,
              'Prefer': 'return=minimal',
            },
            body: JSON.stringify({ baseline_completed: true }),
          });

          if (!response.ok) {
            console.warn('Failed to update baseline_completed:', await response.text());
          }
        }
      }

      // Track completion
      const durationSeconds = Math.round((Date.now() - startTime) / 1000);
      analytics.trackOnboardingCompleted(durationSeconds);

      // Mark onboarding complete
      localStorage.setItem('onboarding_completed', 'true');

      // Redirect to learning with selected journey
      router.push(`/learning?journey=${selectedJourney}`);
    } catch (err) {
      setError('Failed to complete onboarding. Please try again.');
      console.error('Onboarding submit error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJourneySelect = (slug: string) => {
    setSelectedJourney(slug);
    analytics.trackJourneySelected(slug, JOURNEYS.find(j => j.slug === slug)?.name || '');
  };

  const renderStep = () => {
    switch (step) {
      case 'welcome':
        return (
          <div className="text-center space-y-8">
            <div className="mx-auto w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center">
              <Target className="h-10 w-10 text-primary" />
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-4">Welcome to the Atlas Pilot Program</h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                You've been invited to participate in the Fall 2026 Engineering Pilot — a 6-week guided learning
                experience covering Frontend, Backend, and Database fundamentals.
              </p>
            </div>
            <Card className="max-w-md mx-auto">
              <CardContent className="pt-6">
                <dl className="space-y-4 text-left">
                  <div className="flex items-center gap-3">
                    <Shield className="h-5 w-5 text-primary" />
                    <div>
                      <dt className="font-medium">Duration</dt>
                      <dd className="text-sm text-muted-foreground">6 weeks (Sep 1 – Oct 13, 2026)</dd>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <BookOpen className="h-5 w-5 text-primary" />
                    <div>
                      <dt className="font-medium">Curriculum</dt>
                      <dd className="text-sm text-muted-foreground">3 domains, 9 courses, 20+ lessons</dd>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-primary" />
                    <div>
                      <dt className="font-medium">Cohort size</dt>
                      <dd className="text-sm text-muted-foreground">6 pilot participants</dd>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Code2 className="h-5 w-5 text-primary" />
                    <div>
                      <dt className="font-medium">Hands-on</dt>
                      <dd className="text-sm text-muted-foreground">Interactive exercises, projects, assessments</dd>
                    </div>
                  </div>
                </dl>
              </CardContent>
            </Card>
            <p className="text-sm text-muted-foreground">
              Your progress and feedback will help shape the future of Atlas. Let's get started!
            </p>
          </div>
        );

      case 'consent':
        return (
          <div className="space-y-6 max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-center">Participation Consent</h2>
            <p className="text-muted-foreground text-center">
              Please review the following terms before participating in the pilot program.
            </p>

            <Card>
              <CardContent className="pt-6 space-y-6">
                <div className="space-y-3 text-sm">
                  <h3 className="font-medium">What you'll do:</h3>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                    <li>Complete a baseline skills assessment (10 min)</li>
                    <li>Follow a guided learning path at your own pace</li>
                    <li>Complete interactive exercises and projects</li>
                    <li>Provide feedback via short surveys (weekly + final)</li>
                  </ul>
                </div>

                <div className="space-y-3 text-sm border-t pt-4">
                  <h3 className="font-medium">Data we collect:</h3>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                    <li>Learning progress (lessons completed, time spent)</li>
                    <li>Exercise attempts and code executions (anonymized)</li>
                    <li>Feedback responses and survey answers</li>
                    <li>Technical metadata (browser, session duration)</li>
                  </ul>
                </div>

                <div className="space-y-3 text-sm border-t pt-4">
                  <h3 className="font-medium">Your rights:</h3>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                    <li>Withdraw at any time without penalty</li>
                    <li>Request deletion of your data</li>
                    <li>Access your data at any time</li>
                    <li>Opt out of analytics while continuing to learn</li>
                  </ul>
                </div>

                <label className="flex items-start gap-3 p-4 border rounded-lg cursor-pointer hover:bg-accent transition-colors">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={e => setConsentGiven(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-border text-primary focus:ring-primary"
                    required
                  />
                  <div className="text-sm">
                    <span className="font-medium">I agree to participate</span> in the Atlas Pilot Program under the terms described above.
                    I understand my data will be used for product improvement and research purposes.
                  </div>
                </label>
              </CardContent>
            </Card>

            {error && <p className="text-red-500 text-center text-sm">{error}</p>}
          </div>
        );

      case 'baseline':
        return (
          <div className="space-y-6 max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-center">Baseline Skills Assessment</h2>
            <p className="text-muted-foreground text-center">
              This short assessment helps us tailor your learning experience. There are no wrong answers —
              just answer honestly based on your current skills.
            </p>

            <Card>
              <CardContent className="pt-6 space-y-6">
                {BASELINE_QUESTIONS.map((q, index) => (
                  <div key={q.id} className="space-y-3">
                    <label className="block text-sm font-medium">
                      {index + 1}. {q.question}
                    </label>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={q.question}>
                      {q.options.map((opt, optIndex) => (
                        <button
                          key={optIndex}
                          type="button"
                          onClick={() => setBaselineAnswers(prev => ({ ...prev, [q.id]: optIndex }))}
                          className={`p-3 text-sm rounded-lg border-2 transition-all text-left ${
                            baselineAnswers[q.id] === optIndex
                              ? 'bg-primary border-primary text-primary-foreground'
                              : 'border-border hover:border-primary/50'
                          }`}
                          role="radio"
                          aria-checked={baselineAnswers[q.id] === optIndex}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <div className="text-center text-sm text-muted-foreground">
              {Object.keys(baselineAnswers).length} / {BASELINE_QUESTIONS.length} questions answered
            </div>
            {error && <p className="text-red-500 text-center text-sm">{error}</p>}
          </div>
        );

      case 'journey':
        return (
          <div className="space-y-6 max-w-4xl mx-auto">
            <h2 className="text-2xl font-bold text-center">Choose Your Learning Journey</h2>
            <p className="text-muted-foreground text-center">
              Select the domain you want to focus on during the pilot. You can explore others later.
            </p>

            <div className="grid md:grid-cols-3 gap-4">
              {JOURNEYS.map(journey => (
                <Button
                  key={journey.slug}
                  variant={selectedJourney === journey.slug ? 'default' : 'outline'}
                  size="lg"
                  className="h-48 flex-col items-start justify-between p-6 text-left gap-4"
                  onClick={() => handleJourneySelect(journey.slug)}
                >
                  <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${journey.color}`}>
                    <journey.icon className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{journey.name}</h3>
                    <p className="text-sm text-muted-foreground">{journey.description}</p>
                  </div>
                  {selectedJourney === journey.slug && (
                    <CheckCircle className="h-5 w-5 text-primary" />
                  )}
                </Button>
              ))}
            </div>

            {error && <p className="text-red-500 text-center text-sm">{error}</p>}
          </div>
        );

      case 'complete':
        return (
          <div className="text-center space-y-8 max-w-md mx-auto">
            <div className="mx-auto w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
              <CheckCircle className="h-10 w-10 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-3xl font-bold mb-4">You're All Set!</h2>
              <p className="text-lg text-muted-foreground">
                Welcome to the Fall 2026 Engineering Pilot. Your journey:
                <strong className="text-foreground ml-2 capitalize">{JOURNEYS.find(j => j.slug === selectedJourney)?.name}</strong>
              </p>
            </div>
            <Card>
              <CardContent className="pt-6 space-y-4">
                <p className="font-medium">What happens next:</p>
                <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground text-left">
                  <li>You'll be redirected to your learning dashboard</li>
                  <li>Start with the first lesson in your chosen journey</li>
                  <li>Complete exercises and track your progress</li>
                  <li>We'll check in with a brief survey after your first week</li>
                </ul>
              </CardContent>
            </Card>
            <Button
              size="lg"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Completing...
                </>
              ) : (
                'Enter Pilot Program'
              )}
            </Button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        {/* Progress Bar */}
        <div className="mb-8 max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            {STEPS.map((s, i) => (
              <>
                <div className="flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                      completedSteps.has(s.id)
                        ? 'bg-primary text-primary-foreground'
                        : s.id === step
                        ? 'bg-primary/20 text-primary border-2 border-primary'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {completedSteps.has(s.id) ? (
                      <CheckCircle className="h-5 w-5" />
                    ) : (
                      <span className="text-sm font-medium">{i + 1}</span>
                    )}
                  </div>
                  <span className={`text-xs mt-1 font-medium ${completedSteps.has(s.id) || s.id === step ? 'text-foreground' : 'text-muted-foreground'}`}>
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div
                    className={`hidden md:block w-full h-1 mx-2 transition-colors ${
                      completedSteps.has(STEPS[i + 1].id) ? 'bg-primary' : 'bg-border'
                    }`}
                  />
                )}
              </>
            ))}
          </div>
          <Progress value={progress} className="h-1 md:hidden" />
        </div>

        <Card className="max-w-3xl mx-auto">
          <CardContent className="pt-6 pb-8">
            {renderStep()}
          </CardContent>
        </Card>

        {/* Navigation Buttons */}
        <div className="mt-6 max-w-3xl mx-auto flex justify-between">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={step === 'welcome' || isSubmitting}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          {step !== 'complete' && (
            <Button onClick={handleNext} disabled={isSubmitting}>
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </main>
    </div>
  );
}