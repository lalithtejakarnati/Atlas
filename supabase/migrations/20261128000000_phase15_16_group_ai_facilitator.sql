-- Phase 15/16: Group AI Facilitator for Learning Rooms and Collaborative Coding
-- Database schema for AI facilitator configurations, actions, sessions, and usage tracking

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- AI FACILITATOR CONFIGURATIONS (per room)
-- ============================================================================
CREATE TABLE ai_facilitator_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    roles TEXT[] NOT NULL DEFAULT ARRAY['moderator', 'summarizer', 'questioner'],
    triggers TEXT[] NOT NULL DEFAULT ARRAY['manual'],
    interval_minutes INTEGER,
    message_threshold INTEGER,
    silence_threshold_minutes INTEGER,
    model TEXT,
    temperature NUMERIC(3,2) DEFAULT 0.7,
    system_prompt TEXT,
    max_context_messages INTEGER DEFAULT 50,
    cost_limit_usd_per_session NUMERIC(10,2) DEFAULT 5.00,
    created_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    UNIQUE(room_id)
);

CREATE INDEX idx_ai_facilitator_configs_room_id ON ai_facilitator_configs(room_id);
CREATE INDEX idx_ai_facilitator_configs_enabled ON ai_facilitator_configs(enabled) WHERE enabled = TRUE;

-- ============================================================================
-- AI FACILITATOR ACTIONS (log of all facilitator actions)
-- ============================================================================
CREATE TABLE ai_facilitator_actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    session_id UUID REFERENCES collab_sessions(id) ON DELETE SET NULL,
    trigger TEXT NOT NULL CHECK (trigger IN ('scheduled', 'message_threshold', 'topic_change', 'silence_detected', 'conflict_detected', 'manual')),
    role TEXT NOT NULL CHECK (role IN ('moderator', 'summarizer', 'questioner', 'devils_advocate', 'synthesizer', 'timekeeper', 'note_taker')),
    context JSONB NOT NULL DEFAULT '{}',
    response JSONB NOT NULL DEFAULT '{}',
    executed BOOLEAN NOT NULL DEFAULT FALSE,
    result JSONB,
    tokens_input INTEGER DEFAULT 0,
    tokens_output INTEGER DEFAULT 0,
    latency_ms INTEGER DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('success', 'error', 'rate_limited', 'blocked')) DEFAULT 'success',
    error_message TEXT,
    provider TEXT,
    model TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_facilitator_actions_room_id ON ai_facilitator_actions(room_id, created_at DESC);
CREATE INDEX idx_ai_facilitator_actions_session_id ON ai_facilitator_actions(session_id, created_at DESC);
CREATE INDEX idx_ai_facilitator_actions_trigger ON ai_facilitator_actions(trigger);
CREATE INDEX idx_ai_facilitator_actions_role ON ai_facilitator_actions(role);
CREATE INDEX idx_ai_facilitator_actions_created_at ON ai_facilitator_actions(created_at DESC);

-- ============================================================================
-- AI FACILITATOR SESSIONS (persistence for group AI conversations)
-- ============================================================================
CREATE TABLE ai_facilitator_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    session_id UUID REFERENCES collab_sessions(id) ON DELETE SET NULL,
    topic TEXT,
    participants UUID[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('active', 'paused', 'ended')) DEFAULT 'active',
    context_summary TEXT,
    total_tokens_input INTEGER NOT NULL DEFAULT 0,
    total_tokens_output INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0,
    message_count INTEGER NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_facilitator_sessions_room_id ON ai_facilitator_sessions(room_id, started_at DESC);
CREATE INDEX idx_ai_facilitator_sessions_session_id ON ai_facilitator_sessions(session_id);
CREATE INDEX idx_ai_facilitator_sessions_status ON ai_facilitator_sessions(status) WHERE status = 'active';

-- ============================================================================
-- AI FACILITATOR USAGE TRACKING (per room billing/limits)
-- ============================================================================
CREATE TABLE ai_facilitator_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    room_id UUID NOT NULL REFERENCES learning_rooms(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    provider TEXT NOT NULL CHECK (provider IN ('mock', 'openai', 'anthropic', 'local')),
    model TEXT NOT NULL,
    tokens_input INTEGER NOT NULL DEFAULT 0,
    tokens_output INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0,
    request_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(room_id, date, provider, model)
);

CREATE INDEX idx_ai_facilitator_usage_room_date ON ai_facilitator_usage(room_id, date DESC);
CREATE INDEX idx_ai_facilitator_usage_provider ON ai_facilitator_usage(provider, model);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- ai_facilitator_configs
ALTER TABLE ai_facilitator_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view AI facilitator config" ON ai_facilitator_configs
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = ai_facilitator_configs.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

