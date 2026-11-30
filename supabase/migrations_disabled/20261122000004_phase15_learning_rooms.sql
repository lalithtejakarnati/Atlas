-- Phase 15: Learning Rooms Infrastructure
-- Migration: 20261122000004_phase15_learning_rooms.sql
-- Tables: learning_rooms, room_memberships, room_invitations, room_messages, room_sessions, room_session_registrations, room_moderation

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE room_type AS ENUM ('public', 'private', 'discoverable', 'invitation_only', 'drop_in', 'scheduled');
CREATE TYPE room_role AS ENUM ('owner', 'moderator', 'member');
CREATE TYPE room_invitation_status AS ENUM ('pending', 'accepted', 'declined', 'expired');
CREATE TYPE room_session_status AS ENUM ('scheduled', 'live', 'completed', 'cancelled');
CREATE TYPE room_registration_status AS ENUM ('registered', 'attended', 'no_show', 'cancelled');
CREATE TYPE moderation_action_type AS ENUM ('warning', 'mute', 'kick', 'ban', 'delete_message', 'lock_room');
CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'resolved', 'dismissed');

-- ============================================================================
-- LEARNING ROOMS
-- ============================================================================

CREATE TABLE IF NOT EXISTS learning_rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    room_type room_type NOT NULL DEFAULT 'discoverable',
    subject TEXT,
    technologies TEXT[],
    skill_level TEXT CHECK (skill_level IN ('beginner', 'intermediate', 'advanced', 'mixed')),
    max_members INTEGER NOT NULL DEFAULT 50,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_nsfw BOOLEAN NOT NULL DEFAULT FALSE,
    requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    avatar_url TEXT,
    cover_url TEXT,
    rules TEXT,
    tags TEXT[],
    settings JSONB NOT NULL DEFAULT '{
        "allowVoice": false,
        "allowVideo": false,
        "allowScreenShare": false,
        "allowFileUpload": false,
        "messageRetentionDays": 30,
        "autoDeleteInactiveDays": 90,
        "welcomeMessage": "",
        "aiFacilitatorEnabled": true
    }',
    member_count INTEGER NOT NULL DEFAULT 1,
    message_count BIGINT NOT NULL DEFAULT 0,
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- RLS: Room visibility based on type and membership
ALTER TABLE learning_rooms ENABLE ROW LEVEL SECURITY;

-- Public and discoverable rooms are visible to all
CREATE POLICY "Public rooms visible to all" ON learning_rooms
    FOR SELECT USING (
        room_type IN ('public', 'discoverable')
        AND is_active = TRUE
        AND deleted_at IS NULL
    );

-- Users can create rooms
CREATE POLICY "Users can create rooms" ON learning_rooms
    FOR INSERT WITH CHECK (auth.uid() = owner_id);

-- Indexes
CREATE INDEX idx_learning_rooms_owner ON learning_rooms(owner_id);
CREATE INDEX idx_learning_rooms_type ON learning_rooms(room_type);
CREATE INDEX idx_learning_rooms_subject ON learning_rooms(subject);
CREATE INDEX idx_learning_rooms_technologies ON learning_rooms USING GIN(technologies);
CREATE INDEX idx_learning_rooms_active ON learning_rooms(is_active, deleted_at);
CREATE INDEX idx_learning_rooms_last_activity ON learning_rooms(last_activity_at DESC);
CREATE INDEX idx_learning_rooms_tags ON learning_rooms USING GIN(tags);

-- ============================================================================
-- ROOM MEMBERSHIPS
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role room_role NOT NULL DEFAULT 'member',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'muted', 'banned', 'pending', 'left')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    muted_until TIMESTAMPTZ,
    banned_until TIMESTAMPTZ,
    ban_reason TEXT,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notification_level TEXT NOT NULL DEFAULT 'all' CHECK (notification_level IN ('all', 'mentions', 'none')),
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(room_id, user_id)
);

-- RLS: Users can view memberships for rooms they belong to
ALTER TABLE room_memberships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own memberships" ON room_memberships
    FOR SELECT USING (
        user_id = auth.uid() OR
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND status = 'active'
        )
    );

CREATE POLICY "Users can join rooms (insert own membership)" ON room_memberships
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        status = 'active' AND
        room_id IN (
            SELECT id FROM learning_rooms
            WHERE is_active = TRUE AND deleted_at IS NULL
            AND (room_type IN ('public', 'discoverable', 'drop_in') OR owner_id = auth.uid())
        )
    );

CREATE POLICY "Users can update own membership" ON room_memberships
    FOR UPDATE USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Moderators can update memberships" ON room_memberships
    FOR UPDATE USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

CREATE POLICY "Users can leave rooms" ON room_memberships
    FOR UPDATE USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid() AND status = 'left');

