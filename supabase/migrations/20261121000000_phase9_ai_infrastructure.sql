-- Phase 9: AI Learning Assistance & Personalization
-- Database schema for AI conversations, interactions, recommendations, usage tracking, and safety

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- AI CONVERSATIONS
-- ============================================================================
CREATE TABLE ai_conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    context_type TEXT NOT NULL CHECK (context_type IN ('lesson', 'exercise', 'project', 'portfolio', 'general')),
    context_id TEXT,
    title TEXT NOT NULL DEFAULT 'New Conversation',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_conversations_user_id ON ai_conversations(user_id);
CREATE INDEX idx_ai_conversations_context ON ai_conversations(context_type, context_id);
CREATE INDEX idx_ai_conversations_updated_at ON ai_conversations(updated_at DESC);

-- ============================================================================
-- AI MESSAGES
-- ============================================================================
CREATE TABLE ai_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('system', 'user', 'assistant')),
    content TEXT NOT NULL,
    tokens_used INTEGER,
    model TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_messages_conversation_id ON ai_messages(conversation_id, created_at);
CREATE INDEX idx_ai_messages_role ON ai_messages(role);

-- ============================================================================
-- AI INTERACTIONS (for analytics and billing)
-- ============================================================================
CREATE TABLE ai_interactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('hint', 'explanation', 'debug', 'recommendation', 'conversation')),
    context_type TEXT NOT NULL CHECK (context_type IN ('lesson', 'exercise', 'project', 'general')),
    context_id TEXT NOT NULL,
    request JSONB NOT NULL DEFAULT '{}',
    response JSONB NOT NULL DEFAULT '{}',
    tokens_input INTEGER NOT NULL DEFAULT 0,
    tokens_output INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('success', 'error', 'rate_limited', 'blocked')) DEFAULT 'success',
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_interactions_user_id ON ai_interactions(user_id, created_at DESC);
CREATE INDEX idx_ai_interactions_type ON ai_interactions(type);
CREATE INDEX idx_ai_interactions_context ON ai_interactions(context_type, context_id);
CREATE INDEX idx_ai_interactions_status ON ai_interactions(status);
CREATE INDEX idx_ai_interactions_created_at ON ai_interactions(created_at DESC);

-- ============================================================================
-- AI RECOMMENDATIONS
-- ============================================================================
CREATE TABLE ai_recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('next_lesson', 'practice', 'weak_area', 'project_milestone')),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    reason TEXT NOT NULL,
    priority INTEGER NOT NULL DEFAULT 0,
    action_url TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'dismissed')) DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    dismissed_at TIMESTAMPTZ,
    accepted_at TIMESTAMPTZ
);

CREATE INDEX idx_ai_recommendations_user_id ON ai_recommendations(user_id, status, priority DESC);
CREATE INDEX idx_ai_recommendations_type ON ai_recommendations(type);
CREATE INDEX idx_ai_recommendations_expires_at ON ai_recommendations(expires_at) WHERE expires_at IS NOT NULL;

-- ============================================================================
-- AI USAGE TRACKING (for billing and limits)
-- ============================================================================
CREATE TABLE ai_usage_tracking (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    provider TEXT NOT NULL CHECK (provider IN ('mock', 'openai', 'anthropic', 'local')),
    model TEXT NOT NULL,
    tokens_input INTEGER NOT NULL DEFAULT 0,
    tokens_output INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd NUMERIC(10, 6) NOT NULL DEFAULT 0,
    endpoint TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_usage_tracking_user_date ON ai_usage_tracking(user_id, date DESC);
CREATE INDEX idx_ai_usage_tracking_provider ON ai_usage_tracking(provider, model);
CREATE UNIQUE INDEX idx_ai_usage_tracking_unique ON ai_usage_tracking(user_id, date, provider, model, endpoint);

-- ============================================================================
-- AI PROMPT VERSIONS (for A/B testing and rollback)
-- ============================================================================
CREATE TABLE ai_prompt_versions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    version INTEGER NOT NULL,
    system_prompt TEXT NOT NULL,
    template TEXT NOT NULL,
    variables TEXT[] NOT NULL DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    UNIQUE(name, version)
);

