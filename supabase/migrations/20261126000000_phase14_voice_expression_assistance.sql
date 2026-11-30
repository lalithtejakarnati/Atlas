-- Phase 14: Voice, Expression Analysis, and Multimodal Assistance Database Schema
-- Created: 2026-11-26

-- ============================================================================
-- VOICE PREFERENCES
-- ============================================================================

CREATE TABLE IF NOT EXISTS voice_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Provider settings
    stt_provider TEXT NOT NULL DEFAULT 'web_speech' CHECK (stt_provider IN ('web_speech', 'whisper_cpp', 'azure', 'gcp', 'custom')),
    tts_provider TEXT NOT NULL DEFAULT 'web_speech' CHECK (tts_provider IN ('web_speech', 'piper', 'kokoro', 'azure', 'gcp', 'elevenlabs', 'custom')),
    -- Language & voice
    language TEXT NOT NULL DEFAULT 'en-US',
    voice_uri TEXT,
    voice_name TEXT,
    -- TTS settings
    rate REAL NOT NULL DEFAULT 1.0 CHECK (rate >= 0.1 AND rate <= 3.0),
    pitch REAL NOT NULL DEFAULT 1.0 CHECK (pitch >= 0.1 AND pitch <= 2.0),
    volume REAL NOT NULL DEFAULT 1.0 CHECK (volume >= 0.0 AND volume <= 1.0),
    -- STT settings
    continuous BOOLEAN NOT NULL DEFAULT false,
    interim_results BOOLEAN NOT NULL DEFAULT true,
    max_alternatives INTEGER NOT NULL DEFAULT 1 CHECK (max_alternatives >= 1 AND max_alternatives <= 10),
    -- Privacy
    local_processing_only BOOLEAN NOT NULL DEFAULT true,
    data_retention_days INTEGER NOT NULL DEFAULT 7 CHECK (data_retention_days >= 0 AND data_retention_days <= 365),
    -- Metadata
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================================================
-- CAMERA PREFERENCES
-- ============================================================================

CREATE TABLE IF NOT EXISTS camera_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Camera settings
    facing_mode TEXT NOT NULL DEFAULT 'user' CHECK (facing_mode IN ('user', 'environment')),
    show_landmarks BOOLEAN NOT NULL DEFAULT false,
    -- Privacy settings
    privacy_mode TEXT NOT NULL DEFAULT 'strict' CHECK (privacy_mode IN ('strict', 'standard')),
    consent_given BOOLEAN NOT NULL DEFAULT false,
    consent_given_at TIMESTAMPTZ,
    consent_revoked_at TIMESTAMPTZ,
    -- Data retention
    data_retention_ms INTEGER NOT NULL DEFAULT 5000 CHECK (data_retention_ms >= 0 AND data_retention_ms <= 3600000),
    -- Metadata
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================================================
-- ASSISTANCE PREFERENCES
-- ============================================================================

CREATE TABLE IF NOT EXISTS assistance_preferences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    -- Expression signal fusion
    expression_weight REAL NOT NULL DEFAULT 0.3 CHECK (expression_weight >= 0.0 AND expression_weight <= 1.0),
    -- Behavioral thresholds
    behavioral_threshold TEXT NOT NULL DEFAULT 'medium' CHECK (behavioral_threshold IN ('low', 'medium', 'high')),
    -- Intervention limits
    max_interventions_per_session INTEGER NOT NULL DEFAULT 5 CHECK (max_interventions_per_session >= 0 AND max_interventions_per_session <= 20),
    -- Dismissed interventions (permanent) - using TEXT[] to match string-based intervention IDs in code
    dismissed_interventions TEXT[] NOT NULL DEFAULT '{}',
    -- Feature flags
    enable_expression_analysis BOOLEAN NOT NULL DEFAULT false,
    enable_behavioral_signals BOOLEAN NOT NULL DEFAULT true,
    enable_proactive_interventions BOOLEAN NOT NULL DEFAULT true,
    -- Metadata
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================================================
-- CONSENT RECORDS (Create if not exists, extend if exists)
-- ============================================================================