-- Indexes
CREATE INDEX idx_room_memberships_room ON room_memberships(room_id);
CREATE INDEX idx_room_memberships_user ON room_memberships(user_id);
CREATE INDEX idx_room_memberships_status ON room_memberships(status);
CREATE INDEX idx_room_memberships_role ON room_memberships(role);

-- RLS policies for learning_rooms that depend on room_memberships
CREATE POLICY "Members can view their rooms" ON learning_rooms
    FOR SELECT USING (
        id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND status = 'active'
        )
    );

CREATE POLICY "Owners and moderators can update rooms" ON learning_rooms
    FOR UPDATE USING (
        owner_id = auth.uid() OR
        id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

-- Only owners can delete rooms (soft delete)
CREATE POLICY "Owners can delete rooms" ON learning_rooms
    FOR UPDATE USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- ============================================================================
-- ROOM INVITATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    inviter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    invitee_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    invitee_email TEXT, -- For email-based invites
    status room_invitation_status NOT NULL DEFAULT 'pending',
    role room_role NOT NULL DEFAULT 'member',
    message TEXT,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    accepted_at TIMESTAMPTZ,
    declined_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS
ALTER TABLE room_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View sent/received invitations" ON room_invitations
    FOR SELECT USING (
        inviter_id = auth.uid() OR invitee_id = auth.uid()
    );

CREATE POLICY "Users can send invitations" ON room_invitations
    FOR INSERT WITH CHECK (
        inviter_id = auth.uid() AND
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

CREATE POLICY "Users can accept/decline invitations" ON room_invitations
    FOR UPDATE USING (invitee_id = auth.uid())
    WITH CHECK (invitee_id = auth.uid() AND status IN ('accepted', 'declined'));

CREATE POLICY "Inviters can cancel invitations" ON room_invitations
    FOR UPDATE USING (inviter_id = auth.uid())
    WITH CHECK (inviter_id = auth.uid() AND status = 'pending');

-- Indexes
CREATE INDEX idx_room_invitations_room ON room_invitations(room_id);
CREATE INDEX idx_room_invitations_invitee ON room_invitations(invitee_id);
CREATE INDEX idx_room_invitations_inviter ON room_invitations(inviter_id);
CREATE INDEX idx_room_invitations_status ON room_invitations(status);
CREATE INDEX idx_room_invitations_expires ON room_invitations(expires_at);

-- ============================================================================
-- ROOM MESSAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'system', 'code', 'file', 'voice', 'poll', 'announcement')),
    reply_to_id UUID REFERENCES room_messages(id) ON DELETE SET NULL,
    metadata JSONB NOT NULL DEFAULT '{}',
    is_edited BOOLEAN NOT NULL DEFAULT FALSE,
    edited_at TIMESTAMPTZ,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMPTZ,
    deleted_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Members can read messages in their rooms
ALTER TABLE room_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read room messages" ON room_messages
    FOR SELECT USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND status = 'active'
        )
    );

CREATE POLICY "Members can send messages" ON room_messages
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND status = 'active'
        )
    );

CREATE POLICY "Users can edit own messages" ON room_messages
    FOR UPDATE USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Moderators can delete messages" ON room_messages
    FOR UPDATE USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    )
    WITH CHECK (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

-- Indexes
CREATE INDEX idx_room_messages_room ON room_messages(room_id);
CREATE INDEX idx_room_messages_user ON room_messages(user_id);
CREATE INDEX idx_room_messages_created ON room_messages(created_at DESC);
CREATE INDEX idx_room_messages_reply ON room_messages(reply_to_id);
CREATE INDEX idx_room_messages_type ON room_messages(message_type);

-- ============================================================================
-- ROOM SESSIONS (Scheduled sessions)
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    host_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    session_type TEXT NOT NULL DEFAULT 'discussion' CHECK (session_type IN ('discussion', 'workshop', 'lecture', 'coding', 'study_group', 'qa', 'project_review')),
    status room_session_status NOT NULL DEFAULT 'scheduled',
    scheduled_at TIMESTAMPTZ NOT NULL,
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    duration_minutes INTEGER,
    max_capacity INTEGER NOT NULL DEFAULT 50,
    current_attendees INTEGER NOT NULL DEFAULT 0,
    is_recorded BOOLEAN NOT NULL DEFAULT FALSE,
    recording_url TEXT,
    ai_facilitator_plan JSONB,
    session_settings JSONB NOT NULL DEFAULT '{
        "allowChat": true,
        "allowVoice": false,
        "allowVideo": false,
        "allowScreenShare": false,
        "moderationMode": "standard"
    }',
    tags TEXT[],
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

