/**
 * Phase 17: Health Check Endpoint
 * GET /api/health - Health check for load balancers and monitoring
 * GET /api/health/live - Liveness probe
 * GET /api/health/ready - Readiness probe
 */

import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';

import { logger } from '@/lib/monitoring';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: string;
  version: string;
  uptime: number;
  checks: Record<string, {
    status: 'healthy' | 'degraded' | 'unhealthy';
    latency?: number;
    message?: string;
    error?: string;
  }>;
}

async function checkDatabase(): Promise<HealthCheck['checks']['database']> {
  const start = Date.now();
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        status: 'unhealthy',
        message: 'Supabase configuration missing',
        latency: Date.now() - start,
      };
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { error } = await supabase.from('profiles').select('id').limit(1);

    if (error) {
      return {
        status: 'unhealthy',
        message: error.message,
        latency: Date.now() - start,
      };
    }

    return {
      status: 'healthy',
      latency: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start,
    };
  }
}

async function checkAuth(): Promise<HealthCheck['checks']['auth']> {
  const start = Date.now();
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        status: 'unhealthy',
        message: 'Supabase configuration missing',
        latency: Date.now() - start,
      };
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { error } = await supabase.auth.getSession();

    // Auth service is healthy if we can reach it (even if no session)
    if (error && error.message !== 'Auth session missing!') {
      return {
        status: 'degraded',
        message: error.message,
        latency: Date.now() - start,
      };
    }

    return {
      status: 'healthy',
      latency: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start,
    };
  }
}

async function checkStorage(): Promise<HealthCheck['checks']['storage']> {
  const start = Date.now();
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        status: 'unhealthy',
        message: 'Supabase configuration missing',
        latency: Date.now() - start,
      };
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { error } = await supabase.storage.listBuckets();

    if (error) {
      return {
        status: 'unhealthy',
        message: error.message,
        latency: Date.now() - start,
      };
    }

    return {
      status: 'healthy',
      latency: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start,
    };
  }
}

async function checkRealtime(): Promise<HealthCheck['checks']['realtime']> {
  const start = Date.now();
  try {
    if (!supabaseUrl || !supabaseAnonKey) {
      return {
        status: 'unhealthy',
        message: 'Supabase configuration missing',
        latency: Date.now() - start,
      };
    }

    // Check if we can create a realtime client
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const channel = supabase.channel('health-check');

    // Just verify the channel can be created
    const subscription = channel.subscribe();

    // Clean up immediately
    await supabase.removeChannel(channel);

    return {
      status: 'healthy',
      latency: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'degraded',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start,
    };
  }
}

async function checkAIProviders(): Promise<HealthCheck['checks']['ai']> {
  const start = Date.now();
  try {
    // Check Anthropic API key
    const anthropicKey = process.env.ANTHROPIC_API_KEY;
    if (!anthropicKey) {
      return {
        status: 'degraded',
        message: 'ANTHROPIC_API_KEY not configured',
        latency: Date.now() - start,
      };
    }

    // Check OpenAI API key
    const openaiKey = process.env.OPENAI_API_KEY;
    if (!openaiKey) {
      return {
        status: 'degraded',
        message: 'OPENAI_API_KEY not configured',
        latency: Date.now() - start,
      };
    }

    return {
      status: 'healthy',
      latency: Date.now() - start,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
      latency: Date.now() - start,
    };
  }
}

async function runAllChecks(): Promise<HealthCheck['checks']> {
  const [database, auth, storage, realtime, ai] = await Promise.all([
    checkDatabase(),
    checkAuth(),
    checkStorage(),
    checkRealtime(),
    checkAIProviders(),
  ]);

  return {
    database,
    auth,
    storage,
    realtime,
    ai,
  };
}

function determineOverallStatus(checks: HealthCheck['checks']): 'healthy' | 'degraded' | 'unhealthy' {
  const statuses = Object.values(checks).map(c => c.status);

  if (statuses.some(s => s === 'unhealthy')) {
    return 'unhealthy';
  }
  if (statuses.some(s => s === 'degraded')) {
    return 'degraded';
  }
  return 'healthy';
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const probe = searchParams.get('probe'); // 'live' | 'ready'

  const startTime = Date.now();
  const checks = await runAllChecks();
  const overallStatus = determineOverallStatus(checks);
  const totalLatency = Date.now() - startTime;

  const healthCheck: HealthCheck = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    version: process.env.APP_VERSION || '1.0.0',
    uptime: process.uptime(),
    checks,
  };

  // Set appropriate status code
  let statusCode = 200;
  if (overallStatus === 'degraded') {
    statusCode = 200; // Still OK for load balancer
  } else if (overallStatus === 'unhealthy') {
    statusCode = 503; // Service unavailable
  }

  // For liveness probe, just return OK if process is running
  if (probe === 'live') {
    return NextResponse.json(
      { status: 'alive', timestamp: new Date().toISOString() },
      { status: 200 }
    );
  }

  // For readiness probe, check critical dependencies
  if (probe === 'ready') {
    const criticalChecks = ['database', 'auth'];
    const criticalHealthy = criticalChecks.every(c => checks[c]?.status === 'healthy');

    if (!criticalHealthy) {
      return NextResponse.json(
        { status: 'not ready', timestamp: new Date().toISOString(), checks },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { status: 'ready', timestamp: new Date().toISOString() },
      { status: 200 }
    );
  }

  // Add timing header
  const response = NextResponse.json(healthCheck, { status: statusCode });
  response.headers.set('X-Health-Check-Duration', totalLatency.toString());
  response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');

  return response;
}