"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/card';
import { Label } from '@/components/label';
import { Textarea } from '@/components/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/select';
import { Loader2, Send, Star, MessageSquare, CheckCircle, AlertCircle } from 'lucide-react';

// Called by: Next.js App Router routing at /pilot/feedback?cohortId=xxx&phase=xxx
// No existing file serves the same purpose - this is the only pilot feedback page
// Data schemas read/written: learner_feedback (with is_pilot_feedback=true, cohort_phase, would_recommend), pilot_participants, pilot_cohorts
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

async function getParticipantByUserAndCohort(userId: string, cohortId: string) {
  const res = await fetch(`/api/pilot/participant?userId=${userId}&cohortId=${cohortId}`);
  if (!res.ok) return null;
  const data = await res.json();
  return data.participant;
}

async function getCohort(cohortId: string) {
  const res = await fetch(`/api/pilot/cohort/${cohortId}`);
  if (!res.ok) return null;
  return res.json();
}

async function submitPilotFeedback(userId: string, cohortId: string, feedback: any) {
  const res = await fetch('/api/pilot/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, cohortId, ...feedback }),
  });
  return res.json();
}

function FeedbackPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cohortId = searchParams.get('cohortId');
  const phase = (searchParams.get('phase') as any) || 'midpoint';
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [cohort, setCohort] = useState<any>(null);
  const [participant, setParticipant] = useState<any>(null);

  const [formData, setFormData] = useState({
    rating: 0,
    feedback_text: '',
    category: 'general',
    would_recommend: false,
  });

  const phases = [
    { value: 'onboarding', label: 'Onboarding' },
    { value: 'week1', label: 'Week 1' },
    { value: 'midpoint', label: 'Midpoint' },
    { value: 'final', label: 'Final' },
    { value: 'post_pilot', label: 'Post Pilot' },
  ];

  const categories = [
    { value: 'suggestion', label: 'Suggestion' },
    { value: 'praise', label: 'Praise' },
    { value: 'other', label: 'Other' },
    { value: 'confusing', label: 'Confusing' },
    { value: 'broken', label: 'Broken/Not Working' },
    { value: 'missing', label: 'Missing Content' },
  ];

  useEffect(() => {
    const loadData = async () => {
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

        const cohortData = await getCohort(cohortId);
        setCohort(cohortData);
      } catch (err) {
        setError('Failed to load feedback form');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [cohortId, router]);

  const handleSubmit = async () => {
    console.log('handleSubmit called, formData.rating:', formData.rating, 'formData:', formData);
    console.log('handleSubmit: participant:', participant, 'cohortId:', cohortId);
    if (!participant) {
      console.log('handleSubmit: validation failed - no participant');
      setError('Please provide a rating');
      return;
    }
    if (!participant.user_id) {
      console.log('handleSubmit: validation failed - no participant.user_id');
      setError('Please provide a rating');
      return;
    }
    if (!cohortId) {
      console.log('handleSubmit: validation failed - no cohortId');
      setError('Please provide a rating');
      return;
    }
    if (formData.rating === 0) {
      console.log('handleSubmit: validation failed - rating is 0');
      setError('Please provide a rating');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await submitPilotFeedback(participant.user_id, cohortId, {
        context_type: 'general', // Must match DB CHECK constraint
        context_id: null,
        rating: formData.rating,
        feedback_text: formData.feedback_text || null,
        category: formData.category === 'content' ? 'suggestion' : formData.category, // Map to valid DB values
        metadata: { phase },
        cohort_phase: phase,
        would_recommend: formData.would_recommend,
      });

      if (result) {
        setSuccess(true);
        setTimeout(() => {
          router.push(`/pilot/journey?cohortId=${cohortId}`);
          router.refresh();
        }, 2000);
      } else {
        setError('Failed to submit feedback. Please try again.');
      }
    } catch (err) {
      setError('Failed to submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRatingChange = (rating: number) => {
    console.log('handleRatingChange called with rating:', rating);
    setFormData(prev => {
      const next = { ...prev, rating };
      console.log('handleRatingChange: new formData:', next);
      return next;
    });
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
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">Unable to Load Feedback</h1>
            <p className="text-muted-foreground mb-6">{error}</p>
            <Button onClick={() => router.push('/pilot/journey')}>Back to Journey</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">Thank You!</h1>
            <p className="text-muted-foreground mb-6">
              Your feedback has been submitted successfully. We appreciate your input.
            </p>
            <Button onClick={() => router.push('/pilot/journey')}>Continue to Journey</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="container mx-auto px-4 max-w-2xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 text-primary mb-4">
            <MessageSquare className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Pilot Feedback</h1>
          <p className="text-muted-foreground mt-2">
            {cohort?.name} — {phases.find(p => p.value === phase)?.label} Checkpoint
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>How was your experience?</CardTitle>
            <CardDescription>
              Your feedback helps us improve the pilot program for future learners.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <Label className="block text-sm font-medium mb-3">Overall Rating</Label>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => handleRatingChange(star)}
                    className="p-2 rounded-lg transition-colors hover:bg-accent focus:outline-none focus:ring-2 focus:ring-primary"
                    aria-label={`${star} star${star > 1 ? 's' : ''}`}
                  >
                    <Star
                      className={`h-8 w-8 ${formData.rating >= star ? 'text-yellow-400 fill-current' : 'text-muted-foreground/30'}`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="feedback_text" className="block text-sm font-medium mb-2">
                Detailed Feedback
              </Label>
              <Textarea
                id="feedback_text"
                className="min-h-[120px]"
                placeholder="What went well? What could be improved? Any specific suggestions?"
                value={formData.feedback_text}
                onChange={e => setFormData(prev => ({ ...prev, feedback_text: e.target.value }))}
              />
            </div>

            <div>
              <Label htmlFor="category" className="block text-sm font-medium mb-2">
                Category
              </Label>
              <Select value={formData.category} onValueChange={value => setFormData(prev => ({ ...prev, category: value }))}>
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="block text-sm font-medium mb-2">Would you recommend this pilot to others?</Label>
              <RadioGroup
                value={formData.would_recommend ? 'true' : formData.would_recommend === false ? 'false' : ''}
                onValueChange={value => setFormData(prev => ({ ...prev, would_recommend: value === 'true' }))}
              >
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <RadioGroupItem value="true" className="text-primary" />
                    <span>Yes</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <RadioGroupItem value="false" className="text-primary" />
                    <span>No</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <RadioGroupItem value="" className="text-primary" />
                    <span>Prefer not to say</span>
                  </label>
                </div>
              </RadioGroup>
            </div>

            {error && (
              <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
                {error}
              </div>
            )}

            <Button
              className="w-full"
              size="lg"
              onClick={handleSubmit}
              disabled={submitting || formData.rating === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="mr-2 h-4 w-4" />
                  Submit Feedback
                </>
              )}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              This feedback is anonymous and will be used to improve the pilot program.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function FeedbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    }>
      <FeedbackPageContent />
    </Suspense>
  );
}