-- Create consent_records table if it doesn't exist
CREATE TABLE IF NOT EXISTS consent_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    consent_type TEXT NOT NULL CHECK (consent_type IN (
        'analytics',
        'marketing',
        'personalization',
        'voice_recording',
        'expression_analysis',
        'multimodal_assistance'
    )),
    granted BOOLEAN NOT NULL DEFAULT false,
    granted_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, consent_type)
);

-- Enable RLS on consent_records
ALTER TABLE consent_records ENABLE ROW LEVEL SECURITY;

-- Consent records policies
CREATE POLICY "Users can view own consent records"
    ON consent_records FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own consent records"
    ON consent_records FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own consent records"
    ON consent_records FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own consent records"
    ON consent_records FOR DELETE
    USING (auth.uid() = user_id);

-- Service role bypass for consent_records
CREATE POLICY "Service role full access to consent records"
    ON consent_records FOR ALL
    USING (auth.role() = 'service_role');

-- Add indexes for new consent types
CREATE INDEX IF NOT EXISTS idx_consent_records_voice_recording
    ON consent_records (user_id, consent_type)
    WHERE consent_type = 'voice_recording';

CREATE INDEX IF NOT EXISTS idx_consent_records_expression_analysis
    ON consent_records (user_id, consent_type)
    WHERE consent_type = 'expression_analysis';

CREATE INDEX IF NOT EXISTS idx_consent_records_multimodal_assistance
    ON consent_records (user_id, consent_type)
    WHERE consent_type = 'multimodal_assistance';

-- Add updated_at trigger for consent_records
DROP TRIGGER IF EXISTS update_consent_records_updated_at ON consent_records;
CREATE TRIGGER update_consent_records_updated_at
    BEFORE UPDATE ON consent_records
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions on consent_records
GRANT SELECT, INSERT, UPDATE, DELETE ON consent_records TO authenticated;
GRANT ALL ON consent_records TO service_role;

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Enable RLS on all new tables
ALTER TABLE voice_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE camera_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistance_preferences ENABLE ROW LEVEL SECURITY;

-- Voice preferences policies
CREATE POLICY "Users can view own voice preferences"
    ON voice_preferences FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own voice preferences"
    ON voice_preferences FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own voice preferences"
    ON voice_preferences FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own voice preferences"
    ON voice_preferences FOR DELETE
    USING (auth.uid() = user_id);

-- Service role bypass for voice preferences
CREATE POLICY "Service role full access to voice preferences"
    ON voice_preferences FOR ALL
    USING (auth.role() = 'service_role');

-- Camera preferences policies
CREATE POLICY "Users can view own camera preferences"
    ON camera_preferences FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own camera preferences"
    ON camera_preferences FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own camera preferences"
    ON camera_preferences FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own camera preferences"
    ON camera_preferences FOR DELETE
    USING (auth.uid() = user_id);

-- Service role bypass for camera preferences
CREATE POLICY "Service role full access to camera preferences"
    ON camera_preferences FOR ALL
    USING (auth.role() = 'service_role');

-- Assistance preferences policies
CREATE POLICY "Users can view own assistance preferences"
    ON assistance_preferences FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own assistance preferences"
    ON assistance_preferences FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own assistance preferences"
    ON assistance_preferences FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own assistance preferences"
    ON assistance_preferences FOR DELETE
    USING (auth.uid() = user_id);

-- Service role bypass for assistance preferences
CREATE POLICY "Service role full access to assistance preferences"
    ON assistance_preferences FOR ALL
    USING (auth.role() = 'service_role');

-- ============================================================================
-- UPDATED_AT TRIGGERS
-- ============================================================================

-- Create updated_at trigger function if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to new tables
DROP TRIGGER IF EXISTS update_voice_preferences_updated_at ON voice_preferences;
CREATE TRIGGER update_voice_preferences_updated_at
    BEFORE UPDATE ON voice_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_camera_preferences_updated_at ON camera_preferences;
