/**
 * Phase 15: Learning Rooms Types
 * TypeScript types matching the database schema from supabase/migrations/20261122000004_phase15_learning_rooms.sql
 */

// ============================================================================
// ENUMS
// ============================================================================

export type RoomType =
  | 'study_group'
  | 'project_team'
  | 'coding_session'
  | 'workshop'
  | 'office_hours'
  | 'community'
  | 'private_tutoring';

export type RoomRole =
  | 'owner'
  | 'moderator'
  | 'member'
  | 'guest';

export type RoomMembershipStatus =
  | 'active'
  | 'muted'
  | 'banned'
  | 'left'
  | 'pending';

export type RoomInvitationStatus =
  | 'pending'
  | 'accepted'
  | 'declined'
  | 'expired'
  | 'cancelled';

export type RoomSessionType =
  | 'discussion'
  | 'coding'
  | 'workshop'
  | 'presentation'
  | 'office_hours'
  | 'study_session'
  | 'pair_programming';

export type RoomSessionStatus =
  | 'scheduled'
  | 'live'
  | 'completed'
  | 'cancelled';

export type RoomRegistrationStatus =
  | 'registered'
  | 'attended'
  | 'cancelled'
  | 'waitlisted'
  | 'no_show';

export type ModerationActionType =
  | 'warn'
  | 'mute'
  | 'ban'
  | 'kick'
  | 'delete_message'
  | 'lock_room';

export type ReportStatus =
  | 'pending'
  | 'under_review'
  | 'resolved'
  | 'dismissed';

export type MessageType =
  | 'text'
  | 'code'
  | 'file'
  | 'voice'
  | 'system'
  | 'ai_response';

export type NotificationLevel =
  | 'all'
  | 'mentions'
  | 'none';

// ============================================================================
// ROOM TYPES
// ============================================================================

export interface LearningRoomSettings {
  allowVoice: boolean;
  allowVideo: boolean;
  allowScreenShare: boolean;
  allowFileUpload: boolean;
  messageRetentionDays: number;
  autoDeleteInactiveDays: number;
  welcomeMessage: string;
  aiFacilitatorEnabled: boolean;
}

export interface LearningRoom {
  id: string;
  name: string;
  description: string | null;
  room_type: RoomType;
  subject: string | null;
  technologies: string[];
  skill_level: 'beginner' | 'intermediate' | 'advanced' | 'mixed';
  max_members: number;
  member_count: number;
  owner_id: string;
  is_active: boolean;
  is_nsfw: boolean;
  requires_approval: boolean;
  avatar_url: string | null;
  cover_url: string | null;
  rules: string | null;
  tags: string[];
  settings: LearningRoomSettings;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  last_activity_at: string;
}

export interface LearningRoomWithDetails extends LearningRoom {
  courses?: { title: string } | null;
  modules?: { title: string } | null;
  lessons?: { title: string } | null;
  membership?: RoomMembership | null;
  is_member?: boolean;
  unread_count?: number;
}

// ============================================================================
// MEMBERSHIP TYPES
// ============================================================================

