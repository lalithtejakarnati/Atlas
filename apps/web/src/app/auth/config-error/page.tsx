"use client";

import Link from 'next/link';
import { AlertTriangle, Settings } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/card';
import { Button } from '@/components/button';
import { Navigation } from '@/components/navigation';

export default function ConfigErrorPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navigation />
      <main className="container mx-auto px-4 py-16">
        <div className="max-w-md mx-auto">
          <Card>
            <CardHeader className="text-center">
              <div className="h-10 w-10 text-destructive mx-auto mb-2 flex items-center justify-center">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <CardTitle className="text-2xl">Configuration Required</CardTitle>
              <CardDescription>Authentication service is not configured</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <span className="text-sm text-destructive">
                  The application cannot verify your identity because Supabase authentication is not configured.
                </span>
              </div>

              <div className="text-center text-sm text-muted-foreground space-y-2">
                <p>Please configure the following environment variables:</p>
                <ul className="text-left list-disc pl-5 space-y-1 font-mono text-xs">
                  <li><code>NEXT_PUBLIC_SUPABASE_URL</code></li>
                  <li><code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code></li>
                </ul>
                <p className="mt-4">Contact your administrator or check the deployment configuration.</p>
              </div>

              <div className="flex flex-col gap-2">
                <Button variant="outline" onClick={() => window.location.reload()}>
                  <Settings className="h-4 w-4 mr-2" />
                  Retry
                </Button>
                <Link href="/">
                  <Button variant="ghost" className="w-full">
                    Return to Home
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}