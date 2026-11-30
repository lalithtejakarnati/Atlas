import { Suspense } from 'react';
import SignInClient from './SignInClient';

export default function SigninPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent" />
      </div>
    }>
      <SignInClient searchParams={searchParams} />
    </Suspense>
  );
}