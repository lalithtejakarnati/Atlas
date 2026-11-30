-- Learning Rooms & Collaborative Sessions Schema
-- Required by Phase 15/16 Group AI Facilitator
-- Must run before 20261128000000_phase15_16_group_ai_facilitator.sql

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- LEARNING ROOMS (virtual spaces for group learning)
-- ============================================================================
CREATE TABLE learning_rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    description TEXT,
    owner_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('active', 'archived', 'deleted')) DEFAULT 'active',
    settings JSONB NOT NULL DEFAULT '{}',
    max_participants INTEGER DEFAULT 20,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_learning_rooms_owner_id ON learning_rooms(owner_id);
CREATE INDEX idx_learning_rooms_status ON learning_rooms(status) WHERE status = 'active';

-- ============================================================================
-- ROOM MEMBERSHIPS (participants in learning rooms)
-- ============================================================================
CREATE TABLE room_memberships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('owner', 'moderator', 'member', 'observer')) DEFAULT 'member',
    status TEXT NOT NULL CHECK (status IN ('active', 'pending', 'removed', 'left')) DEFAULT 'active',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    UNIQUE(room_id, user_id)
);

CREATE INDEX idx_room_memberships_room_id ON room_memberships(room_id);
CREATE INDEX idx_room_memberships_user_id ON room_memberships(user_id);
CREATE INDEX idx_room_memberships_status ON room_memberships(status) WHERE status = 'active';

-- ============================================================================
-- COLLAB SESSIONS (real-time collaborative coding sessions)
-- ============================================================================
CREATE TABLE collab_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    host_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('scheduled', 'live', 'ended', 'cancelled')) DEFAULT 'scheduled',
    scheduled_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    max_participants INTEGER DEFAULT 10,
    settings JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_collab_sessions_room_id ON collab_sessions(room_id, scheduled_at DESC);
CREATE INDEX idx_collab_sessions_host_id ON collab_sessions(host_id);
CREATE INDEX idx_collab_sessions_status ON collab_sessions(status) WHERE status IN ('scheduled', 'live');

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- learning_rooms
ALTER TABLE learning_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view learning rooms" ON learning_rooms
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = learning_rooms.id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

CREATE POLICY "Room owners/moderators can manage learning rooms" ON learning_rooms
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = learning_rooms.id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
            AND rm.role IN ('owner', 'moderator')
        )
    );

CREATE POLICY "Users can create learning rooms" ON learning_rooms
    FOR INSERT WITH CHECK (auth.uid() = owner_id);

-- room_memberships
ALTER TABLE room_memberships ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view memberships" ON room_memberships
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm2
            WHERE rm2.room_id = room_memberships.room_id
            AND rm2.user_id = auth.uid()
            AND rm2.status = 'active'
        )
    );

CREATE POLICY "Room owners/moderators can manage memberships" ON room_memberships
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = room_memberships.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
            AND rm.role IN ('owner', 'moderator')
        )
    );

CREATE POLICY "Users can join rooms" ON room_memberships
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can leave rooms" ON room_memberships
    FOR UPDATE USING (auth.uid() = user_id AND status = 'active')
    WITH CHECK (auth.uid() = user_id AND status = 'left');

-- collab_sessions
ALTER TABLE collab_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view collab sessions" ON collab_sessions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = collab_sessions.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

CREATE POLICY "Room owners/moderators can manage collab sessions" ON collab_sessions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = collab_sessions.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
            AND rm.role IN ('owner', 'moderator')
        )
    );

CREATE POLICY "Room members can create collab sessions" ON collab_sessions
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = collab_sessions.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================

CREATE TRIGGER update_learning_rooms_updated_at
    BEFORE UPDATE ON learning_rooms
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_room_memberships_updated_at
    BEFORE UPDATE ON room_memberships
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_collab_sessions_updated_at
    BEFORE UPDATE ON collab_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();