CREATE TRIGGER update_camera_preferences_updated_at
    BEFORE UPDATE ON camera_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_assistance_preferences_updated_at ON assistance_preferences;
CREATE TRIGGER update_assistance_preferences_updated_at
    BEFORE UPDATE ON assistance_preferences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Get or create default voice preferences
-- SECURITY DEFINER with auth.uid() check to prevent IDOR
CREATE OR REPLACE FUNCTION get_or_create_voice_preferences(p_user_id UUID)
RETURNS voice_preferences AS $$
DECLARE
    v_prefs voice_preferences;
BEGIN
    -- SECURITY CHECK: Ensure the caller can only access their own preferences
    IF auth.uid() IS NULL OR auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Cannot access preferences for another user';
    END IF;

    SELECT * INTO v_prefs FROM voice_preferences WHERE user_id = p_user_id;
    IF v_prefs IS NULL THEN
        INSERT INTO voice_preferences (user_id) VALUES (p_user_id)
        RETURNING * INTO v_prefs;
    END IF;
    RETURN v_prefs;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get or create default camera preferences
-- SECURITY DEFINER with auth.uid() check to prevent IDOR
CREATE OR REPLACE FUNCTION get_or_create_camera_preferences(p_user_id UUID)
RETURNS camera_preferences AS $$
DECLARE
    v_prefs camera_preferences;
BEGIN
    -- SECURITY CHECK: Ensure the caller can only access their own preferences
    IF auth.uid() IS NULL OR auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Cannot access preferences for another user';
    END IF;

    SELECT * INTO v_prefs FROM camera_preferences WHERE user_id = p_user_id;
    IF v_prefs IS NULL THEN
        INSERT INTO camera_preferences (user_id) VALUES (p_user_id)
        RETURNING * INTO v_prefs;
    END IF;
    RETURN v_prefs;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get or create default assistance preferences
-- SECURITY DEFINER with auth.uid() check to prevent IDOR
CREATE OR REPLACE FUNCTION get_or_create_assistance_preferences(p_user_id UUID)
RETURNS assistance_preferences AS $$
DECLARE
    v_prefs assistance_preferences;
BEGIN
    -- SECURITY CHECK: Ensure the caller can only access their own preferences
    IF auth.uid() IS NULL OR auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Cannot access preferences for another user';
    END IF;

    SELECT * INTO v_prefs FROM assistance_preferences WHERE user_id = p_user_id;
    IF v_prefs IS NULL THEN
        INSERT INTO assistance_preferences (user_id) VALUES (p_user_id)
        RETURNING * INTO v_prefs;
    END IF;
    RETURN v_prefs;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- GRANTS
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON voice_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON camera_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON assistance_preferences TO authenticated;

GRANT ALL ON voice_preferences TO service_role;
GRANT ALL ON camera_preferences TO service_role;
GRANT ALL ON assistance_preferences TO service_role;

GRANT EXECUTE ON FUNCTION get_or_create_voice_preferences(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_or_create_camera_preferences(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_or_create_assistance_preferences(UUID) TO authenticated;

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE voice_preferences IS 'User voice settings (STT/TTS providers, language, voice, rate, pitch, privacy)';
COMMENT ON TABLE camera_preferences IS 'User camera settings (facing mode, landmarks, consent, privacy mode)';
COMMENT ON TABLE assistance_preferences IS 'User multimodal assistance configuration (weights, thresholds, dismissed interventions)';
COMMENT ON COLUMN voice_preferences.local_processing_only IS 'When true, only local Web Speech API is used (no cloud APIs)';
COMMENT ON COLUMN camera_preferences.privacy_mode IS 'strict = no landmarks stored, standard = landmarks stored locally';
COMMENT ON COLUMN assistance_preferences.expression_weight IS 'Weight (0-1) for expression signals in intervention prioritization';
COMMENT ON COLUMN assistance_preferences.dismissed_interventions IS 'Array of permanently dismissed intervention IDs';