CREATE POLICY "Room owners/moderators can manage AI facilitator config" ON ai_facilitator_configs
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = ai_facilitator_configs.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
            AND rm.role IN ('owner', 'moderator')
        )
    );

-- ai_facilitator_actions
ALTER TABLE ai_facilitator_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view AI facilitator actions" ON ai_facilitator_actions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = ai_facilitator_actions.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

CREATE POLICY "System can insert AI facilitator actions" ON ai_facilitator_actions
    FOR INSERT WITH CHECK (true);

-- ai_facilitator_sessions
ALTER TABLE ai_facilitator_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view AI facilitator sessions" ON ai_facilitator_sessions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = ai_facilitator_sessions.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

CREATE POLICY "Room owners/moderators can manage AI facilitator sessions" ON ai_facilitator_sessions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = ai_facilitator_sessions.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
            AND rm.role IN ('owner', 'moderator')
        )
    );

CREATE POLICY "System can insert AI facilitator sessions" ON ai_facilitator_sessions
    FOR INSERT WITH CHECK (true);

-- ai_facilitator_usage
ALTER TABLE ai_facilitator_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Room members can view AI facilitator usage" ON ai_facilitator_usage
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM room_memberships rm
            WHERE rm.room_id = ai_facilitator_usage.room_id
            AND rm.user_id = auth.uid()
            AND rm.status = 'active'
        )
    );

CREATE POLICY "System can insert AI facilitator usage" ON ai_facilitator_usage
    FOR INSERT WITH CHECK (true);

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================

CREATE TRIGGER update_ai_facilitator_configs_updated_at
    BEFORE UPDATE ON ai_facilitator_configs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ai_facilitator_sessions_updated_at
    BEFORE UPDATE ON ai_facilitator_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FUNCTION: Get AI facilitator config with room membership check
-- ============================================================================
CREATE OR REPLACE FUNCTION get_ai_facilitator_config_for_user(p_room_id UUID, p_user_id UUID)
RETURNS TABLE (
    id UUID,
    room_id UUID,
    enabled BOOLEAN,
    roles TEXT[],
    triggers TEXT[],
    interval_minutes INTEGER,
    message_threshold INTEGER,
    silence_threshold_minutes INTEGER,
    model TEXT,
    temperature NUMERIC,
    system_prompt TEXT,
    max_context_messages INTEGER,
    cost_limit_usd_per_session NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT c.id, c.room_id, c.enabled, c.roles, c.triggers, c.interval_minutes,
           c.message_threshold, c.silence_threshold_minutes, c.model, c.temperature,
           c.system_prompt, c.max_context_messages, c.cost_limit_usd_per_session
    FROM ai_facilitator_configs c
    WHERE c.room_id = p_room_id
    AND EXISTS (
        SELECT 1 FROM room_memberships rm
        WHERE rm.room_id = c.room_id
        AND rm.user_id = p_user_id
        AND rm.status = 'active'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- FUNCTION: Record AI facilitator usage
-- ============================================================================
CREATE OR REPLACE FUNCTION record_ai_facilitator_usage(
    p_room_id UUID,
    p_provider TEXT,
    p_model TEXT,
    p_tokens_input INTEGER,
    p_tokens_output INTEGER,
    p_estimated_cost_usd NUMERIC
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO ai_facilitator_usage (room_id, provider, model, tokens_input, tokens_output, estimated_cost_usd, request_count)
    VALUES (p_room_id, p_provider, p_model, p_tokens_input, p_tokens_output, p_estimated_cost_usd, 1)
    ON CONFLICT (room_id, date, provider, model)
    DO UPDATE SET
        tokens_input = ai_facilitator_usage.tokens_input + EXCLUDED.tokens_input,
        tokens_output = ai_facilitator_usage.tokens_output + EXCLUDED.tokens_output,
        estimated_cost_usd = ai_facilitator_usage.estimated_cost_usd + EXCLUDED.estimated_cost_usd,
        request_count = ai_facilitator_usage.request_count + 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- FUNCTION: Check AI facilitator cost limit
-- ============================================================================
CREATE OR REPLACE FUNCTION check_ai_facilitator_cost_limit(p_room_id UUID, p_session_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_config RECORD;
    v_session_cost NUMERIC;
BEGIN
    SELECT * INTO v_config FROM ai_facilitator_configs WHERE room_id = p_room_id;

    IF NOT FOUND OR NOT v_config.enabled THEN
        RETURN TRUE;
    END IF;

    SELECT COALESCE(estimated_cost_usd, 0) INTO v_session_cost
    FROM ai_facilitator_sessions
    WHERE session_id = p_session_id;

    IF v_session_cost >= v_config.cost_limit_usd_per_session THEN
        RETURN FALSE;
    END IF;

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;