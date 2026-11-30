-- Phase 12: AI Teacher Core & Persistence
-- Teacher identity, learner memory, enhanced conversations, teaching sessions
-- Created: 2026-11-22

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- TEACHER IDENTITIES
-- Stable teacher persona for each student - survives provider/model changes
-- ============================================================================

CREATE TABLE teacher_identities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    -- Teaching personality
    name TEXT NOT NULL DEFAULT 'Atlas Teacher',
    teaching_philosophy TEXT NOT NULL DEFAULT 'Guide students to discover answers through structured questioning, clear explanations, and hands-on practice. Adapt to each learner''s pace and style.',
    communication_style TEXT NOT NULL DEFAULT 'encouraging, patient, precise, adaptive',
    explanation_preferences JSONB NOT NULL DEFAULT '{
        "use_analogies": true,
        "code_first": false,
        "visual_aids": true,
        "step_by_step": true,
        "check_understanding": true
    }',
    teaching_behavior JSONB NOT NULL DEFAULT '{
        "proactive_hints": true,
        "celebrate_progress": true,
        "normalize_mistakes": true,
        "encourage_exploration": true,
        "adapt_difficulty": true
    }',
    -- Supported modalities
    supported_modalities TEXT[] NOT NULL DEFAULT ARRAY['text', 'code', 'diagram', 'voice'],
    -- Subject context (what this teacher knows)
    subject_domains TEXT[] NOT NULL DEFAULT ARRAY['frontend', 'backend', 'database', 'devops', 'data', 'ai-ml', 'testing', 'fullstack'],
    -- Personalization settings (student-controlled)
    personalization JSONB NOT NULL DEFAULT '{
        "preferred_pace": "normal",
        "preferred_depth": "balanced",
        "voice_enabled": false,
        "camera_enabled": false,
        "hint_frequency": "balanced",
        "explanation_length": "medium",
        "language": "en"
    }',
    -- Version for migration tracking
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

CREATE INDEX idx_teacher_identities_user_id ON teacher_identities(user_id);

-- ============================================================================
-- LEARNER MEMORY
-- Persistent memory across sessions with clear type distinctions
-- ============================================================================

CREATE TYPE memory_type AS ENUM (
    'observed_fact',      -- Directly observed: completed lesson, passed assessment, wrote code
    'student_preference', -- Explicitly stated by student
    'assessment_evidence', -- From assessment results (rubric scores, competency evidence)
    'inferred_pattern',   -- Derived from behavior (repeated mistakes, debugging style, learning velocity)
    'conversational_context' -- Temporary: current lesson, active doubt, recent topic
);

CREATE TYPE memory_confidence AS ENUM ('low', 'medium', 'high', 'verified');

CREATE TABLE learner_memory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    -- Memory classification
    memory_type memory_type NOT NULL,
    confidence memory_confidence NOT NULL DEFAULT 'medium',
    -- Content
    category TEXT NOT NULL, -- e.g., 'concept', 'skill', 'mistake_pattern', 'preference', 'goal', 'context'
    key TEXT NOT NULL,      -- e.g., 'async_await_confusion', 'prefers_visual_explanations', 'current_lesson'
    value JSONB NOT NULL,   -- Structured value depending on category
    -- Source tracking
    source TEXT NOT NULL,   -- 'lesson_completion', 'assessment', 'explicit_input', 'inference', 'conversation'
    source_id TEXT,         -- lesson_id, assessment_id, conversation_id, etc.
    -- Validation
    verified_by_student BOOLEAN NOT NULL DEFAULT FALSE,
    contradicted_by TEXT,   -- If later evidence contradicts, reference to contradicting memory
    -- Lifecycle
    expires_at TIMESTAMPTZ, -- For conversational_context and time-bound inferences
    superseded_by UUID REFERENCES learner_memory(id), -- Link to updated version
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_learner_memory_user_id ON learner_memory(user_id);
CREATE INDEX idx_learner_memory_type ON learner_memory(memory_type);
CREATE INDEX idx_learner_memory_category ON learner_memory(category);
CREATE INDEX idx_learner_memory_key ON learner_memory(user_id, key);
CREATE INDEX idx_learner_memory_expires ON learner_memory(expires_at) WHERE expires_at IS NOT NULL;
-- Note: Partial index with NOW() not supported; using regular index instead
CREATE INDEX idx_learner_memory_active ON learner_memory(user_id, memory_type);

