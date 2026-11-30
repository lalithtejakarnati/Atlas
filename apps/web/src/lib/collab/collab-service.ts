/**
 * Phase 16: Collaborative Coding Service
 * Service layer for Yjs + Monaco, WebRTC signaling, Excalidraw, and Group AI Facilitator
 *
 * Server-side functions accept a Supabase client parameter (from createServerClient)
 * Client-side realtime functions use the browser Supabase client
 */

import type { SupabaseClient as SupabaseClientType } from '@supabase/supabase-js';

import type {
  CollabDocument,
  CreateCollabDocumentInput,
  UpdateCollabDocumentInput,
  WebRTCSignal,
  CreateWebRTCSignalInput,
  CollabPresence,
  PresenceUpdate,
  WhiteboardSnapshot,
  ExcalidrawState,
  AIFacilitatorConfig,
  AIFacilitatorContext,
  AIFacilitatorResponse,
  AIFacilitatorAction,
  AIFacilitatorRole,
  AIFacilitatorTrigger,
  CollabSession,
  CreateCollabSessionInput,
  CollabChannelConfig,
  CollabEvent,
  CollabEventType,
} from './types';

import { supabase as browserSupabase } from '@/lib/supabase';
import { createGroupAIService } from '@/lib/ai/group-ai-service';

// Type for Supabase client (server or client)
type SupabaseClient = SupabaseClientType<any, any, any>;

const handleError = (error: Error | null): never => {
  if (error) throw error;
  throw new Error('Unknown database error');
};

// ============================================================================
// YJS DOCUMENT MANAGEMENT
// ============================================================================

