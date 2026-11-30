"use client";

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/card';
import { Alert, AlertDescription } from '@/components/alert';
import { Loader2, CheckCircle, AlertCircle, Mail, Lock, Users } from 'lucide-react';

// Called by: Next.js App Router routing at /pilot/join/[token]
// No existing file serves the same purpose - this is the only pilot join page
// Data schemas read/written: pilot_invitations (via API at /api/pilot/invitations/${token}), pilot_participants (via /api/pilot/join POST)
// User instruction: "ATLAS — PHASE 11: LEARNER PILOT IMPLEMENTATION - Implement operational functionality for running a real learner pilot including cohort management, learner journey, learning outcome measurement, analytics dashboard, feedback collection, privacy/security"

async function getInvitationByToken(token: string) {
  const res = await fetch(`/api/pilot/invitations/${token}`);
  if (!res.ok) return null;
  return res.json();
}

async function acceptInvitation(token: string, userId: string) {
  const res = await fetch('/api/pilot/join', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, user_id: userId }),
  });
  return res.json();
}

export default function JoinPilotPage() {
  const params = useParams();
  const router = useRouter();
  const token = params.token as string;
  const [invitation, setInvitation] = useState<{
    cohort: any;
    email: string;
    status: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const loadInvitation = async () => {
      try {
        const data = await getInvitationByToken(token);
        if (data) {
          setInvitation(data);
        } else {
          setError('Invalid or expired invitation link');
        }
      } catch (err) {
        setError('Failed to load invitation');
      } finally {
        setLoading(false);
      }
    };

    loadInvitation();
  }, [token]);

  const handleAccept = async () => {
    if (!invitation) return;

    setAccepting(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/session');
      const session = await res.json();

      if (!session.user) {
        router.push(`/auth/signin?redirect=/pilot/join/${token}`);
        setAccepting(false);
        return;
      }

      const result = await acceptInvitation(token, session.user.id);

      if (result.success) {
        setSuccess(true);
        setError(null);
        const cohortId = invitation.cohort?.id;
        setTimeout(() => {
          router.push(`/pilot/onboarding?cohortId=${cohortId}`);
          router.refresh();
        }, 1500);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('Failed to accept invitation. Please try again.');
    } finally {
      setAccepting(false);
    }
  };

  const handleDecline = () => {
    setError('Invitation declined. You can always accept later using the same link.');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error && !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <div className="text-center">
              <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
              <h1 className="text-2xl font-bold mb-2">Invalid Invitation</h1>
              <p className="text-muted-foreground mb-6">{error}</p>
              <Link href="/auth/signin" className="text-primary hover:underline">
                Return to sign in
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!invitation) {
    return null;
  }

  const cohort = invitation.cohort;

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-16 max-w-2xl">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 text-primary mb-4">
            <Users className="h-8 w-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Join Pilot Cohort</h1>
          <p className="text-muted-foreground mt-2">
            You&apos;ve been invited to participate in <strong>{cohort.name}</strong>
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{cohort.name}</CardTitle>
            <CardDescription>{cohort.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Mail className="h-4 w-4" />
              <span>Invited as: {invitation.email}</span>
            </div>

            {cohort.start_date && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Lock className="h-4 w-4" />
                <span>
                  Pilot runs from {new Date(cohort.start_date).toLocaleDateString()}
                  {cohort.end_date ? ` to ${new Date(cohort.end_date).toLocaleDateString()}` : ''}
                </span>
              </div>
            )}

            {cohort.objectives && cohort.objectives.length > 0 && (
              <div>
                <h4 className="font-medium mb-2">Learning Objectives</h4>
                <ul className="space-y-1 text-sm">
                  {cohort.objectives.map((obj: string, i: number) => (
                    <li key={i} className="flex items-center gap-2 text-muted-foreground">
                      <CheckCircle className="h-4 w-4 text-primary" />
                      {obj}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {cohort.settings?.require_consent && (
              <Alert className="border-yellow-500/50 bg-yellow-500/10">
                <AlertDescription className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-yellow-500" />
                  This pilot requires consent to participate. You&apos;ll review and accept the consent form during onboarding.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {success && (
              <Alert className="border-green-500/50 bg-green-500/10">
                <AlertDescription className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  {invitation.status === 'accepted'
                    ? 'You are already enrolled in this cohort! Redirecting to onboarding...'
                    : 'Successfully enrolled! Redirecting to onboarding...'}
                </AlertDescription>
              </Alert>
            )}

            {!success && invitation.status === 'pending' && (
              <div className="flex gap-4 pt-4">
                <Button
                  size="lg"
                  className="flex-1"
                  onClick={handleAccept}
                  disabled={accepting}
                >
                  {accepting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Joining...
                    </>
                  ) : (
                    'Accept Invitation'
                  )}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={handleDecline}
                  disabled={accepting}
                >
                  Decline
                </Button>
              </div>
            )}

            {invitation.status === 'accepted' && !success && (
              <div className="text-center text-green-600">
                <CheckCircle className="h-6 w-6 mx-auto mb-2" />
                <p>You&apos;re already enrolled in this cohort.</p>
                <Button
                  className="mt-4"
                  onClick={() => router.push(`/auth/signin?redirect=${encodeURIComponent(`/pilot/onboarding?cohortId=${cohort.id}`)}`)}
                >
                  Continue to Onboarding
                </Button>
              </div>
            )}

            {invitation.status === 'declined' && (
              <div className="text-center text-muted-foreground">
                <AlertCircle className="h-6 w-6 mx-auto mb-2 text-destructive" />
                <p>This invitation has been declined.</p>
              </div>
            )}

            {invitation.status === 'expired' && (
              <div className="text-center text-muted-foreground">
                <AlertCircle className="h-6 w-6 mx-auto mb-2 text-destructive" />
                <p>This invitation has expired. Please contact the program administrator for a new invitation.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Questions?{' '}
          <Link href="/contact" className="text-primary hover:underline">
            Contact support
          </Link>
        </p>
      </main>
    </div>
  );
}