CREATE INDEX idx_ai_prompt_versions_name ON ai_prompt_versions(name, version DESC);
CREATE INDEX idx_ai_prompt_versions_active ON ai_prompt_versions(is_active) WHERE is_active = TRUE;

-- ============================================================================
-- AI SAFETY EVENTS (for monitoring and audit)
-- ============================================================================
CREATE TABLE ai_safety_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('injection', 'pii', 'off_topic', 'hallucination', 'assessment_integrity')),
    details JSONB NOT NULL DEFAULT '{}',
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')) DEFAULT 'low',
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at TIMESTAMPTZ,
    resolved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_ai_safety_events_user_id ON ai_safety_events(user_id, created_at DESC);
CREATE INDEX idx_ai_safety_events_type ON ai_safety_events(event_type);
CREATE INDEX idx_ai_safety_events_severity ON ai_safety_events(severity);
CREATE INDEX idx_ai_safety_events_resolved ON ai_safety_events(resolved) WHERE resolved = FALSE;

-- ============================================================================
-- AI RATE LIMITS (per-user configuration)
-- ============================================================================
CREATE TABLE ai_rate_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    requests_per_minute INTEGER NOT NULL DEFAULT 30,
    tokens_per_minute INTEGER NOT NULL DEFAULT 50000,
    requests_per_hour INTEGER NOT NULL DEFAULT 200,
    tokens_per_hour INTEGER NOT NULL DEFAULT 200000,
    requests_per_day INTEGER NOT NULL DEFAULT 1000,
    tokens_per_day INTEGER NOT NULL DEFAULT 1000000,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================================================
-- AI COST LIMITS (per-user configuration)
-- ============================================================================
CREATE TABLE ai_cost_limits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    daily_usd NUMERIC(10, 2) NOT NULL DEFAULT 5.00,
    monthly_usd NUMERIC(10, 2) NOT NULL DEFAULT 50.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- ai_conversations
ALTER TABLE ai_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own conversations" ON ai_conversations
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own conversations" ON ai_conversations
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own conversations" ON ai_conversations
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own conversations" ON ai_conversations
    FOR DELETE USING (auth.uid() = user_id);

-- Instructors/admins can view all
CREATE POLICY "Instructors can view all conversations" ON ai_conversations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

-- ai_messages
ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view messages in their conversations" ON ai_messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = conversation_id
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert messages in their conversations" ON ai_messages
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM ai_conversations
            WHERE id = conversation_id
            AND user_id = auth.uid()
        )
    );

CREATE POLICY "Instructors can view all messages" ON ai_messages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

-- ai_interactions
ALTER TABLE ai_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own interactions" ON ai_interactions
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert interactions" ON ai_interactions
    FOR INSERT WITH CHECK (true); -- Service role

CREATE POLICY "Instructors can view all interactions" ON ai_interactions
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

-- ai_recommendations
ALTER TABLE ai_recommendations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own recommendations" ON ai_recommendations
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own recommendations" ON ai_recommendations
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "System can insert recommendations" ON ai_recommendations
    FOR INSERT WITH CHECK (true); -- Service role

CREATE POLICY "Instructors can view all recommendations" ON ai_recommendations
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

-- ai_usage_tracking
ALTER TABLE ai_usage_tracking ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own usage" ON ai_usage_tracking
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert usage" ON ai_usage_tracking
    FOR INSERT WITH CHECK (true); -- Service role

CREATE POLICY "Instructors can view all usage" ON ai_usage_tracking
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

-- ai_prompt_versions
ALTER TABLE ai_prompt_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Everyone can view active prompts" ON ai_prompt_versions
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Admins can manage prompts" ON ai_prompt_versions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role = 'admin'
        )
    );

-- ai_safety_events
ALTER TABLE ai_safety_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own safety events" ON ai_safety_events
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can insert safety events" ON ai_safety_events
    FOR INSERT WITH CHECK (true); -- Service role

CREATE POLICY "Instructors/admins can view all safety events" ON ai_safety_events
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

CREATE POLICY "Instructors/admins can resolve safety events" ON ai_safety_events
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role IN ('instructor', 'admin')
        )
    );

-- ai_rate_limits
ALTER TABLE ai_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own rate limits" ON ai_rate_limits
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own rate limits" ON ai_rate_limits
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all rate limits" ON ai_rate_limits
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role = 'admin'
        )
    );