export async function createCollabDocument(
  supabase: SupabaseClient,
  input: CreateCollabDocumentInput,
  userId: string
): Promise<CollabDocument> {
  const { data, error } = await supabase
    .from('collab_documents')
    .insert({
      ...input,
      created_by: userId,
      content: input.content || '',
      version: 0,
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getCollabDocument(
  supabase: SupabaseClient,
  documentId: string
): Promise<CollabDocument | null> {
  const { data, error } = await supabase
    .from('collab_documents')
    .select('*')
    .eq('id', documentId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function getRoomCollabDocuments(
  supabase: SupabaseClient,
  roomId: string,
  type?: string
): Promise<CollabDocument[]> {
  let query = supabase
    .from('collab_documents')
    .select('*')
    .eq('room_id', roomId)
    .order('updated_at', { ascending: false });

  if (type) {
    query = query.eq('type', type);
  }

  const { data, error } = await query;

  if (error) handleError(error);
  return data ?? [];
}

export async function updateCollabDocument(
  supabase: SupabaseClient,
  documentId: string,
  input: UpdateCollabDocumentInput
): Promise<CollabDocument> {
  const updateData: Record<string, unknown> = { ...input };

  // Increment version if content or yjs_state changes
  if (input.content !== undefined || input.yjs_state !== undefined) {
    const { data: current } = await supabase
      .from('collab_documents')
      .select('version')
      .eq('id', documentId)
      .single();

    if (current) {
      updateData.version = current.version + 1;
    }
  }

  const { data, error } = await supabase
    .from('collab_documents')
    .update(updateData)
    .eq('id', documentId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function deleteCollabDocument(
  supabase: SupabaseClient,
  documentId: string
): Promise<void> {
  const { error } = await supabase
    .from('collab_documents')
    .delete()
    .eq('id', documentId);

  if (error) handleError(error);
}

// ============================================================================
// YJS STATE SYNCHRONIZATION
// ============================================================================

export async function saveYjsState(
  supabase: SupabaseClient,
  documentId: string,
  yjsState: Uint8Array,
  version: number
): Promise<void> {
  const { error } = await supabase
    .from('collab_documents')
    .update({
      yjs_state: Buffer.from(yjsState).toString('base64'),
      version,
      updated_at: new Date().toISOString(),
    })
    .eq('id', documentId);

  if (error) handleError(error);
}

export async function loadYjsState(
  supabase: SupabaseClient,
  documentId: string
): Promise<{ state: Uint8Array | null; version: number }> {
  const { data, error } = await supabase
    .from('collab_documents')
    .select('yjs_state, version')
    .eq('id', documentId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return { state: null, version: 0 };
    handleError(error);
  }

  if (!data?.yjs_state) return { state: null, version: data?.version || 0 };

  const state = Uint8Array.from(Buffer.from(data.yjs_state, 'base64'));
  return { state, version: data.version };
}

// ============================================================================
// WEBRTC SIGNALING
// ============================================================================

export async function createWebRTCSignal(
  supabase: SupabaseClient,
  input: CreateWebRTCSignalInput,
  userId: string
): Promise<WebRTCSignal> {
  const { data, error } = await supabase
    .from('webrtc_signals')
    .insert({
      ...input,
      sender_id: userId,
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getWebRTCSignals(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  since?: string
): Promise<WebRTCSignal[]> {
  let query = supabase
    .from('webrtc_signals')
    .select('*')
    .eq('room_id', roomId)
    .or(`target_id.is.null,target_id.eq.${userId}`)
    .order('created_at', { ascending: true });

  if (since) {
    query = query.gt('created_at', since);
  }

  const { data, error } = await query;

  if (error) handleError(error);
  return data ?? [];
}

export async function deleteWebRTCSignals(
  supabase: SupabaseClient,
  roomId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('webrtc_signals')
    .delete()
    .eq('room_id', roomId)
    .eq('sender_id', userId);

  if (error) handleError(error);
}

export async function deleteOldWebRTCSignals(
  supabase: SupabaseClient,
  roomId: string,
  olderThan: string
): Promise<void> {
  const { error } = await supabase
    .from('webrtc_signals')
    .delete()
    .eq('room_id', roomId)
    .lt('created_at', olderThan);

  if (error) handleError(error);
}

// ============================================================================
// PRESENCE MANAGEMENT
// ============================================================================

export async function upsertPresence(
  supabase: SupabaseClient,
  presence: Omit<CollabPresence, 'id' | 'created_at' | 'last_active'> & { last_active?: string }
): Promise<CollabPresence> {
  const { data, error } = await supabase
    .from('collab_presence')
    .upsert({
      ...presence,
      last_active: presence.last_active || new Date().toISOString(),
    }, {
      onConflict: 'room_id,user_id,document_id',
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function updatePresence(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  documentId: string | undefined,
  update: PresenceUpdate
): Promise<CollabPresence | null> {
  const { data, error } = await supabase
    .from('collab_presence')
    .update({
      ...update,
      last_active: new Date().toISOString(),
    })
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .eq('document_id', documentId || null)
    .select()
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function getPresence(
  supabase: SupabaseClient,
  roomId: string,
  documentId?: string
): Promise<CollabPresence[]> {
  let query = supabase
    .from('collab_presence')
    .select('*')
    .eq('room_id', roomId)
    .eq('status', 'active')
    .order('last_active', { ascending: false });

  if (documentId) {
    query = query.eq('document_id', documentId);
  }

  const { data, error } = await query;

  if (error) handleError(error);
  return data ?? [];
}

export async function removePresence(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  documentId?: string
): Promise<void> {
  const { error } = await supabase
    .from('collab_presence')
    .delete()
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .eq('document_id', documentId || null);

  if (error) handleError(error);
}

export async function cleanupStalePresence(
  supabase: SupabaseClient,
  roomId: string,
  olderThanMinutes: number = 5
): Promise<void> {
  const threshold = new Date(Date.now() - olderThanMinutes * 60 * 1000).toISOString();

  const { error } = await supabase
    .from('collab_presence')
    .delete()
    .eq('room_id', roomId)
    .lt('last_active', threshold);

  if (error) handleError(error);
}

// ============================================================================
// EXCALIDRAW WHITEBOARD
// ============================================================================

export async function saveWhiteboardSnapshot(
  supabase: SupabaseClient,
  documentId: string,
  state: ExcalidrawState,
  userId: string
): Promise<WhiteboardSnapshot> {
  // Get current version
  const { data: current } = await supabase
    .from('whiteboard_snapshots')
    .select('version')
    .eq('document_id', documentId)
    .order('version', { ascending: false })
    .limit(1)
    .single();

  const version = (current?.version || 0) + 1;

  const { data, error } = await supabase
    .from('whiteboard_snapshots')
    .insert({
      document_id: documentId,
      state,
      created_by: userId,
      version,
    })
    .select()
    .single();

  if (error) handleError(error);

  // Also update the document's content
  await updateCollabDocument(supabase, documentId, {
    content: JSON.stringify(state),
    version,
  });

  return data;
}

export async function getWhiteboardSnapshots(
  supabase: SupabaseClient,
  documentId: string,
  limit: number = 10
): Promise<WhiteboardSnapshot[]> {
  const { data, error } = await supabase
    .from('whiteboard_snapshots')
    .select('*')
    .eq('document_id', documentId)
    .order('version', { ascending: false })
    .limit(limit);

  if (error) handleError(error);
  return data ?? [];
}

export async function getLatestWhiteboardSnapshot(
  supabase: SupabaseClient,
  documentId: string
): Promise<WhiteboardSnapshot | null> {
  const { data, error } = await supabase
    .from('whiteboard_snapshots')
    .select('*')
    .eq('document_id', documentId)
    .order('version', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

// ============================================================================
// GROUP AI FACILITATOR
// ============================================================================

export async function getAIFacilitatorConfig(
  supabase: SupabaseClient,
  roomId: string
): Promise<AIFacilitatorConfig | null> {
  const { data, error } = await supabase
    .from('ai_facilitator_configs')
    .select('*')
    .eq('room_id', roomId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function upsertAIFacilitatorConfig(
  supabase: SupabaseClient,
  roomId: string,
  config: Partial<AIFacilitatorConfig>,
  userId: string
): Promise<AIFacilitatorConfig> {
  const { data, error } = await supabase
    .from('ai_facilitator_configs')
    .upsert({
      room_id: roomId,
      ...config,
      updated_by: userId,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'room_id',
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function createAIFacilitatorAction(
  supabase: SupabaseClient,
  action: Omit<AIFacilitatorAction, 'id' | 'created_at' | 'executed' | 'result'>
): Promise<AIFacilitatorAction> {
  const { data, error } = await supabase
    .from('ai_facilitator_actions')
    .insert({
      ...action,
      executed: false,
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getAIFacilitatorActions(
  supabase: SupabaseClient,
  roomId: string,
  sessionId?: string,
  limit: number = 50
): Promise<AIFacilitatorAction[]> {
  let query = supabase
    .from('ai_facilitator_actions')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (sessionId) {
    query = query.eq('session_id', sessionId);
  }

  const { data, error } = await query;

  if (error) handleError(error);
  return data ?? [];
}

export async function markAIFacilitatorActionExecuted(
  supabase: SupabaseClient,
  actionId: string,
  result: Record<string, unknown>
): Promise<void> {
  const { error } = await supabase
    .from('ai_facilitator_actions')
    .update({
      executed: true,
      result,
    })
    .eq('id', actionId);

  if (error) handleError(error);
}

// Group AI Facilitator core logic - Production implementation using GroupAIService
export async function runGroupAIFacilitator(
  supabase: SupabaseClient,
  context: AIFacilitatorContext,
  userId: string
): Promise<AIFacilitatorResponse[]> {
  const config = await getAIFacilitatorConfig(supabase, context.roomId);

  if (!config?.enabled) return [];

  try {
    // Create and initialize the Group AI Service
    const groupAI = await createGroupAIService(
      supabase,
      context.roomId,
      userId,
      context.sessionId,
      {
        enabled: config.enabled,
        roles: config.roles as any,
        triggers: config.triggers as any,
        interval_minutes: config.interval_minutes,
        message_threshold: config.message_threshold,
        silence_threshold_minutes: config.silence_threshold_minutes,
        model: config.model,
        temperature: config.temperature,
        system_prompt: config.system_prompt,
        max_context_messages: config.max_context_messages || 50,
        cost_limit_usd_per_session: config.cost_limit_usd_per_session || 5.0,
        created_by: userId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        updated_by: userId,
      }
    );

    // Convert context to the format expected by GroupAIService
    const facilitatorContext = await groupAI.getContext();

    // Run the facilitator with automatic role selection
    const results = await groupAI.runFacilitator(facilitatorContext, 'manual');

    // Convert results to AIFacilitatorResponse format
    const responses: AIFacilitatorResponse[] = results.map(result => ({
      role: result.action.role,
      content: result.response.content,
      type: result.response.type,
      capability: result.response.capability,
      metadata: {
        model: config.model || 'claude-3-5-sonnet',
        temperature: config.temperature || 0.7,
        tokensUsed: result.tokensUsed,
        costUsd: result.costUsd,
        latencyMs: result.action.latency_ms,
      },
    }));

    // Log each action
    for (const result of results) {
      await createAIFacilitatorAction(supabase, {
        room_id: context.roomId,
        session_id: context.sessionId,
        trigger: result.action.trigger,
        role: result.action.role,
        capability: result.action.capability,
        context: result.action.context as any,
        response: result.response,
      });
    }

    return responses;
  } catch (error) {
    console.error('Group AI Facilitator error:', error);
    // Return empty array on failure to not break the collaborative session
    return [];
  }
}

/**
 * Generate a summary of the current session using the Group AI Facilitator
 * Replaces the mock implementation in room-service.ts
 */
export async function generateGroupAISummary(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string
): Promise<string> {
  try {
    const config = await getAIFacilitatorConfig(supabase, roomId);
    if (!config?.enabled) return '';

    const groupAI = await createGroupAIService(supabase, roomId, userId, sessionId);
    const context = await groupAI.getContext();
    const result = await groupAI.generateSummary(context);

    return result.response.content;
  } catch (error) {
    console.error('Group AI Summary error:', error);
    return '';
  }
}

/**
 * Generate suggestions for next activities using the Group AI Facilitator
 * Replaces the mock implementation in room-service.ts
 */
export async function generateGroupAISuggestions(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string
): Promise<string[]> {
  try {
    const config = await getAIFacilitatorConfig(supabase, roomId);
    if (!config?.enabled) return [];

    const groupAI = await createGroupAIService(supabase, roomId, userId, sessionId);
    const context = await groupAI.getContext();
    const result = await groupAI.generateSuggestions(context);

    // Parse suggestions from the response
    const content = result.response.content;
    return content.split('\n').filter(line => line.trim()).map(line => line.trim());
  } catch (error) {
    console.error('Group AI Suggestions error:', error);
    return [];
  }
}

/**
 * Get the Group AI Facilitator context for a room
 * Replaces the mock implementation in room-service.ts
 */
export async function getGroupAIContext(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string
): Promise<AIFacilitatorContext> {
  const groupAI = await createGroupAIService(supabase, roomId, userId, sessionId);
  return groupAI.getContext();
}

// ============================================================================
// COLLABORATIVE SESSIONS
// ============================================================================

export async function createCollabSession(
  supabase: SupabaseClient,
  input: CreateCollabSessionInput,
  userId: string
): Promise<CollabSession> {
  const { data, error } = await supabase
    .from('collab_sessions')
    .insert({
      ...input,
      host_id: userId,
      status: 'scheduled',
      max_participants: input.max_participants || 20,
      settings: {
        allow_voice: true,
        allow_video: true,
        allow_screen_share: true,
        recording_enabled: false,
        ai_facilitator: {
          enabled: false,
          roles: [],
          triggers: [],
        },
        ...input.settings,
      },
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getCollabSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<CollabSession | null> {
  const { data, error } = await supabase
    .from('collab_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function getRoomCollabSessions(
  supabase: SupabaseClient,
  roomId: string,
  status?: string
): Promise<CollabSession[]> {
  let query = supabase
    .from('collab_sessions')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;

  if (error) handleError(error);
  return data ?? [];
}

export async function updateCollabSession(
  supabase: SupabaseClient,
  sessionId: string,
  updates: Partial<CollabSession>
): Promise<CollabSession> {
  const { data, error } = await supabase
    .from('collab_sessions')
    .update(updates)
    .eq('id', sessionId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function startCollabSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<CollabSession> {
  return updateCollabSession(supabase, sessionId, {
    status: 'active',
    started_at: new Date().toISOString(),
  });
}

export async function endCollabSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<CollabSession> {
  return updateCollabSession(supabase, sessionId, {
    status: 'ended',
    ended_at: new Date().toISOString(),
  });
}

// ============================================================================
// CLIENT-SIDE REALTIME SUBSCRIPTIONS
// ============================================================================

export function subscribeToCollabEvents(
  config: CollabChannelConfig,
  callbacks: {
    onDocumentChange?: (event: CollabEvent) => void;
    onPresenceUpdate?: (event: CollabEvent) => void;
    onWebRTCSignal?: (event: CollabEvent) => void;
    onWhiteboardChange?: (event: CollabEvent) => void;
    onAIFacilitatorAction?: (event: CollabEvent) => void;
    onUserJoin?: (event: CollabEvent) => void;
    onUserLeave?: (event: CollabEvent) => void;
  }
) {
  if (!browserSupabase) {
    console.warn('Supabase client not available for realtime subscriptions');
    return { unsubscribe: () => {} };
  }

  const channelName = `collab:${config.room_id}${config.session_id ? `:${config.session_id}` : ''}${config.document_id ? `:${config.document_id}` : ''}`;

  const channel = browserSupabase.channel(channelName, {
    config: {
      presence: {
        key: config.user_id,
      },
    },
  });

  // Subscribe to document changes
  channel
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'collab_documents',
        filter: `room_id=eq.${config.room_id}`,
      },
      (payload: { new?: { id?: string }; old?: { id?: string } }) => {
        callbacks.onDocumentChange?.({
          type: 'document_change',
          payload,
          sender_id: config.user_id,
          timestamp: new Date().toISOString(),
          document_id: payload.new?.id || payload.old?.id,
          session_id: config.session_id,
        });
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'collab_presence',
        filter: `room_id=eq.${config.room_id}`,
      },
      (payload: { eventType: string; new: any; old: any }) => {
        if (payload.eventType === 'INSERT') {
          callbacks.onUserJoin?.({
            type: 'user_join',
            payload: payload.new,
            sender_id: payload.new.user_id,
            timestamp: new Date().toISOString(),
            document_id: payload.new.document_id,
            session_id: config.session_id,
          });
        } else if (payload.eventType === 'DELETE') {
          callbacks.onUserLeave?.({
            type: 'user_leave',
            payload: payload.old,
            sender_id: payload.old.user_id,
            timestamp: new Date().toISOString(),
            document_id: payload.old.document_id,
            session_id: config.session_id,
          });
        } else {
          callbacks.onPresenceUpdate?.({
            type: 'presence_update',
            payload: payload.new,
            sender_id: payload.new.user_id,
            timestamp: new Date().toISOString(),
            document_id: payload.new.document_id,
            session_id: config.session_id,
          });
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'webrtc_signals',
        filter: `room_id=eq.${config.room_id}`,
      },
      (payload: { new: any }) => {
        // Only process signals for this user or broadcast
        if (!payload.new.target_id || payload.new.target_id === config.user_id) {
          callbacks.onWebRTCSignal?.({
            type: 'webrtc_signal',
            payload: payload.new,
            sender_id: payload.new.sender_id,
            timestamp: new Date().toISOString(),
            session_id: config.session_id,
          });
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'whiteboard_snapshots',
        filter: `document_id=eq.${config.document_id}`,
      },
      (payload: { new: any }) => {
        callbacks.onWhiteboardChange?.({
          type: 'whiteboard_change',
          payload,
          sender_id: config.user_id,
          timestamp: new Date().toISOString(),
          document_id: config.document_id,
          session_id: config.session_id,
        });
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'ai_facilitator_actions',
        filter: `room_id=eq.${config.room_id}`,
      },
      (payload: { new: any }) => {
        callbacks.onAIFacilitatorAction?.({
          type: 'ai_facilitator_action',
          payload: payload.new,
          sender_id: 'ai_facilitator',
          timestamp: new Date().toISOString(),
          session_id: config.session_id,
        });
      }
    )
    .subscribe();

  // Track presence
  channel.track({
    user_id: config.user_id,
    user_name: config.user_name,
    user_avatar: config.user_avatar,
    user_color: config.user_color,
    room_id: config.room_id,
    session_id: config.session_id,
    document_id: config.document_id,
    status: 'active',
    last_active: new Date().toISOString(),
  });

  return {
    unsubscribe: () => {
      channel.unsubscribe();
    },
    channel,
  };
}

export function unsubscribeFromCollabChannel(channel: ReturnType<typeof subscribeToCollabEvents>['channel']) {
  channel?.unsubscribe();
}