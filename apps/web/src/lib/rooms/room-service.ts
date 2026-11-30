/**
 * Phase 15: Learning Rooms Service
 * Service layer for learning rooms, memberships, messages, sessions, and moderation
 *
 * Server-side functions accept a Supabase client parameter (from createServerClient)
 * Client-side realtime functions use the browser Supabase client
 */

import type { SupabaseClient as SupabaseClientType } from '@supabase/supabase-js';
type SupabaseClient = SupabaseClientType<any, any, any>;

import { supabase as browserSupabase } from '@/lib/supabase';

import type {
  LearningRoom,
  RoomMembership,
  RoomInvitation,
  RoomMessage,
  RoomSession,
  RoomSessionRegistration,
  RoomModeration,
  RoomReport,
  RoomType,
  RoomRole,
  RoomMembershipStatus,
  RoomInvitationStatus,
  RoomSessionStatus,
  RoomRegistrationStatus,
  ModerationActionType,
  ReportStatus,
  LearningRoomSettings,
  NotificationLevel,
} from './types';

import type { AIFacilitatorContext } from '@/lib/collab/types';

import {
  getGroupAIContext as getGroupAIContextCollab,
  generateGroupAISummary as generateGroupAISummaryCollab,
  generateGroupAISuggestions as generateGroupAISuggestionsCollab,
} from '@/lib/collab';


// Re-export types
export type {
  LearningRoom,
  RoomMembership,
  RoomInvitation,
  RoomMessage,
  RoomSession,
  RoomSessionRegistration,
  RoomModeration,
  RoomReport,
  RoomType,
  RoomRole,
  RoomMembershipStatus,
  RoomInvitationStatus,
  RoomSessionStatus,
  RoomRegistrationStatus,
  ModerationActionType,
  ReportStatus,
  LearningRoomSettings,
  NotificationLevel,
} from './types';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function handleError(error: Error | null): never {
  if (error) throw error;
  throw new Error('Unknown error');
}

// ============================================================================
// ROOM CRUD OPERATIONS (Server-side - require Supabase client)
// ============================================================================

export interface CreateRoomInput {
  name: string;
  description?: string;
  room_type?: RoomType;
  subject?: string;
  technologies?: string[];
  skill_level?: 'beginner' | 'intermediate' | 'advanced' | 'mixed';
  max_members?: number;
  is_nsfw?: boolean;
  requires_approval?: boolean;
  avatar_url?: string;
  cover_url?: string;
  rules?: string;
  tags?: string[];
  settings?: Partial<LearningRoomSettings>;
}

export interface UpdateRoomInput {
  name?: string;
  description?: string;
  room_type?: RoomType;
  subject?: string;
  technologies?: string[];
  skill_level?: 'beginner' | 'intermediate' | 'advanced' | 'mixed';
  max_members?: number;
  is_active?: boolean;
  is_nsfw?: boolean;
  requires_approval?: boolean;
  avatar_url?: string;
  cover_url?: string;
  rules?: string;
  tags?: string[];
  settings?: Partial<LearningRoomSettings>;
}

export interface RoomFilters {
  room_type?: RoomType;
  subject?: string;
  technologies?: string[];
  skill_level?: string;
  search?: string;
  tags?: string[];
  is_active?: boolean;
  owner_id?: string;
  member_id?: string;
  limit?: number;
  offset?: number;
  sort_by?: 'created_at' | 'last_activity_at' | 'member_count' | 'name';
  sort_order?: 'asc' | 'desc';
}