-- ============================================================================
-- TEACHER CONVERSATIONS (Enhanced from Phase 9)
-- ============================================================================

-- Add teaching-specific columns to existing ai_conversations
ALTER TABLE ai_conversations
    ADD COLUMN IF NOT EXISTS teaching_context JSONB DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS current_lesson_id UUID REFERENCES lessons(id),
    ADD COLUMN IF NOT EXISTS current_objective TEXT,
    ADD COLUMN IF NOT EXISTS active_doubt TEXT,
    ADD COLUMN IF NOT EXISTS teaching_mode TEXT CHECK (teaching_mode IN ('teaching', 'doubt', 'practice', 'review')) DEFAULT 'teaching',
    ADD COLUMN IF NOT EXISTS session_id UUID; -- Links to teaching_sessions

-- ============================================================================
-- TEACHING SESSIONS
-- Track structured teaching interactions
-- ============================================================================

CREATE TYPE teaching_session_type AS ENUM (
    'lesson_teaching',    -- Guided lesson progression
    'doubt_resolution',   -- Student interrupted with question
    'practice_guidance',  -- Exercise/debugging help
    'concept_explanation', -- Standalone explanation request
    'review_session',     -- Spaced repetition / review
    'project_guidance'    -- Project milestone help
);

CREATE TYPE teaching_session_status AS ENUM (
    'active',
    'paused',      -- Student left, can resume
    'completed',   -- Objective achieved
    'abandoned'    -- Student didn't return
);

CREATE TABLE teaching_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    session_type teaching_session_type NOT NULL,
    status teaching_session_status NOT NULL DEFAULT 'active',
    -- Context
    lesson_id UUID REFERENCES lessons(id),
    exercise_id UUID REFERENCES challenges(id),
    project_id UUID REFERENCES projects(id),
    -- Objectives
    learning_objective TEXT,
    current_concept TEXT,
    concepts_covered TEXT[] DEFAULT '{}',
    -- Progress
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    -- Adaptive state
    difficulty_adjustment INTEGER DEFAULT 0, -- -2 to +2
    pace_adjustment TEXT DEFAULT 'normal',   -- 'slower', 'normal', 'faster'
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_teaching_sessions_user_id ON teaching_sessions(user_id, last_activity_at DESC);
CREATE INDEX idx_teaching_sessions_conversation ON teaching_sessions(conversation_id);
CREATE INDEX idx_teaching_sessions_lesson ON teaching_sessions(lesson_id);
CREATE INDEX idx_teaching_sessions_status ON teaching_sessions(status) WHERE status IN ('active', 'paused');

-- ============================================================================
-- TEACHING ACTIVITIES
-- Structured log of teaching actions for analysis and continuity
-- ============================================================================

CREATE TYPE teaching_activity_type AS ENUM (
    'introduce_concept',
    'explain_fundamentals',
    'break_down_topic',
    'give_example',
    'use_analogy',
    'demonstrate_code',
    'ask_question',
    'check_understanding',
    'give_hint',
    'explain_mistake',
    'guide_debugging',
    'provide_exercise',
    'guide_project',
    'revisit_prerequisite',
    'summarize',
    'transition',
    'handle_doubt',
    'adapt_approach'
);

CREATE TABLE teaching_activities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES teaching_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    activity_type teaching_activity_type NOT NULL,
    -- Content
    concept TEXT,
    explanation TEXT,
    visual_artifact_id UUID, -- Reference to visual_learning_artifacts
    exercise_id UUID REFERENCES challenges(id),
    code_demonstrated TEXT,
    question_asked TEXT,
    student_response TEXT,
    -- Outcome
    understood BOOLEAN, -- Null = not checked yet, true/false = checked
    student_feedback TEXT, -- 'helpful', 'confusing', 'too_fast', 'too_slow', 'just_right'
    -- Adaptive response
    adaptation_triggered BOOLEAN DEFAULT FALSE,
    adaptation_type TEXT, -- 'slowed_down', 'added_example', 'changed_analogy', 'simplified', 'deepened'
    -- Timing
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    duration_ms INTEGER,
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_teaching_activities_session ON teaching_activities(session_id, started_at);
CREATE INDEX idx_teaching_activities_user ON teaching_activities(user_id, created_at DESC);
CREATE INDEX idx_teaching_activities_type ON teaching_activities(activity_type);