-- RLS
ALTER TABLE room_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view room sessions" ON room_sessions
    FOR SELECT USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND status = 'active'
        )
        OR room_id IN (
            SELECT room_id FROM room_session_registrations
            WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Hosts and moderators can create sessions" ON room_sessions
    FOR INSERT WITH CHECK (
        host_id = auth.uid() AND
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

CREATE POLICY "Hosts can update own sessions" ON room_sessions
    FOR UPDATE USING (host_id = auth.uid())
    WITH CHECK (host_id = auth.uid());

CREATE POLICY "Moderators can update room sessions" ON room_sessions
    FOR UPDATE USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

-- Indexes
CREATE INDEX idx_room_sessions_room ON room_sessions(room_id);
CREATE INDEX idx_room_sessions_host ON room_sessions(host_id);
CREATE INDEX idx_room_sessions_status ON room_sessions(status);
CREATE INDEX idx_room_sessions_scheduled ON room_sessions(scheduled_at);
CREATE INDEX idx_room_sessions_tags ON room_sessions USING GIN(tags);

-- ============================================================================
-- ROOM SESSION REGISTRATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_session_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES room_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    status room_registration_status NOT NULL DEFAULT 'registered',
    registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attended_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    feedback_rating INTEGER CHECK (feedback_rating BETWEEN 1 AND 5),
    feedback_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(session_id, user_id)
);

-- RLS
ALTER TABLE room_session_registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own registrations" ON room_session_registrations
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Hosts/moderators can view registrations" ON room_session_registrations
    FOR SELECT USING (
        session_id IN (
            SELECT id FROM room_sessions WHERE host_id = auth.uid()
        ) OR
        session_id IN (
            SELECT s.id FROM room_sessions s
            JOIN room_memberships rm ON s.room_id = rm.room_id
            WHERE rm.user_id = auth.uid() AND rm.role IN ('owner', 'moderator') AND rm.status = 'active'
        )
    );

CREATE POLICY "Users can register for sessions" ON room_session_registrations
    FOR INSERT WITH CHECK (
        user_id = auth.uid() AND
        status = 'registered' AND
        session_id IN (
            SELECT id FROM room_sessions
            WHERE status = 'scheduled' AND max_capacity > current_attendees
        )
    );

CREATE POLICY "Users can update own registration" ON room_session_registrations
    FOR UPDATE USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Indexes
CREATE INDEX idx_room_session_regs_session ON room_session_registrations(session_id);
CREATE INDEX idx_room_session_regs_user ON room_session_registrations(user_id);
CREATE INDEX idx_room_session_regs_status ON room_session_registrations(status);

-- ============================================================================
-- ROOM MODERATION
-- ============================================================================

CREATE TABLE IF NOT EXISTS room_moderation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    moderator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    target_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action moderation_action_type NOT NULL,
    reason TEXT NOT NULL,
    duration_minutes INTEGER, -- For temporary actions like mute/ban
    expires_at TIMESTAMPTZ,
    related_message_id UUID REFERENCES room_messages(id) ON DELETE SET NULL,
    related_report_id UUID, -- Will reference room_reports when created
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Room reports
CREATE TABLE IF NOT EXISTS room_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reported_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    reported_message_id UUID REFERENCES room_messages(id) ON DELETE SET NULL,
    report_type TEXT NOT NULL CHECK (report_type IN ('harassment', 'spam', 'inappropriate_content', 'off_topic', 'abuse', 'other')),
    description TEXT,
    status report_status NOT NULL DEFAULT 'pending',
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    resolution TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS for moderation
ALTER TABLE room_moderation ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Moderators can view moderation actions" ON room_moderation
    FOR SELECT USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

CREATE POLICY "Moderators can create moderation actions" ON room_moderation
    FOR INSERT WITH CHECK (
        moderator_id = auth.uid() AND
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

-- RLS for reports
ALTER TABLE room_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own reports" ON room_reports
    FOR SELECT USING (reporter_id = auth.uid());

CREATE POLICY "Moderators can view room reports" ON room_reports
    FOR SELECT USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

CREATE POLICY "Users can create reports" ON room_reports
    FOR INSERT WITH CHECK (
        reporter_id = auth.uid() AND
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND status = 'active'
        )
    );

CREATE POLICY "Moderators can update reports" ON room_reports
    FOR UPDATE USING (
        room_id IN (
            SELECT room_id FROM room_memberships
            WHERE user_id = auth.uid() AND role IN ('owner', 'moderator') AND status = 'active'
        )
    );

-- Indexes
CREATE INDEX idx_room_moderation_room ON room_moderation(room_id);
CREATE INDEX idx_room_moderation_target ON room_moderation(target_user_id);
CREATE INDEX idx_room_moderation_moderator ON room_moderation(moderator_id);
CREATE INDEX idx_room_reports_room ON room_reports(room_id);
CREATE INDEX idx_room_reports_reporter ON room_reports(reporter_id);
CREATE INDEX idx_room_reports_status ON room_reports(status);

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_learning_rooms_updated_at
    BEFORE UPDATE ON learning_rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_memberships_updated_at
    BEFORE UPDATE ON room_memberships
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_invitations_updated_at
    BEFORE UPDATE ON room_invitations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_messages_updated_at
    BEFORE UPDATE ON room_messages
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_sessions_updated_at
    BEFORE UPDATE ON room_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_session_registrations_updated_at
    BEFORE UPDATE ON room_session_registrations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_reports_updated_at
    BEFORE UPDATE ON room_reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FUNCTIONS FOR ROOM MANAGEMENT
-- ============================================================================

-- Function to update room member count
CREATE OR REPLACE FUNCTION update_room_member_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.status = 'active' AND OLD.status != 'active') THEN
        UPDATE learning_rooms SET member_count = member_count + 1 WHERE id = NEW.room_id;
    ELSIF TG_OP = 'DELETE' OR (TG_OP = 'UPDATE' AND NEW.status != 'active' AND OLD.status = 'active') THEN
        UPDATE learning_rooms SET member_count = GREATEST(0, member_count - 1) WHERE id = NEW.room_id;
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_update_room_member_count
    AFTER INSERT OR UPDATE OR DELETE ON room_memberships
    FOR EACH ROW EXECUTE FUNCTION update_room_member_count();