export async function createRoom(
  supabase: SupabaseClient,
  input: CreateRoomInput,
  userId: string
): Promise<LearningRoom> {
  const insertData = {
    ...input,
    owner_id: userId,
    settings: {
      allowVoice: false,
      allowVideo: false,
      allowScreenShare: false,
      allowFileUpload: false,
      messageRetentionDays: 30,
      autoDeleteInactiveDays: 90,
      welcomeMessage: '',
      aiFacilitatorEnabled: true,
      ...input.settings,
    },
  } as any;

  const { data, error } = await supabase
    .from('learning_rooms')
    .insert(insertData)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getRoom(
  supabase: SupabaseClient,
  roomId: string
): Promise<LearningRoom | null> {
  const { data, error } = await supabase
    .from('learning_rooms')
    .select('*')
    .eq('id', roomId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function getRooms(
  supabase: SupabaseClient,
  filters: RoomFilters = {}
): Promise<LearningRoom[]> {
  let query = supabase
    .from('learning_rooms')
    .select('*')
    .eq('is_active', filters.is_active ?? true)
    .is('deleted_at', null);

  if (filters.room_type) query = query.eq('room_type', filters.room_type);
  if (filters.subject) query = query.ilike('subject', `%${filters.subject}%`);
  if (filters.technologies?.length) query = query.overlaps('technologies', filters.technologies);
  if (filters.skill_level) query = query.eq('skill_level', filters.skill_level);
  if (filters.tags?.length) query = query.overlaps('tags', filters.tags);
  if (filters.owner_id) query = query.eq('owner_id', filters.owner_id);
  if (filters.search) {
    query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
  }

  const sortBy = filters.sort_by ?? 'last_activity_at';
  const sortOrder = filters.sort_order ?? 'desc';
  query = query.order(sortBy, { ascending: sortOrder === 'asc' });

  if (filters.limit) query = query.limit(filters.limit);
  if (filters.offset) query = query.range(filters.offset, filters.offset + (filters.limit ?? 20) - 1);

  const { data, error } = await query;
  if (error) handleError(error);
  return data ?? [];
}

export async function updateRoom(
  supabase: SupabaseClient,
  roomId: string,
  input: UpdateRoomInput
): Promise<LearningRoom> {
  const { data, error } = await supabase
    .from('learning_rooms')
    .update(input as any)
    .eq('id', roomId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function deleteRoom(
  supabase: SupabaseClient,
  roomId: string
): Promise<void> {
  const { error } = await supabase
    .from('learning_rooms')
    .update({ deleted_at: new Date().toISOString(), is_active: false })
    .eq('id', roomId);

  if (error) handleError(error);
}

export async function getUserRooms(
  supabase: SupabaseClient,
  userId: string
): Promise<LearningRoom[]> {
  const { data, error } = await supabase
    .from('active_learning_rooms')
    .select('*')
    .eq('user_id', userId);

  if (error) handleError(error);
  return data ?? [];
}

// ============================================================================
// MEMBERSHIP OPERATIONS (Server-side)
// ============================================================================

export interface JoinRoomInput {
  room_id: string;
}

export async function joinRoom(
  supabase: SupabaseClient,
  input: JoinRoomInput,
  userId: string
): Promise<RoomMembership> {
  const { data, error } = await supabase
    .from('room_memberships')
    .upsert({
      room_id: input.room_id,
      user_id: userId,
      role: 'member',
      status: 'active',
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function leaveRoom(
  supabase: SupabaseClient,
  roomId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('room_memberships')
    .update({ status: 'left', left_at: new Date().toISOString() })
    .eq('room_id', roomId)
    .eq('user_id', userId);

  if (error) handleError(error);
}

export async function getRoomMembers(
  supabase: SupabaseClient,
  roomId: string
): Promise<RoomMembership[]> {
  const { data, error } = await supabase
    .from('room_memberships')
    .select('*')
    .eq('room_id', roomId)
    .eq('status', 'active')
    .order('joined_at', { ascending: true });

  if (error) handleError(error);
  return data ?? [];
}

export async function getUserMembership(
  supabase: SupabaseClient,
  roomId: string,
  userId: string
): Promise<RoomMembership | null> {
  const { data, error } = await supabase
    .from('room_memberships')
    .select('*')
    .eq('room_id', roomId)
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function updateMembershipRole(
  supabase: SupabaseClient,
  roomId: string,
  targetUserId: string,
  role: RoomRole
): Promise<RoomMembership> {
  const { data, error } = await supabase
    .from('room_memberships')
    .update({ role })
    .eq('room_id', roomId)
    .eq('user_id', targetUserId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function updateMembershipStatus(
  supabase: SupabaseClient,
  roomId: string,
  targetUserId: string,
  status: RoomMembership['status'],
  options?: { muted_until?: string; banned_until?: string; ban_reason?: string }
): Promise<RoomMembership> {
  const { data, error } = await supabase
    .from('room_memberships')
    .update({ status, ...options })
    .eq('room_id', roomId)
    .eq('user_id', targetUserId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function updateNotificationLevel(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  level: NotificationLevel
): Promise<void> {
  const { error } = await supabase
    .from('room_memberships')
    .update({ notification_level: level })
    .eq('room_id', roomId)
    .eq('user_id', userId);

  if (error) handleError(error);
}

export async function markMessagesAsRead(
  supabase: SupabaseClient,
  roomId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('room_memberships')
    .update({ last_read_at: new Date().toISOString() })
    .eq('room_id', roomId)
    .eq('user_id', userId);

  if (error) handleError(error);
}

// ============================================================================
// INVITATION OPERATIONS (Server-side)
// ============================================================================

export interface CreateInvitationInput {
  room_id: string;
  invitee_id?: string;
  invitee_email?: string;
  role?: RoomRole;
  message?: string;
  expires_at?: string;
}

export async function createInvitation(
  supabase: SupabaseClient,
  input: CreateInvitationInput,
  inviterId: string
): Promise<RoomInvitation> {
  const { data, error } = await supabase
    .from('room_invitations')
    .insert({
      ...input,
      inviter_id: inviterId,
      role: input.role ?? 'member',
      expires_at: input.expires_at ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getInvitations(
  supabase: SupabaseClient,
  userId: string,
  roomId?: string
): Promise<RoomInvitation[]> {
  let query = supabase
    .from('room_invitations')
    .select('*')
    .or(`inviter_id.eq.${userId},invitee_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (roomId) query = query.eq('room_id', roomId);

  const { data, error } = await query;
  if (error) handleError(error);
  return data ?? [];
}

export async function acceptInvitation(
  supabase: SupabaseClient,
  invitationId: string,
  userId: string
): Promise<RoomInvitation> {
  // Get invitation first
  const { data: invitation, error: invError } = await supabase
    .from('room_invitations')
    .select('*')
    .eq('id', invitationId)
    .eq('invitee_id', userId)
    .single();

  if (invError) handleError(invError);
  if (invitation.status !== 'pending') throw new Error('Invitation not pending');

  // Update invitation
  const { data, error } = await supabase
    .from('room_invitations')
    .update({ status: 'accepted', accepted_at: new Date().toISOString() })
    .eq('id', invitationId)
    .select()
    .single();

  if (error) handleError(error);

  // Create membership
  await joinRoom(supabase, { room_id: invitation.room_id }, userId);

  return data;
}

export async function declineInvitation(
  supabase: SupabaseClient,
  invitationId: string,
  userId: string
): Promise<RoomInvitation> {
  const { data, error } = await supabase
    .from('room_invitations')
    .update({ status: 'declined', declined_at: new Date().toISOString() })
    .eq('id', invitationId)
    .eq('invitee_id', userId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function cancelInvitation(
  supabase: SupabaseClient,
  invitationId: string,
  inviterId: string
): Promise<void> {
  const { error } = await supabase
    .from('room_invitations')
    .update({ status: 'expired' })
    .eq('id', invitationId)
    .eq('inviter_id', inviterId);

  if (error) handleError(error);
}

// ============================================================================
// MESSAGE OPERATIONS (Server-side)
// ============================================================================

export interface SendMessageInput {
  room_id: string;
  content: string;
  message_type?: RoomMessage['message_type'];
  reply_to_id?: string;
  metadata?: Record<string, unknown>;
}

export async function sendMessage(
  supabase: SupabaseClient,
  input: SendMessageInput,
  userId: string
): Promise<RoomMessage> {
  const { data, error } = await supabase
    .from('room_messages')
    .insert({
      ...input,
      user_id: userId,
      message_type: input.message_type ?? 'text',
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export interface GetMessagesInput {
  room_id: string;
  limit?: number;
  before?: string;
  after?: string;
  message_type?: RoomMessage['message_type'];
}

export async function getMessages(
  supabase: SupabaseClient,
  input: GetMessagesInput
): Promise<RoomMessage[]> {
  let query = supabase
    .from('room_messages')
    .select('*')
    .eq('room_id', input.room_id)
    .eq('is_deleted', false)
    .order('created_at', { ascending: false });

  if (input.before) query = query.lt('created_at', input.before);
  if (input.after) query = query.gt('created_at', input.after);
  if (input.message_type) query = query.eq('message_type', input.message_type);
  if (input.limit) query = query.limit(input.limit);

  const { data, error } = await query;
  if (error) handleError(error);
  return (data ?? []).reverse();
}

export async function editMessage(
  supabase: SupabaseClient,
  messageId: string,
  content: string,
  userId: string
): Promise<RoomMessage> {
  const { data, error } = await supabase
    .from('room_messages')
    .update({
      content,
      is_edited: true,
      edited_at: new Date().toISOString(),
    })
    .eq('id', messageId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function deleteMessage(
  supabase: SupabaseClient,
  messageId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('room_messages')
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: userId,
    })
    .eq('id', messageId);

  if (error) handleError(error);
}

// ============================================================================
// SESSION OPERATIONS (Server-side)
// ============================================================================

export interface CreateSessionInput {
  room_id: string;
  title: string;
  description?: string;
  session_type?: RoomSession['session_type'];
  scheduled_at: string;
  duration_minutes?: number;
  max_capacity?: number;
  is_recorded?: boolean;
  ai_facilitator_plan?: Record<string, unknown>;
  session_settings?: Partial<RoomSession['session_settings']>;
  tags?: string[];
}

export async function createSession(
  supabase: SupabaseClient,
  input: CreateSessionInput,
  hostId: string
): Promise<RoomSession> {
  const { data, error } = await supabase
    .from('room_sessions')
    .insert({
      ...input,
      host_id: hostId,
      session_settings: {
        allowChat: true,
        allowVoice: false,
        allowVideo: false,
        allowScreenShare: false,
        moderationMode: 'standard',
        ...input.session_settings,
      },
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<RoomSession | null> {
  const { data, error } = await supabase
    .from('room_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    handleError(error);
  }
  return data;
}

export async function getRoomSessions(
  supabase: SupabaseClient,
  roomId: string,
  status?: RoomSessionStatus
): Promise<RoomSession[]> {
  let query = supabase
    .from('room_sessions')
    .select('*')
    .eq('room_id', roomId)
    .is('deleted_at', null)
    .order('scheduled_at', { ascending: true });

  if (status) query = query.eq('status', status);

  const { data, error } = await query;
  if (error) handleError(error);
  return data ?? [];
}

export async function getUpcomingSessions(
  supabase: SupabaseClient,
  limit = 20
): Promise<RoomSession[]> {
  const { data, error } = await supabase
    .from('upcoming_room_sessions')
    .select('*')
    .limit(limit);

  if (error) handleError(error);
  return data ?? [];
}

export async function updateSession(
  supabase: SupabaseClient,
  sessionId: string,
  input: Partial<CreateSessionInput> & { status?: RoomSessionStatus; deleted_at?: string }
): Promise<RoomSession> {
  const { data, error } = await supabase
    .from('room_sessions')
    .update(input)
    .eq('id', sessionId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function startSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<RoomSession> {
  const { data, error } = await supabase
    .from('room_sessions')
    .update({
      status: 'live',
      started_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function endSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<RoomSession> {
  const { data, error } = await supabase
    .from('room_sessions')
    .update({
      status: 'completed',
      ended_at: new Date().toISOString(),
    })
    .eq('id', sessionId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function cancelSession(
  supabase: SupabaseClient,
  sessionId: string
): Promise<RoomSession> {
  const { data, error } = await supabase
    .from('room_sessions')
    .update({ status: 'cancelled' })
    .eq('id', sessionId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

// ============================================================================
// REGISTRATION OPERATIONS (Server-side)
// ============================================================================

export async function registerForSession(
  supabase: SupabaseClient,
  sessionId: string,
  userId: string
): Promise<RoomSessionRegistration> {
  const { data, error } = await supabase
    .from('room_session_registrations')
    .insert({
      session_id: sessionId,
      user_id: userId,
      status: 'registered',
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function cancelRegistration(
  supabase: SupabaseClient,
  sessionId: string,
  userId: string
): Promise<void> {
  const { error } = await supabase
    .from('room_session_registrations')
    .update({ status: 'cancelled', cancelled_at: new Date().toISOString() })
    .eq('session_id', sessionId)
    .eq('user_id', userId);

  if (error) handleError(error);
}

export async function getSessionRegistrations(
  supabase: SupabaseClient,
  sessionId: string
): Promise<RoomSessionRegistration[]> {
  const { data, error } = await supabase
    .from('room_session_registrations')
    .select('*')
    .eq('session_id', sessionId)
    .order('registered_at', { ascending: true });

  if (error) handleError(error);
  return data ?? [];
}

export async function getUserRegistrations(
  supabase: SupabaseClient,
  userId: string
): Promise<RoomSessionRegistration[]> {
  const { data, error } = await supabase
    .from('room_session_registrations')
    .select('*, room_sessions!inner(*)')
    .eq('user_id', userId)
    .order('registered_at', { ascending: false });

  if (error) handleError(error);
  return data ?? [];
}

export async function submitSessionFeedback(
  supabase: SupabaseClient,
  sessionId: string,
  userId: string,
  rating: number,
  feedback?: string
): Promise<RoomSessionRegistration> {
  const { data, error } = await supabase
    .from('room_session_registrations')
    .update({
      status: 'attended',
      attended_at: new Date().toISOString(),
      feedback_rating: rating,
      feedback_text: feedback,
    })
    .eq('session_id', sessionId)
    .eq('user_id', userId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

// ============================================================================
// MODERATION OPERATIONS (Server-side)
// ============================================================================

export interface CreateModerationActionInput {
  room_id: string;
  target_user_id: string;
  action: ModerationActionType;
  reason: string;
  duration_minutes?: number;
  related_message_id?: string;
}

export async function createModerationAction(
  supabase: SupabaseClient,
  input: CreateModerationActionInput,
  moderatorId: string
): Promise<RoomModeration> {
  const expiresAt = input.duration_minutes
    ? new Date(Date.now() + input.duration_minutes * 60 * 1000).toISOString()
    : null;

  const { data, error } = await supabase
    .from('room_moderation')
    .insert({
      ...input,
      moderator_id: moderatorId,
      expires_at: expiresAt,
    })
    .select()
    .single();

  if (error) handleError(error);

  // Apply the action to membership if needed
  if (input.action === 'mute' || input.action === 'ban') {
    await updateMembershipStatus(supabase, input.room_id, input.target_user_id,
      input.action === 'mute' ? 'muted' : 'banned',
      { muted_until: expiresAt ?? undefined, banned_until: expiresAt ?? undefined }
    );
  }

  return data;
}

export async function getModerationActions(
  supabase: SupabaseClient,
  roomId: string
): Promise<RoomModeration[]> {
  const { data, error } = await supabase
    .from('room_moderation')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false });

  if (error) handleError(error);
  return data ?? [];
}

export interface CreateReportInput {
  room_id: string;
  reported_user_id?: string;
  reported_message_id?: string;
  report_type: 'harassment' | 'spam' | 'inappropriate_content' | 'cheating' | 'other';
  description?: string;
}

export async function createReport(
  supabase: SupabaseClient,
  input: CreateReportInput,
  reporterId: string
): Promise<RoomReport> {
  const { data, error } = await supabase
    .from('room_reports')
    .insert({
      ...input,
      reporter_id: reporterId,
    })
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

export async function getReports(
  supabase: SupabaseClient,
  roomId: string
): Promise<RoomReport[]> {
  const { data, error } = await supabase
    .from('room_reports')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false });

  if (error) handleError(error);
  return data ?? [];
}

export async function resolveReport(
  supabase: SupabaseClient,
  reportId: string,
  resolution: string,
  reviewerId: string,
  actionTaken?: ModerationActionType
): Promise<RoomReport> {
  const { data, error } = await supabase
    .from('room_reports')
    .update({
      status: 'resolved',
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
      resolution,
    })
    .eq('id', reportId)
    .select()
    .single();

  if (error) handleError(error);
  return data;
}

// ============================================================================
// CLIENT-SIDE REALTIME SUBSCRIPTIONS
// Uses browser Supabase client
// ============================================================================

export function subscribeToRoomMessages(
  roomId: string,
  callback: (message: RoomMessage) => void
) {
  return browserSupabase
    ?.channel(`room_messages:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'room_messages',
        filter: `room_id=eq.${roomId}`,
      },
      (payload: { new: RoomMessage }) => callback(payload.new as RoomMessage)
    )
    .subscribe();
}

export function subscribeToRoomMemberships(
  roomId: string,
  callback: (membership: RoomMembership) => void
) {
  return browserSupabase
    ?.channel(`room_memberships:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_memberships',
        filter: `room_id=eq.${roomId}`,
      },
      (payload: { new: RoomMembership }) => callback(payload.new as RoomMembership)
    )
    .subscribe();
}

export function subscribeToRoomSessions(
  roomId: string,
  callback: (session: RoomSession) => void
) {
  return browserSupabase
    ?.channel(`room_sessions:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'room_sessions',
        filter: `room_id=eq.${roomId}`,
      },
      (payload: { new: RoomSession }) => callback(payload.new as RoomSession)
    )
    .subscribe();
}

export function subscribeToUserInvitations(
  callback: (invitation: RoomInvitation) => void
) {
  return browserSupabase
    ?.channel('user_invitations')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'room_invitations',
      },
      (payload: { new: RoomInvitation }) => callback(payload.new as RoomInvitation)
    )
    .subscribe();
}

// ============================================================================
// GROUP AI FACILITATOR (Group AI - separate from personal teacher)
// ============================================================================

/**
 * Get Group AI Facilitator context for a room
 * Delegates to the real implementation in collab-service.ts
 */
export async function getGroupAIContext(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string
): Promise<AIFacilitatorContext> {
  return getGroupAIContextCollab(supabase, roomId, userId, sessionId);
}

/**
 * Generate a summary of the group discussion using the AI facilitator
 * Delegates to the real implementation in collab-service.ts
 */
export async function generateGroupAISummary(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string
): Promise<string> {
  return generateGroupAISummaryCollab(supabase, roomId, userId, sessionId);
}

/**
 * Generate suggestions for next activities using the AI facilitator
 * Delegates to the real implementation in collab-service.ts
 */
export async function generateGroupAISuggestions(
  supabase: SupabaseClient,
  roomId: string,
  userId: string,
  sessionId?: string
): Promise<string[]> {
  return generateGroupAISuggestionsCollab(supabase, roomId, userId, sessionId);
}