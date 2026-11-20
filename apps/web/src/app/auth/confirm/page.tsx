"use client";

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Mail, AlertCircle, CheckCircle } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Button } from '@/components/button';
import { Navigation } from '@/components/navigation';

function ConfirmPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const token = searchParams.get('token');
  const type = searchParams.get('type');

  // If no token, show instructions
  if (!token) {
    return (
      <div className="min-h-screen bg-background">
        <Navigation />
        <main className="container mx-auto px-4 py-16">
          <div className="max-w-md mx-auto">
            <Card>
              <CardHeader className="text-center">
                <CheckCircle className="h-10 w-10 text-green-500 mx-auto mb-2" />
                <CardTitle className="text-2xl">Check your email</CardTitle>
                <CardDescription>We&apos;ve sent a confirmation link to your email address</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-center text-sm text-muted-foreground">
                  <p>Click the link in the email to confirm your account.</p>
                  <p className="mt-2">The link will expire in 24 hours.</p>
                </div>
                <Button variant="outline" className="w-full" onClick={() => router.push('/auth/signin')}>
                  Back to Sign In
                </Button>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  // Handle token verification
  const handleVerify = async () => {
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      // This would typically be handled by the callback route
      // For now, redirect to callback with the token
      router.push(`/auth/callback?token=${token}&type=${type || 'signup'}`);
    } catch (err) {
      setError('Failed to verify. Please try again or request a new link.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-16">
        <div className="max-w-md mx-auto">
          <Card>
            <CardHeader className="text-center">
              <Mail className="h-10 w-10 text-primary mx-auto mb-2" />
              <CardTitle className="text-2xl">Confirm your email</CardTitle>
              <CardDescription>Verify your email address to complete registration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {success && (
                <div className="flex items-center gap-2 p-3 bg-green-500/10 border border-green-500/20 rounded-md">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <span className="text-sm text-green-500">{success}</span>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                  <AlertCircle className="h-4 w-4 text-destructive" />
                  <span className="text-sm text-destructive">{error}</span>
                </div>
              )}

              <div className="text-center text-sm text-muted-foreground">
                <p>Click the button below to confirm your email address.</p>
              </div>

              <Button className="w-full" onClick={handleVerify} disabled={isLoading}>
                {isLoading ? 'Verifying...' : 'Confirm Email'}
              </Button>

              <Button variant="outline" className="w-full" onClick={() => router.push('/auth/signin')}>
                Back to Sign In
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function ConfirmPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>}>
      <ConfirmPageContent />
    </Suspense>
  );
}