-- Phase 14: Real-time Voice & Optional Expression Analysis
-- Migration: 20261122000003_phase14_voice_expression.sql
-- Tables: voice_sessions, voice_messages, face_consent_logs, affect_signals (ephemeral), user_consents

-- ============================================================================
-- USER CONSENTS (Centralized consent management)
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL CHECK (consent_type IN ('voice', 'camera', 'expression_analysis', 'recording', 'ai_training')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('granted', 'denied', 'pending', 'revoked')),
    granted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    session_id UUID, -- Optional: consent for specific session
    purpose TEXT NOT NULL,
    data_retention_days INTEGER NOT NULL DEFAULT 30,
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, consent_type, session_id)
);

-- RLS: Users can only access their own consents
ALTER TABLE user_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own consents" ON user_consents
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own consents" ON user_consents
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own consents" ON user_consents
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own consents" ON user_consents
    FOR DELETE USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_user_consents_user_id ON user_consents(user_id);
CREATE INDEX idx_user_consents_type ON user_consents(consent_type);
CREATE INDEX idx_user_consents_session ON user_consents(session_id);

-- ============================================================================
-- VOICE SESSIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS voice_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    teaching_session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'connecting' CHECK (status IN ('connecting', 'active', 'paused', 'ended', 'error')),
    stt_provider TEXT NOT NULL CHECK (stt_provider IN ('web_speech', 'whisper_cpp', 'openai_whisper', 'deepgram')),
    tts_provider TEXT NOT NULL CHECK (tts_provider IN ('web_speech', 'piper', 'kokoro', 'elevenlabs', 'playht')),
    language TEXT NOT NULL DEFAULT 'en-US',
    voice_id TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    total_duration_ms BIGINT NOT NULL DEFAULT 0,
    metadata JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Users can only access their own voice sessions
ALTER TABLE voice_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own voice sessions" ON voice_sessions
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own voice sessions" ON voice_sessions
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own voice sessions" ON voice_sessions
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own voice sessions" ON voice_sessions
    FOR DELETE USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_voice_sessions_user_id ON voice_sessions(user_id);
CREATE INDEX idx_voice_sessions_teaching_session ON voice_sessions(teaching_session_id);
CREATE INDEX idx_voice_sessions_status ON voice_sessions(status);
CREATE INDEX idx_voice_sessions_started_at ON voice_sessions(started_at DESC);

-- ============================================================================
-- VOICE MESSAGES
-- ============================================================================