-- Function to update room last activity
CREATE OR REPLACE FUNCTION update_room_last_activity()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE learning_rooms
    SET last_activity_at = NOW(),
        message_count = message_count + 1
    WHERE id = NEW.room_id;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_update_room_last_activity
    AFTER INSERT ON room_messages
    FOR EACH ROW EXECUTE FUNCTION update_room_last_activity();

-- Function to update session attendee count
CREATE OR REPLACE FUNCTION update_session_attendee_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'registered' THEN
        UPDATE room_sessions SET current_attendees = current_attendees + 1 WHERE id = NEW.session_id;
    ELSIF TG_OP = 'UPDATE' AND NEW.status != 'registered' AND OLD.status = 'registered' THEN
        UPDATE room_sessions SET current_attendees = GREATEST(0, current_attendees - 1) WHERE id = NEW.session_id;
    ELSIF TG_OP = 'DELETE' AND OLD.status = 'registered' THEN
        UPDATE room_sessions SET current_attendees = GREATEST(0, current_attendees - 1) WHERE id = OLD.session_id;
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER trigger_update_session_attendee_count
    AFTER INSERT OR UPDATE OR DELETE ON room_session_registrations
    FOR EACH ROW EXECUTE FUNCTION update_session_attendee_count();

-- ============================================================================
-- VIEWS
-- ============================================================================

-- Active rooms with member info
CREATE OR REPLACE VIEW active_learning_rooms AS
SELECT
    lr.*,
    rm.role as current_user_role,
    rm.notification_level,
    rm.last_read_at,
    CASE WHEN lr.last_activity_at > rm.last_read_at THEN TRUE ELSE FALSE END as has_unread
FROM learning_rooms lr
JOIN room_memberships rm ON lr.id = rm.room_id
WHERE lr.is_active = TRUE
AND lr.deleted_at IS NULL
AND rm.user_id = auth.uid()
AND rm.status = 'active';

-- Room with membership details
CREATE OR REPLACE VIEW room_with_members AS
SELECT
    lr.*,
    json_agg(
        json_build_object(
            'user_id', u.id,
            'username', u.raw_user_meta_data->>'username',
            'avatar_url', u.raw_user_meta_data->>'avatar_url',
            'role', rm.role,
            'status', rm.status,
            'joined_at', rm.joined_at
        )
    ) FILTER (WHERE u.id IS NOT NULL) as members
FROM learning_rooms lr
LEFT JOIN room_memberships rm ON lr.id = rm.room_id AND rm.status = 'active'
LEFT JOIN auth.users u ON rm.user_id = u.id
WHERE lr.is_active = TRUE AND lr.deleted_at IS NULL
GROUP BY lr.id;

-- Upcoming sessions with registration info
CREATE OR REPLACE VIEW upcoming_room_sessions AS
SELECT
    rs.*,
    rsr.status as registration_status,
    rlr.name as room_name,
    rlr.room_type
FROM room_sessions rs
JOIN learning_rooms rlr ON rs.room_id = rlr.id
LEFT JOIN room_session_registrations rsr ON rs.id = rsr.session_id AND rsr.user_id = auth.uid()
WHERE rs.status IN ('scheduled', 'live')
AND rs.deleted_at IS NULL
AND rlr.is_active = TRUE
AND rlr.deleted_at IS NULL
ORDER BY rs.scheduled_at ASC;

-- ============================================================================
-- GRANTS
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON learning_rooms TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_memberships TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_invitations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_session_registrations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_moderation TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON room_reports TO authenticated;