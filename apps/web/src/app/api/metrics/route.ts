/**
 * Phase 17: Metrics Endpoint
 * GET /api/metrics - Prometheus metrics endpoint
 * GET /api/metrics/json - JSON metrics endpoint
 */

import { NextRequest, NextResponse } from 'next/server';

import { getMetrics, getMetricsJson, startMetricsCollection } from '@/lib/monitoring';

// Start metrics collection on first request
let metricsStarted = false;

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (!metricsStarted) {
    startMetricsCollection();
    metricsStarted = true;
  }

  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format'); // 'json' | 'prometheus'

  if (format === 'json') {
    const metrics = getMetricsJson();
    return NextResponse.json(
      { metrics, timestamp: new Date().toISOString() },
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Content-Type': 'application/json',
        }
      }
    );
  }

  // Default to Prometheus format
  const metricsText = getMetrics();
  return new NextResponse(metricsText, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
}