export interface RoomMembership {
  id: string;
  room_id: string;
  user_id: string;
  role: RoomRole;
  status: RoomMembershipStatus;
  joined_at: string;
  left_at: string | null;
  muted_until: string | null;
  banned_until: string | null;
  ban_reason: string | null;
  notification_level: NotificationLevel;
  last_read_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  user?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

export interface RoomMembershipWithUser extends RoomMembership {
  user: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

// ============================================================================
// INVITATION TYPES
// ============================================================================

export interface RoomInvitation {
  id: string;
  room_id: string;
  inviter_id: string;
  invitee_id: string | null;
  invitee_email: string | null;
  role: RoomRole;
  status: RoomInvitationStatus;
  message: string | null;
  expires_at: string;
  accepted_at: string | null;
  declined_at: string | null;
  created_at: string;
  // Joined fields
  room?: LearningRoom;
  inviter?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  invitee?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

// ============================================================================
// MESSAGE TYPES
// ============================================================================

export interface RoomMessage {
  id: string;
  room_id: string;
  user_id: string;
  content: string;
  message_type: MessageType;
  reply_to_id: string | null;
  metadata: Record<string, unknown>;
  is_edited: boolean;
  edited_at: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
  // Joined fields
  user?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  reply_to?: RoomMessage;
  reactions?: RoomMessageReaction[];
}

export interface RoomMessageReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  user?: {
    id: string;
    full_name: string | null;
    avatar_url: string | null;
  };
}

// ============================================================================
// SESSION TYPES
// ============================================================================

export interface RoomSessionSettings {
  allowChat: boolean;
  allowVoice: boolean;
  allowVideo: boolean;
  allowScreenShare: boolean;
  moderationMode: 'open' | 'standard' | 'strict';
}

export interface RoomSession {
  id: string;
  room_id: string;
  title: string;
  description: string | null;
  session_type: RoomSessionType;
  scheduled_at: string;
  duration_minutes: number;
  max_capacity: number | null;
  host_id: string;
  status: RoomSessionStatus;
  is_recorded: boolean;
  recording_url: string | null;
  ai_facilitator_plan: Record<string, unknown> | null;
  session_settings: RoomSessionSettings;
  tags: string[];
  created_at: string;
  updated_at: string;
  started_at: string | null;
  ended_at: string | null;
  deleted_at: string | null;
  // Joined fields
  room?: LearningRoom;
  host?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  attendee_count?: number;
  user_registration?: RoomSessionRegistration | null;
}

export interface RoomSessionWithDetails extends RoomSession {
  room: LearningRoom;
  host: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  attendee_count: number;
  user_registration: RoomSessionRegistration | null;
}

// ============================================================================
// REGISTRATION TYPES
// ============================================================================

export interface RoomSessionRegistration {
  id: string;
  session_id: string;
  user_id: string;
  status: RoomRegistrationStatus;
  registered_at: string;
  attended_at: string | null;
  cancelled_at: string | null;
  feedback_rating: number | null;
  feedback_text: string | null;
  created_at: string;
  updated_at: string;
  // Joined fields
  user?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  session?: RoomSession;
}

// ============================================================================
// MODERATION TYPES
// ============================================================================

export interface RoomModeration {
  id: string;
  room_id: string;
  moderator_id: string;
  target_user_id: string;
  action: ModerationActionType;
  reason: string;
  expires_at: string | null;
  related_message_id: string | null;
  created_at: string;
  // Joined fields
  moderator?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  target_user?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  related_message?: RoomMessage;
}

// ============================================================================
// REPORT TYPES
// ============================================================================

export interface RoomReport {
  id: string;
  room_id: string;
  reporter_id: string;
  reported_user_id: string | null;
  reported_message_id: string | null;
  report_type: 'harassment' | 'spam' | 'inappropriate_content' | 'cheating' | 'other';
  description: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  resolution: string | null;
  created_at: string;
  // Joined fields
  reporter?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  reported_user?: {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
  };
  reported_message?: RoomMessage;
}

// ============================================================================
// VIEW TYPES (from database views)
// ============================================================================

export interface ActiveLearningRoom extends LearningRoom {
  membership_id: string;
  role: RoomRole;
  notification_level: NotificationLevel;
  last_read_at: string | null;
  unread_count: number;
}

export interface UpcomingRoomSession extends RoomSession {
  attendee_count: number;
  registration_status: RoomRegistrationStatus | null;
  room_name: string;
  room_avatar_url: string | null;
}

// ============================================================================
// API INPUT/OUTPUT TYPES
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

export interface CreateInvitationInput {
  room_id: string;
  invitee_id?: string;
  invitee_email?: string;
  role?: RoomRole;
  message?: string;
  expires_at?: string;
}

export interface SendMessageInput {
  room_id: string;
  content: string;
  message_type?: MessageType;
  reply_to_id?: string;
  metadata?: Record<string, unknown>;
}

export interface GetMessagesInput {
  room_id: string;
  limit?: number;
  before?: string;
  after?: string;
  message_type?: MessageType;
}

export interface CreateSessionInput {
  room_id: string;
  title: string;
  description?: string;
  session_type?: RoomSessionType;
  scheduled_at: string;
  duration_minutes?: number;
  max_capacity?: number;
  is_recorded?: boolean;
  ai_facilitator_plan?: Record<string, unknown>;
  session_settings?: Partial<RoomSessionSettings>;
  tags?: string[];
}

export interface CreateModerationActionInput {
  room_id: string;
  target_user_id: string;
  action: ModerationActionType;
  reason: string;
  duration_minutes?: number;
  related_message_id?: string;
}

export interface CreateReportInput {
  room_id: string;
  reported_user_id?: string;
  reported_message_id?: string;
  report_type: 'harassment' | 'spam' | 'inappropriate_content' | 'cheating' | 'other';
  description?: string;
}

// ============================================================================
// GROUP AI FACILITATOR TYPES
// ============================================================================

export interface GroupAIFacilitatorContext {
  roomId: string;
  sessionId?: string;
  topic?: string;
  participants: string[];
  recentMessages: RoomMessage[];
  roomSettings: LearningRoomSettings;
}

export interface GroupAIResponse {
  summary?: string;
  suggestions?: string[];
  actionItems?: string[];
  questions?: string[];
  resources?: Array<{ title: string; url: string; type: string }>;
}