-- ============================================================================
-- VISUAL LEARNING ARTIFACTS
-- Store generated diagrams, simulations, visual explanations
-- ============================================================================

CREATE TYPE visual_artifact_type AS ENUM (
    'flowchart',
    'architecture_diagram',
    'data_structure',
    'algorithm_visualization',
    'process_diagram',
    'network_diagram',
    'database_relationship',
    'execution_flow',
    'state_transition',
    'interactive_simulation',
    'code_execution_animation',
    'animated_demo'
);

CREATE TYPE visual_render_format AS ENUM (
    'mermaid',
    'svg',
    'react_flow',
    'katex',
    'monaco',
    'pyodide',
    'pglite',
    'custom_js'
);

CREATE TABLE visual_learning_artifacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,
    activity_id UUID REFERENCES teaching_activities(id) ON DELETE SET NULL,
    artifact_type visual_artifact_type NOT NULL,
    render_format visual_render_format NOT NULL,
    -- Content
    title TEXT NOT NULL,
    description TEXT,
    source_code TEXT NOT NULL, -- Mermaid source, SVG, React Flow JSON, etc.
    validated BOOLEAN NOT NULL DEFAULT FALSE,
    validation_errors JSONB,
    -- Rendering config
    config JSONB DEFAULT '{}', -- width, height, theme, interactive, etc.
    -- Usage
    view_count INTEGER DEFAULT 0,
    last_viewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_visual_artifacts_user ON visual_learning_artifacts(user_id, created_at DESC);
CREATE INDEX idx_visual_artifacts_session ON visual_learning_artifacts(session_id);
CREATE INDEX idx_visual_artifacts_type ON visual_learning_artifacts(artifact_type);

-- ============================================================================
-- AI GATEWAY ENHANCEMENTS
-- Provider capability tracking and health
-- ============================================================================

CREATE TABLE ai_provider_capabilities (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider_type TEXT NOT NULL CHECK (provider_type IN ('mock', 'openai', 'anthropic', 'local')),
    model_id TEXT NOT NULL,
    -- Capabilities
    supports_streaming BOOLEAN NOT NULL DEFAULT TRUE,
    supports_tools BOOLEAN NOT NULL DEFAULT FALSE,
    supports_vision BOOLEAN NOT NULL DEFAULT FALSE,
    supports_audio_input BOOLEAN NOT NULL DEFAULT FALSE,
    supports_audio_output BOOLEAN NOT NULL DEFAULT FALSE,
    max_context_tokens INTEGER NOT NULL,
    max_output_tokens INTEGER NOT NULL,
    -- Quality indicators (1-10)
    reasoning_quality INTEGER DEFAULT 7,
    coding_quality INTEGER DEFAULT 7,
    instruction_following INTEGER DEFAULT 7,
    multilingual_support INTEGER DEFAULT 5,
    -- Cost (per 1k tokens)
    input_cost_usd NUMERIC(10, 6) DEFAULT 0,
    output_cost_usd NUMERIC(10, 6) DEFAULT 0,
    -- Availability
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    last_health_check TIMESTAMPTZ,
    health_status TEXT CHECK (health_status IN ('healthy', 'degraded', 'unhealthy', 'unknown')) DEFAULT 'unknown',
    -- Metadata
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(provider_type, model_id)
);

CREATE INDEX idx_ai_provider_capabilities_available ON ai_provider_capabilities(is_available, provider_type) WHERE is_available = TRUE;

-- ============================================================================
-- AI GATEWAY REQUEST LOGGING (for monitoring and debugging)
-- ============================================================================

