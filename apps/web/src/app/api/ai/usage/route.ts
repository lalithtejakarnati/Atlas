/**
 * Phase 9: AI Usage Tracking API
 * GET /api/ai/usage - Get user's AI usage statistics
 */

import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { createServerClient } from '@/lib/server/supabase-server';

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = await createServerClient(cookieStore);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days') ?? '30', 10);
    const provider = searchParams.get('provider');

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    let query = supabase
      .from('ai_usage_tracking')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', startDate.toISOString().split('T')[0])
      .order('date', { ascending: false });

    if (provider) {
      query = query.eq('provider', provider);
    }

    const { data: usage, error } = await query;

    if (error) {
      console.error('[AI Usage] Error fetching:', error);
      return NextResponse.json({ error: 'Failed to fetch usage' }, { status: 500 });
    }

    // Aggregate by date
    const dailyUsage = new Map<string, {
      tokensInput: number;
      tokensOutput: number;
      cost: number;
      requests: number;
    }>();

    for (const record of usage ?? []) {
      const date = record.date;
      const existing = dailyUsage.get(date) ?? { tokensInput: 0, tokensOutput: 0, cost: 0, requests: 0 };
      existing.tokensInput += record.tokens_input;
      existing.tokensOutput += record.tokens_output;
      existing.cost += Number(record.estimated_cost_usd);
      existing.requests += 1;
      dailyUsage.set(date, existing);
    }

    // Aggregate totals
    let totalTokensInput = 0;
    let totalTokensOutput = 0;
    let totalCost = 0;
    let totalRequests = 0;

    for (const day of dailyUsage.values()) {
      totalTokensInput += day.tokensInput;
      totalTokensOutput += day.tokensOutput;
      totalCost += day.cost;
      totalRequests += day.requests;
    }

    // Get cost limits
    const { data: costLimits } = await supabase
      .from('ai_cost_limits')
      .select('*')
      .eq('user_id', user.id)
      .single();

    // Get rate limits
    const { data: rateLimits } = await supabase
      .from('ai_rate_limits')
      .select('*')
      .eq('user_id', user.id)
      .single();

    return NextResponse.json({
      summary: {
        totalTokensInput,
        totalTokensOutput,
        totalTokens: totalTokensInput + totalTokensOutput,
        totalCost,
        totalRequests,
        periodDays: days,
      },
      daily: Array.from(dailyUsage.entries())
        .map(([date, data]) => ({ date, ...data }))
        .sort((a, b) => b.date.localeCompare(a.date)),
      limits: {
        cost: costLimits ?? { daily_usd: 5.00, monthly_usd: 50.00 },
        rate: rateLimits ?? {
          requests_per_minute: 30,
          tokens_per_minute: 50000,
          requests_per_hour: 200,
          tokens_per_hour: 200000,
          requests_per_day: 1000,
          tokens_per_day: 1000000,
        },
      },
    });
  } catch (error) {
    console.error('[AI Usage] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}