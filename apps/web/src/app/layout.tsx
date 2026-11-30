import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ThemeProvider } from 'next-themes';
import { ReactNode } from 'react';

import { GlobalErrorBoundary } from '@/components/ErrorBoundary';
import { AuthProvider } from '@/contexts/auth-context';
import { ToastProvider } from '@/hooks/use-toast';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Atlas - Engineering Learning & Readiness Platform',
  description: 'Explore technology, experiment with code, build projects, and demonstrate real-world engineering skills.',
  keywords: 'engineering, learning, coding, development, education',
  authors: [{ name: 'Atlas Team' }],
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`}>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-background focus:text-primary">
          Skip to main content
        </a>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <ToastProvider>
              <GlobalErrorBoundary>
                {children}
              </GlobalErrorBoundary>
            </ToastProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