CREATE TABLE ai_gateway_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    conversation_id UUID REFERENCES ai_conversations(id) ON DELETE SET NULL,
    session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,
    -- Request
    provider_type TEXT NOT NULL,
    model_id TEXT NOT NULL,
    request_type TEXT NOT NULL CHECK (request_type IN ('hint', 'explanation', 'debug', 'recommendation', 'conversation', 'voice_stt', 'voice_tts', 'visual_generation')),
    input_tokens INTEGER NOT NULL DEFAULT 0,
    estimated_output_tokens INTEGER NOT NULL DEFAULT 0,
    -- Response
    actual_output_tokens INTEGER,
    latency_ms INTEGER,
    status TEXT NOT NULL CHECK (status IN ('success', 'error', 'timeout', 'rate_limited', 'cost_limit', 'safety_blocked')),
    error_code TEXT,
    error_message TEXT,
    -- Safety
    safety_checks_passed BOOLEAN NOT NULL DEFAULT TRUE,
    safety_events JSONB DEFAULT '[]',
    -- Cost
    estimated_cost_usd NUMERIC(10, 6) DEFAULT 0,
    actual_cost_usd NUMERIC(10, 6) DEFAULT 0,
    -- Timing
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_gateway_requests_user ON ai_gateway_requests(user_id, created_at DESC);
CREATE INDEX idx_ai_gateway_requests_provider ON ai_gateway_requests(provider_type, model_id, created_at DESC);
CREATE INDEX idx_ai_gateway_requests_status ON ai_gateway_requests(status);
CREATE INDEX idx_ai_gateway_requests_type ON ai_gateway_requests(request_type);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- Teacher Identities
ALTER TABLE teacher_identities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "teacher_identities_own_all" ON teacher_identities
    FOR ALL USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "teacher_identities_instructor_read" ON teacher_identities
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('instructor', 'admin'))
    );

-- Learner Memory
ALTER TABLE learner_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "learner_memory_own_all" ON learner_memory
    FOR ALL USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "learner_memory_instructor_read" ON learner_memory
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('instructor', 'admin'))
    );

-- Teaching Sessions
ALTER TABLE teaching_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "teaching_sessions_own_all" ON teaching_sessions
    FOR ALL USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "teaching_sessions_instructor_read" ON teaching_sessions
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('instructor', 'admin'))
    );

-- Teaching Activities
ALTER TABLE teaching_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "teaching_activities_own_all" ON teaching_activities
    FOR ALL USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "teaching_activities_instructor_read" ON teaching_activities
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('instructor', 'admin'))
    );

-- Visual Learning Artifacts
ALTER TABLE visual_learning_artifacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "visual_artifacts_own_all" ON visual_learning_artifacts
    FOR ALL USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "visual_artifacts_instructor_read" ON visual_learning_artifacts
    FOR SELECT USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('instructor', 'admin'))
    );

-- AI Provider Capabilities (read-only for users, admin manage)
ALTER TABLE ai_provider_capabilities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "provider_capabilities_read_all" ON ai_provider_capabilities
    FOR SELECT USING (TRUE);

CREATE POLICY "provider_capabilities_admin_all" ON ai_provider_capabilities
    FOR ALL USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- AI Gateway Requests
ALTER TABLE ai_gateway_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "gateway_requests_own_read" ON ai_gateway_requests
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "gateway_requests_system_insert" ON ai_gateway_requests
    FOR INSERT WITH CHECK (TRUE); -- Service role

CREATE POLICY "gateway_requests_admin_all" ON ai_gateway_requests
    FOR ALL USING (
        EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
    );

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================

CREATE TRIGGER update_teacher_identities_updated_at
    BEFORE UPDATE ON teacher_identities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_learner_memory_updated_at
    BEFORE UPDATE ON learner_memory
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_teaching_sessions_updated_at
    BEFORE UPDATE ON teaching_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_visual_artifacts_updated_at
    BEFORE UPDATE ON visual_learning_artifacts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ai_provider_capabilities_updated_at
    BEFORE UPDATE ON ai_provider_capabilities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