CREATE TABLE IF NOT EXISTS voice_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES voice_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    audio_duration_ms BIGINT,
    stt_provider TEXT CHECK (stt_provider IN ('web_speech', 'whisper_cpp', 'openai_whisper', 'deepgram')),
    tts_provider TEXT CHECK (tts_provider IN ('web_speech', 'piper', 'kokoro', 'elevenlabs', 'playht')),
    confidence NUMERIC(3,2), -- 0.00 to 1.00
    is_interruption BOOLEAN NOT NULL DEFAULT FALSE,
    interrupted_message_id UUID REFERENCES voice_messages(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Users can only access their own voice messages
ALTER TABLE voice_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own voice messages" ON voice_messages
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own voice messages" ON voice_messages
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_voice_messages_session_id ON voice_messages(session_id);
CREATE INDEX idx_voice_messages_user_id ON voice_messages(user_id);
CREATE INDEX idx_voice_messages_created_at ON voice_messages(created_at DESC);

-- ============================================================================
-- FACE CONSENT LOGS (Audit trail for camera/expression consent)
-- ============================================================================

CREATE TABLE IF NOT EXISTS face_consent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id UUID REFERENCES voice_sessions(id) ON DELETE SET NULL,
    consent_given BOOLEAN NOT NULL,
    consent_details JSONB NOT NULL DEFAULT '{}',
    ip_hash TEXT, -- Hashed IP for audit (not PII)
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Users can only view their own consent logs
ALTER TABLE face_consent_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own face consent logs" ON face_consent_logs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own face consent logs" ON face_consent_logs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_face_consent_logs_user_id ON face_consent_logs(user_id);
CREATE INDEX idx_face_consent_logs_session ON face_consent_logs(session_id);
CREATE INDEX idx_face_consent_logs_created_at ON face_consent_logs(created_at DESC);

-- ============================================================================
-- AFFECT SIGNALS (Ephemeral - NOT stored permanently, only for real-time)
-- This table is for temporary caching during active sessions only
-- Data is purged after session ends or max 5 minutes
-- ============================================================================

CREATE TABLE IF NOT EXISTS affect_signals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES voice_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    timestamp_ms BIGINT NOT NULL, -- Unix timestamp in milliseconds
    -- Face landmarks (468 points) - ONLY stored if privacy_mode = 'standard'
    landmarks JSONB, -- [[x, y, z], ...]
    -- Derived signals (ephemeral)
    attention NUMERIC(3,2), -- 0.00 to 1.00
    engagement NUMERIC(3,2),
    confusion NUMERIC(3,2),
    frustration NUMERIC(3,2),
    satisfaction NUMERIC(3,2),
    quality NUMERIC(3,2),
    source TEXT NOT NULL CHECK (source IN ('mediapipe', 'face_api', 'custom')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: Users can only access their own affect signals
ALTER TABLE affect_signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own affect signals" ON affect_signals
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own affect signals" ON affect_signals
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Indexes for time-series queries
CREATE INDEX idx_affect_signals_session_id ON affect_signals(session_id);
CREATE INDEX idx_affect_signals_user_id ON affect_signals(user_id);
CREATE INDEX idx_affect_signals_timestamp ON affect_signals(timestamp_ms DESC);

-- Auto-cleanup: Delete signals older than 5 minutes
-- This would be run by a cron job or pg_cron
-- DELETE FROM affect_signals WHERE timestamp_ms < EXTRACT(EPOCH FROM NOW() - INTERVAL '5 minutes') * 1000;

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

CREATE TRIGGER update_user_consents_updated_at
    BEFORE UPDATE ON user_consents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_voice_sessions_updated_at
    BEFORE UPDATE ON voice_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- VIEWS FOR COMMON QUERIES
-- ============================================================================

-- Active voice sessions with teaching context
CREATE OR REPLACE VIEW active_voice_sessions AS
SELECT
    vs.*,
    ts.session_type as teaching_session_type,
    ts.status as teaching_session_status,
    ts.current_concept
FROM voice_sessions vs
LEFT JOIN teaching_sessions ts ON vs.teaching_session_id = ts.id
WHERE vs.status IN ('connecting', 'active', 'paused')
AND vs.user_id = auth.uid();

-- Voice session summary with message count
CREATE OR REPLACE VIEW voice_session_summaries AS
SELECT
    vs.id,
    vs.user_id,
    vs.teaching_session_id,
    vs.status,
    vs.stt_provider,
    vs.tts_provider,
    vs.language,
    vs.started_at,
    vs.ended_at,
    vs.total_duration_ms,
    COUNT(vm.id) as message_count,
    COUNT(vm.id) FILTER (WHERE vm.role = 'user') as user_message_count,
    COUNT(vm.id) FILTER (WHERE vm.role = 'assistant') as assistant_message_count,
    COUNT(vm.id) FILTER (WHERE vm.is_interruption) as interruption_count
FROM voice_sessions vs
LEFT JOIN voice_messages vm ON vs.id = vm.session_id
WHERE vs.user_id = auth.uid()
GROUP BY vs.id, vs.user_id, vs.teaching_session_id, vs.status, vs.stt_provider, vs.tts_provider, vs.language, vs.started_at, vs.ended_at, vs.total_duration_ms;

-- ============================================================================
-- GRANTS
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON user_consents TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON voice_sessions TO authenticated;
GRANT SELECT, INSERT ON voice_messages TO authenticated;
GRANT SELECT, INSERT ON face_consent_logs TO authenticated;
GRANT SELECT, INSERT ON affect_signals TO authenticated;