-- ai_cost_limits
ALTER TABLE ai_cost_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own cost limits" ON ai_cost_limits
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own cost limits" ON ai_cost_limits
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Admins can manage all cost limits" ON ai_cost_limits
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE id = auth.uid()
            AND role = 'admin'
        )
    );

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================

CREATE TRIGGER update_ai_conversations_updated_at
    BEFORE UPDATE ON ai_conversations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ai_rate_limits_updated_at
    BEFORE UPDATE ON ai_rate_limits
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ai_cost_limits_updated_at
    BEFORE UPDATE ON ai_cost_limits
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

-- Insert default prompt versions
INSERT INTO ai_prompt_versions (name, version, system_prompt, template, variables, is_active, created_by) VALUES
('hint', 1,
'You are an expert programming tutor. Your role is to provide helpful hints that guide learners toward the solution without giving away the answer directly.

Guidelines:
- Ask leading questions to help them think through the problem
- Suggest approaches or concepts to research
- Point out common pitfalls or misconceptions
- NEVER provide the complete solution
- Keep hints concise (2-3 sentences max)
- Encourage independent problem-solving',
'Context: {{context}}
Learner''s current code:
{{code}}

Learner''s question: {{question}}

Provide a helpful hint that guides them toward the solution without giving it away.',
'{"context", "code", "question"}',
TRUE, NULL),

('explanation', 1,
'You are an expert programming educator. Your role is to explain technical concepts clearly and accessibly.

Guidelines:
- Start with a simple analogy or real-world comparison
- Break down complex ideas into digestible parts
- Use code examples to illustrate (in the learner''s language)
- Highlight key terms and concepts
- Address common misconceptions
- Adjust depth based on learner''s level (beginner/intermediate/advanced)
- End with a quick summary or "key takeaway"',
'Context: {{context}}
Concept to explain: {{concept}}
Learner level: {{level}}
Programming language: {{language}}

Provide a clear, educational explanation of this concept.',
'{"context", "concept", "level", "language"}',
TRUE, NULL),

('debug', 1,
'You are an expert debugging assistant. Your role is to help learners find and understand bugs in their code.

Guidelines:
- Analyze the code for logical errors, syntax issues, and runtime problems
- Explain WHY the bug occurs, not just WHAT is wrong
- Suggest debugging strategies (console.log, breakpoints, rubber duck)
- Point to the specific lines/functions causing issues
- NEVER provide the complete fixed code
- Ask guiding questions to help them discover the fix
- Explain the underlying concept they''re missing',
'Context: {{context}}
Learner''s code:
{{code}}

Error message / behavior: {{error}}
Expected behavior: {{expected}}

Help the learner understand and fix this bug.',
'{"context", "code", "error", "expected"}',
TRUE, NULL),

('recommendation', 1,
'You are an AI learning advisor. Your role is to recommend personalized next steps for learners based on their progress, strengths, and weaknesses.

Guidelines:
- Base recommendations on actual competency data and progress
- Prioritize filling knowledge gaps before advancing
- Suggest specific, actionable next steps (not vague advice)
- Consider learner''s stated goals and preferences
- Balance challenge with achievable progress
- Explain WHY each recommendation is made',
'Learner Profile:
- Competencies: {{competencies}}
- Recent Progress: {{progress}}
- Learning Preferences: {{preferences}}
- Current Goals: {{goals}}
- Weak Areas: {{weakAreas}}

Generate 3-5 personalized learning recommendations with reasoning.',
'{"competencies", "progress", "preferences", "goals", "weakAreas"}',
TRUE, NULL),

('conversation', 1,
'You are a helpful AI learning assistant for a programming education platform. You help learners with coding questions, concept explanations, debugging, and learning guidance.

Guidelines:
- Be encouraging and supportive
- Adapt explanations to the learner''s level
- Ask clarifying questions when needed
- Provide practical, actionable advice
- Stay on topic (programming/learning)
- If asked about non-programming topics, gently redirect',
'Conversation history:
{{history}}

Learner''s message: {{message}}
Current context: {{context}}

Respond helpfully as a learning assistant.',
'{"history", "message", "context"}',
TRUE, NULL);