-- Insert default provider capabilities
INSERT INTO ai_provider_capabilities (provider_type, model_id, supports_streaming, supports_tools, supports_vision, supports_audio_input, supports_audio_output, max_context_tokens, max_output_tokens, reasoning_quality, coding_quality, instruction_following, multilingual_support, input_cost_usd, output_cost_usd, is_available, health_status) VALUES
-- Mock provider
('mock', 'mock-model-v1', TRUE, FALSE, FALSE, FALSE, FALSE, 4096, 4096, 3, 3, 5, 3, 0, 0, TRUE, 'healthy'),
-- OpenAI models
('openai', 'gpt-4o', TRUE, TRUE, TRUE, TRUE, FALSE, 128000, 4096, 9, 9, 9, 8, 0.005, 0.015, FALSE, 'unknown'),
('openai', 'gpt-4o-mini', TRUE, TRUE, TRUE, FALSE, FALSE, 128000, 4096, 8, 8, 8, 7, 0.00015, 0.0006, FALSE, 'unknown'),
('openai', 'gpt-4-turbo', TRUE, TRUE, TRUE, FALSE, FALSE, 128000, 4096, 9, 9, 9, 8, 0.01, 0.03, FALSE, 'unknown'),
('openai', 'gpt-3.5-turbo', TRUE, TRUE, FALSE, FALSE, FALSE, 16385, 4096, 6, 7, 7, 6, 0.0005, 0.0015, FALSE, 'unknown'),
-- Anthropic models
('anthropic', 'claude-3-5-sonnet-20241022', TRUE, TRUE, TRUE, FALSE, FALSE, 200000, 8192, 9, 9, 9, 8, 0.003, 0.015, FALSE, 'unknown'),
('anthropic', 'claude-3-5-haiku-20241022', TRUE, TRUE, TRUE, FALSE, FALSE, 200000, 8192, 8, 8, 8, 7, 0.0008, 0.004, FALSE, 'unknown'),
('anthropic', 'claude-3-opus-20240229', TRUE, TRUE, TRUE, FALSE, FALSE, 200000, 4096, 9, 9, 9, 8, 0.015, 0.075, FALSE, 'unknown'),
('anthropic', 'claude-3-haiku-20240307', TRUE, TRUE, TRUE, FALSE, FALSE, 200000, 4096, 7, 7, 7, 6, 0.00025, 0.00125, FALSE, 'unknown'),
-- Local models (Ollama)
('local', 'llama3.2', TRUE, FALSE, FALSE, FALSE, FALSE, 128000, 4096, 7, 7, 7, 5, 0, 0, FALSE, 'unknown'),
('local', 'llama3.1', TRUE, FALSE, FALSE, FALSE, FALSE, 128000, 4096, 8, 8, 8, 6, 0, 0, FALSE, 'unknown'),
('local', 'mistral', TRUE, FALSE, FALSE, FALSE, FALSE, 32768, 4096, 6, 7, 6, 4, 0, 0, FALSE, 'unknown'),
('local', 'codellama', TRUE, FALSE, FALSE, FALSE, FALSE, 16384, 4096, 7, 8, 7, 4, 0, 0, FALSE, 'unknown'),
('local', 'phi3', TRUE, FALSE, FALSE, FALSE, FALSE, 128000, 4096, 6, 6, 6, 4, 0, 0, FALSE, 'unknown')
ON CONFLICT (provider_type, model_id) DO UPDATE SET
    supports_streaming = EXCLUDED.supports_streaming,
    supports_tools = EXCLUDED.supports_tools,
    supports_vision = EXCLUDED.supports_vision,
    supports_audio_input = EXCLUDED.supports_audio_input,
    supports_audio_output = EXCLUDED.supports_audio_output,
    max_context_tokens = EXCLUDED.max_context_tokens,
    max_output_tokens = EXCLUDED.max_output_tokens,
    reasoning_quality = EXCLUDED.reasoning_quality,
    coding_quality = EXCLUDED.coding_quality,
    instruction_following = EXCLUDED.instruction_following,
    multilingual_support = EXCLUDED.multilingual_support,
    input_cost_usd = EXCLUDED.input_cost_usd,
    output_cost_usd = EXCLUDED.output_cost_usd,
    updated_at = NOW();