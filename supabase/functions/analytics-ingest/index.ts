import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface IngestRequest {
  events: Array<{
    event_type: string;
    payload: Record<string, unknown>;
    timestamp: string;
    session_id: string;
    page_url: string;
    page_path: string;
    client_info: Record<string, unknown>;
    context_type?: string;
    context_id?: string;
  }>;
}

const ALLOWED_EVENT_TYPES = new Set([
  'pilot_started',
  'onboarding_started',
  'onboarding_step_completed',
  'onboarding_completed',
  'journey_selected',
  'lesson_started',
  'lesson_completed',
  'exercise_started',
  'exercise_completed',
  'code_execution_started',
  'code_execution_succeeded',
  'code_execution_failed',
  'sql_execution_started',
  'sql_execution_succeeded',
  'sql_execution_failed',
  'hint_requested',
  'project_started',
  'project_submitted',
  'assessment_started',
  'assessment_submitted',
  'feedback_submitted',
  'error_boundary_caught',
  'session_returned',
  'page_view',
]);

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  // Verify auth
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Invalid token' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  try {
    const body: IngestRequest = await req.json();
    const { events } = body;

    if (!Array.isArray(events) || events.length === 0) {
      return new Response(JSON.stringify({ error: 'No events provided' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Validate each event
    const validEvents = [];
    const now = new Date().toISOString();

    for (const event of events) {
      // Validate event type
      if (!ALLOWED_EVENT_TYPES.has(event.event_type)) {
        console.warn('[Analytics Ingest] Rejected unknown event_type:', event.event_type);
        continue;
      }

      // Validate timestamp (not too far in past/future)
      const eventTime = new Date(event.timestamp).getTime();
      const nowTime = new Date(now).getTime();
      if (Math.abs(nowTime - eventTime) > 24 * 60 * 60 * 1000) {
        console.warn('[Analytics Ingest] Rejected event with suspicious timestamp:', event.timestamp);
        continue;
      }

      // Validate required fields
      if (!event.session_id || !event.page_url || !event.page_path) {
        console.warn('[Analytics Ingest] Rejected event missing required fields');
        continue;
      }

      // Check user's cohort membership for cohort_id
      let cohortId: string | null = null;
      if (event.context_type && event.context_id) {
        // Could infer cohort from context, but safer to look up
        const { data: participant } = await supabase
          .from('pilot_participants')
          .select('cohort_id')
          .eq('user_id', user.id)
          .maybeSingle();
        cohortId = participant?.cohort_id || null;
      }

      validEvents.push({
        user_id: user.id,
        cohort_id: cohortId,
        session_id: event.session_id,
        event_type: event.event_type,
        payload: event.payload,
        page_url: event.page_url,
        page_path: event.page_path,
        client_info: event.client_info,
        created_at: event.timestamp, // Use client timestamp for ordering
      });
    }

    if (validEvents.length === 0) {
      return new Response(JSON.stringify({ error: 'No valid events' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Batch insert
    const { error: insertError } = await supabase
      .from('analytics_events')
      .insert(validEvents);

    if (insertError) {
      console.error('[Analytics Ingest] Insert error:', insertError);
      return new Response(JSON.stringify({ error: 'Failed to store events' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    return new Response(JSON.stringify({
      success: true,
      stored: validEvents.length,
      rejected: events.length - validEvents.length
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('[Analytics Ingest] Unexpected error:', err);
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});