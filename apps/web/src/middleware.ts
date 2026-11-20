import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

export async function middleware(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Debug logging
  console.log('[Middleware] supabaseUrl:', supabaseUrl ? 'SET' : 'NOT SET');
  console.log('[Middleware] supabaseAnonKey:', supabaseAnonKey ? 'SET' : 'NOT SET');

  // Define protected routes that require authentication
  const protectedRoutes = [
    '/dashboard',
    '/learning',
    '/challenges',
    '/projects',
    '/portfolio',
    '/playground',
    '/workspace',
    '/settings',
    '/api/profile',
    '/api/preferences',
    '/api/auth/signout',
  ];

  // Define public routes that should be accessible without auth
  const publicRoutes = [
    '/',
    '/explore',
    '/auth/signin',
    '/auth/signup',
    '/auth/forgot-password',
    '/auth/reset-password',
    '/auth/confirm',
    '/auth/callback',
  ];

  const pathname = request.nextUrl.pathname;

  // Check if the current path is a protected route
  const isProtectedRoute = protectedRoutes.some(route =>
    pathname === route || pathname.startsWith(route + '/')
  );

  // Check if the current path is explicitly public
  const isPublicRoute = publicRoutes.some(route =>
    pathname === route || pathname.startsWith(route + '/')
  );

  // Fail-closed: If Supabase is not configured, deny access to protected routes
  // Public routes remain accessible for basic site functionality
  console.log('[Middleware] supabaseUrl check:', !!supabaseUrl, 'supabaseAnonKey check:', !!supabaseAnonKey);
  console.log('[Middleware] isProtectedRoute:', isProtectedRoute, 'isPublicRoute:', isPublicRoute, 'pathname:', pathname);
  if (!supabaseUrl || !supabaseAnonKey) {
    console.log('[Middleware] Config missing - taking fail-closed path');
    if (isProtectedRoute) {
      // Return a configuration error response for protected routes
      // Don't redirect API requests to HTML pages
      const isApiRequest = pathname.startsWith('/api/');
      if (isApiRequest) {
        return NextResponse.json(
          { error: 'Authentication service not configured' },
          { status: 503 }
        );
      }
      // For page requests, show a configuration error page
      console.log('[Middleware] Rewriting to config-error');
      return NextResponse.rewrite(new URL('/auth/config-error', request.url));
    }
    // Public routes accessible even without Supabase config
    console.log('[Middleware] Public route - next');
    return NextResponse.next();
  }

  // Create a Supabase client for the middleware using SSR cookie handling
  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  let supabase: ReturnType<typeof createServerClient>;
  try {
    supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
      // Explicitly set the cookie name to match what's being set by the signin API
      cookieOptions: {
        name: 'sb-127-auth-token',
      },
    });
    console.log('[Middleware] Supabase client created successfully');
  } catch (error) {
    // Invalid Supabase configuration (e.g., malformed URL, placeholder values)
    // Fail closed for protected routes
    console.error('[Middleware] Supabase client creation failed:', error);
    if (isProtectedRoute) {
      const isApiRequest = pathname.startsWith('/api/');
      if (isApiRequest) {
        return NextResponse.json(
          { error: 'Authentication service misconfigured' },
          { status: 503 }
        );
      }
      return NextResponse.rewrite(new URL('/auth/config-error', request.url));
    }
    return NextResponse.next();
  }

  // Refresh session if expired - required for Server Components
  let user: any = null;
  try {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    console.log('[Middleware] Auth user:', authUser ? authUser.id : 'null');
    user = authUser;
  } catch (error) {
    // Auth check failed - treat as unauthenticated
    console.error('[Middleware] Auth check failed:', error);
    user = null;
  }

  console.log('[Middleware] user:', user ? user.id : 'null');
  console.log('[Middleware] isProtectedRoute:', isProtectedRoute);

  // If accessing a protected route without a user, redirect to sign-in
  if (isProtectedRoute && !user) {
    const isApiRequest = pathname.startsWith('/api/');
    if (isApiRequest) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }
    const redirectUrl = new URL('/auth/signin', request.url);
    // Preserve the original URL to redirect back after sign-in
    redirectUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // If accessing sign-in/sign-up while already authenticated, redirect to dashboard
  if ((pathname === '/auth/signin' || pathname === '/auth/signup') && user) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // Allow public routes and authenticated access to protected routes
  return supabaseResponse;
}