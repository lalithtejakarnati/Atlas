"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/button';
import { Card, CardContent } from '@/components/card';
import { Progress } from '@/components/progress';
import { Alert, AlertDescription } from '@/components/alert';
import { Label } from '@/components/label';
import { Textarea } from '@/components/textarea';
import { Checkbox } from '@/components/checkbox';
import { Loader2, CheckCircle, ChevronRight, ChevronLeft, AlertCircle, FileText, User, Shield, GraduationCap } from 'lucide-react';

// Called by: /apps/web/src/app/pilot/join/[token]/page.tsx (lines 86, 244) via router.push('/pilot/onboarding')
// No existing file serves the same purpose - this is the only pilot onboarding page
// Data schemas read/written: pilot_onboarding_steps (via API), pilot_participants (consent_given), pilot_cohorts
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

// API calls
async function getOnboardingSteps(cohortId: string) {
  const res = await fetch(`/api/pilot/onboarding?cohortId=${cohortId}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.onboardingSteps || [];
}

async function getParticipantByUserAndCohort(userId: string, cohortId: string) {
  const res = await fetch(`/api/pilot/participant?userId=${userId}&cohortId=${cohortId}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.participant;
}

async function updateParticipantConsent(participantId: string, consentGiven: boolean) {
  const res = await fetch('/api/pilot/consent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ participantId, consentGiven }),
  });
  return res.ok;
}

function OnboardingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cohortId = searchParams.get('cohortId');
  const [steps, setSteps] = useState<Array<{
    id: string;
    title: string;
    description: string;
    type: string;
    required: boolean;
    order: number;
    content?: Record<string, any>;
    completed: boolean;
  }>>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [participant, setParticipant] = useState<{ id: string; cohort_id: string; consent_given: boolean } | null>(null);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  useEffect(() => {
    const loadOnboarding = async () => {
      try {
        if (!cohortId) {
          setError('No cohort specified');
          return;
        }

        const res = await fetch('/api/auth/session');
        const session = await res.json();

        if (!session.user) {
          router.push('/auth/signin');
          return;
        }

        const participantData = await getParticipantByUserAndCohort(session.user.id, cohortId);
        if (!participantData) {
          setError('You are not enrolled in this cohort');
          return;
        }

        setParticipant(participantData);

        // Initialize formData with existing participant data (e.g., consent_given)
        setFormData({ consent: participantData.consent_given });

        const onboardingSteps = await getOnboardingSteps(cohortId);
        const stepsWithCompletion = onboardingSteps.map((step: any, index: number) => ({
          ...step,
          completed: participantData.consent_given && index === 0,
        }));
        setSteps(stepsWithCompletion);
      } catch (err) {
        setError('Failed to load onboarding steps');
      } finally {
        setLoading(false);
      }
    };

    loadOnboarding();
  }, [cohortId, router]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCompletedSteps(prev => new Set([...prev, currentStep]));
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSubmit = async () => {
    if (!participant) return;

    setSaving(true);
    setError(null);

    try {
      if (currentStep === 0 && steps[0]?.type === 'consent') {
        const consentGiven = formData.consent || false;
        // Only call API if consent status is changing (not already given)
        if (participant.consent_given !== consentGiven) {
          const success = await updateParticipantConsent(participant.id, consentGiven);
          if (!success) throw new Error('Failed to save consent');
        }
        // If consent already given and checkbox is checked, just proceed
      }

      const nextStep = currentStep + 1;
      if (nextStep < steps.length) {
        setCompletedSteps(prev => new Set([...prev, currentStep]));
        setCurrentStep(nextStep);
      } else {
        router.push('/pilot/journey');
        router.refresh();
      }
    } catch (err) {
      setError('Failed to save progress. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (key: string, value: any) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
              <h1 className="text-2xl font-bold mb-2">Unable to Load Onboarding</h1>
              <p className="text-muted-foreground mb-6">{error}</p>
              <Button onClick={() => router.push('/dashboard')}>Go to Dashboard</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!participant || steps.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <GraduationCap className="h-12 w-12 text-primary mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">Welcome!</h1>
            <p className="text-muted-foreground mb-6">
              You don&apos;t have any onboarding steps to complete. Let&apos;s get you started.
            </p>
            <Button onClick={() => router.push('/pilot/journey')}>Continue to Journey</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const currentStepData = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;
  const isLastStep = currentStep === steps.length - 1;

  const renderStepContent = (step: typeof currentStepData) => {
    if (!step) return null;

    switch (step.type) {
      case 'consent':
        return (
          <div className="space-y-6">
            <div className="prose max-w-none">
              {step.content?.consent_text || (
                <>
                  <h4 className="font-medium mb-2">Participant Consent</h4>
                  <p className="text-muted-foreground mb-4">
                    By participating in this pilot program, you agree to:
                  </p>
                  <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
                    <li>Allow collection of learning analytics and progress data</li>
                    <li>Participate in baseline and final assessments</li>
                    <li>Provide feedback at designated checkpoints</li>
                    <li>Have your anonymized data used for research purposes</li>
                  </ul>
                  <p className="mt-4 text-sm text-muted-foreground">
                    You can withdraw from the pilot at any time. Your data will be handled according to our privacy policy.
                  </p>
                </>
              )}
            </div>
            <div className="flex items-start gap-3 p-4 border rounded-lg bg-background">
              <Checkbox
                id="consent"
                checked={formData.consent || false}
                onCheckedChange={checked => handleInputChange('consent', checked)}
                required
              />
              <div className="text-sm">
                <Label htmlFor="consent" className="font-medium">I agree to participate in this pilot program</Label>
                <p className="text-muted-foreground">I have read and understood the consent terms above.</p>
              </div>
            </div>
          </div>
        );

      case 'profile':
        return (
          <div className="space-y-4">
            <h4 className="font-medium">Complete Your Profile</h4>
            <p className="text-muted-foreground text-sm">
              Help us personalize your learning experience.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="full_name">Full Name</Label>
                <input
                  id="full_name"
                  type="text"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.full_name || ''}
                  onChange={e => handleInputChange('full_name', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="role">Current Role</Label>
                <input
                  id="role"
                  type="text"
                  className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.role || ''}
                  onChange={e => handleInputChange('role', e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="goals">Learning Goals</Label>
                <Textarea
                  id="goals"
                  className="mt-1"
                  value={formData.goals || ''}
                  onChange={e => handleInputChange('goals', e.target.value)}
                  placeholder="What do you hope to achieve in this pilot?"
                  rows={3}
                />
              </div>
            </div>
          </div>
        );

      case 'assessment':
        return (
          <div className="space-y-4">
            <h4 className="font-medium">Baseline Assessment</h4>
            <p className="text-muted-foreground text-sm">
              This short assessment helps us understand your current skill level.
            </p>
            <Alert>
              <AlertDescription>
                The assessment will take approximately 15-20 minutes. You can pause and resume if needed.
              </AlertDescription>
            </Alert>
            <Button
              onClick={() => router.push(`/assessments/baseline?cohort=${cohortId}`)}
              className="w-full"
              size="lg"
            >
              Start Assessment
            </Button>
          </div>
        );

      case 'tutorial':
      case 'video':
        return (
          <div className="space-y-4">
            <h4 className="font-medium">{step.title}</h4>
            <p className="text-muted-foreground text-sm">{step.description}</p>
            {step.content?.video_url && (
              <div className="aspect-video w-full rounded-lg bg-muted relative">
                <div className="absolute inset-0 flex items-center justify-center">
                  <Button variant="outline" size="lg" onClick={() => window.open(step.content!.video_url, '_blank')}>
                    Watch Video
                  </Button>
                </div>
              </div>
            )}
            {step.content?.tutorial_url && (
              <Button onClick={() => window.open(step.content!.tutorial_url, '_blank')} className="w-full">
                Open Tutorial
              </Button>
            )}
            <div className="flex items-center gap-3 p-4 border rounded-lg bg-background">
              <Checkbox
                id={`step-${step.id}`}
                checked={formData[`step-${step.id}`] || false}
                onCheckedChange={checked => handleInputChange(`step-${step.id}`, checked)}
              />
              <Label htmlFor={`step-${step.id}`} className="text-sm">
                I have completed this step
              </Label>
            </div>
          </div>
        );

      default:
        return (
          <div className="space-y-4">
            <h4 className="font-medium">{step.title}</h4>
            <p className="text-muted-foreground text-sm">{step.description}</p>
            <div className="flex items-center gap-3 p-4 border rounded-lg bg-background">
              <Checkbox
                id={`step-${step.id}`}
                checked={formData[`step-${step.id}`] || false}
                onCheckedChange={checked => handleInputChange(`step-${step.id}`, checked)}
              />
              <Label htmlFor={`step-${step.id}`} className="text-sm">
                Mark as complete
              </Label>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <GraduationCap className="h-6 w-6 text-primary" />
              <span className="font-semibold">Pilot Onboarding</span>
            </div>
            <Progress value={progress} className="w-48 h-2" />
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-8 max-w-3xl">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">Step {currentStep + 1} of {steps.length}</h1>
          <h2 className="text-xl font-medium mt-1">{currentStepData?.title}</h2>
          <p className="text-muted-foreground mt-1">{currentStepData?.description}</p>
        </div>

        <Card>
          <CardContent className="pt-6">
            {renderStepContent(currentStepData)}
          </CardContent>
        </Card>

        <div className="flex justify-between mt-6">
          <Button
            variant="outline"
            onClick={handleBack}
            disabled={currentStep === 0}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={saving || (currentStepData?.required && currentStepData.type === 'consent' && !formData.consent)}
            className="ml-auto"
          >
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : isLastStep ? (
              'Complete Onboarding'
            ) : (
              <>
                Next
                <ChevronRight className="ml-2 h-4 w-4" />
              </>
            )}
          </Button>
        </div>

        <div className="mt-8 flex items-center justify-center gap-1" role="tablist" aria-label="Onboarding steps">
          {steps.map((step, index) => (
            <button
              key={step.id}
              role="tab"
              aria-selected={index === currentStep}
              aria-label={`Step ${index + 1}: ${step.title}`}
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                index < currentStep
                  ? 'bg-primary text-primary-foreground'
                  : index === currentStep
                  ? 'bg-primary/10 text-primary ring-2 ring-primary ring-offset-2'
                  : 'bg-muted text-muted-foreground hover:bg-muted/50'
              } ${completedSteps.has(index) ? 'bg-green-500 text-white' : ''}`}
              onClick={() => index <= currentStep + 1 && (setCompletedSteps(prev => new Set([...prev, currentStep])), setCurrentStep(index))}
            >
              {completedSteps.has(index) ? (
                <CheckCircle className="h-5 w-5" />
              ) : (
                index + 1
              )}
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    }>
      <OnboardingPageContent />
    </Suspense>
  );
}