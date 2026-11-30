-- Phase 13: Adaptive Multimodal Teaching Engine
-- Adds structured teaching engine, adaptive parameters, visual artifacts, practice generation, session continuity

-- ============================================================================
-- TEACHING STRATEGIES & ADAPTATION
-- ============================================================================

CREATE TABLE teaching_strategies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,                    -- 'introduce_concept', 'explain_fundamentals', etc.
    description TEXT NOT NULL,
    category TEXT NOT NULL,                       -- 'introduce', 'explain', 'demonstrate', 'question', 'guide', 'practice', 'review'
    required_modalities TEXT[] DEFAULT '{}',      -- modalities this strategy needs
    applicable_modes TEXT[] DEFAULT '{}',         -- 'teaching', 'doubt', 'practice', 'review'
    default_parameters JSONB DEFAULT '{}',        -- default adaptive parameters
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Adaptive teaching parameters per student per concept
CREATE TABLE teaching_adaptations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    concept_key TEXT NOT NULL,                    -- concept identifier
    subject_domain TEXT NOT NULL,                 -- 'frontend', 'backend', 'database', etc.

    -- Depth adaptation
    explanation_depth TEXT DEFAULT 'balanced',    -- 'overview', 'balanced', 'deep'
    vocabulary_level TEXT DEFAULT 'intermediate', -- 'beginner', 'intermediate', 'advanced'

    -- Pace adaptation
    preferred_pace TEXT DEFAULT 'normal',         -- 'slower', 'normal', 'faster'
    step_granularity TEXT DEFAULT 'medium',       -- 'fine', 'medium', 'coarse'

    -- Example adaptation
    example_type_preference TEXT DEFAULT 'mixed', -- 'code', 'analogy', 'visual', 'mixed', 'real_world'
    example_count INTEGER DEFAULT 2,

    -- Practice adaptation
    practice_difficulty TEXT DEFAULT 'adaptive',  -- 'easier', 'adaptive', 'harder'
    practice_type_preference TEXT DEFAULT 'mixed', -- 'guided', 'independent', 'debugging', 'completion', 'mixed'
    hint_frequency TEXT DEFAULT 'balanced',       -- 'minimal', 'balanced', 'frequent'

    -- Visual adaptation
    visual_preference TEXT DEFAULT 'enabled',     -- 'disabled', 'enabled', 'interactive_only'
    diagram_complexity TEXT DEFAULT 'medium',     -- 'simple', 'medium', 'complex'

    -- Guidance adaptation
    guidance_style TEXT DEFAULT 'socratic',       -- 'directive', 'socratic', 'coaching', 'discovery'
    check_understanding_frequency TEXT DEFAULT 'regular', -- 'rare', 'regular', 'frequent'

    -- Evidence-based confidence (0-1)
    confidence_score NUMERIC(3,2) DEFAULT 0.5,
    evidence_count INTEGER DEFAULT 0,
    last_updated TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id, concept_key)
);

CREATE INDEX idx_teaching_adaptations_user ON teaching_adaptations(user_id);
CREATE INDEX idx_teaching_adaptations_concept ON teaching_adaptations(concept_key);

-- ============================================================================
-- VISUAL LEARNING ARTIFACTS (extended from Phase 12)
-- ============================================================================

-- Visual artifact templates for common teaching patterns
CREATE TABLE visual_artifact_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    artifact_type TEXT NOT NULL,                  -- 'flowchart', 'architecture_diagram', etc.
    render_format TEXT NOT NULL,                  -- 'mermaid', 'react_flow', 'svg', 'katex', 'pyodide', 'pglite'
    subject_domains TEXT[] DEFAULT '{}',          -- applicable domains
    concepts TEXT[] DEFAULT '{}',                 -- concept keys this template serves
    source_template TEXT NOT NULL,                -- template source code with {{variables}}
    default_config JSONB DEFAULT '{}',
    validation_rules JSONB DEFAULT '{}',
    is_built_in BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_visual_templates_type ON visual_artifact_templates(artifact_type);
CREATE INDEX idx_visual_templates_domain ON visual_artifact_templates USING GIN(subject_domains);
CREATE INDEX idx_visual_templates_concepts ON visual_artifact_templates USING GIN(concepts);

-- ============================================================================
-- PRACTICE GENERATION
-- ============================================================================

CREATE TABLE practice_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    practice_type TEXT NOT NULL,                  -- 'guided_exercise', 'debugging', 'code_completion', 'concept_check', 'sql_query', 'mini_project'
    subject_domain TEXT NOT NULL,
    concepts TEXT[] DEFAULT '{}',
    difficulty TEXT NOT NULL,                     -- 'beginner', 'intermediate', 'advanced'
    estimated_minutes INTEGER DEFAULT 10,

    -- Template for generating practice
    template_data JSONB NOT NULL,                 -- varies by practice_type
    validation_spec JSONB NOT NULL,               -- how to validate student response

    -- Adaptive selection criteria
    min_competency_score INTEGER DEFAULT 0,
    max_competency_score INTEGER DEFAULT 100,
    prerequisite_concepts TEXT[] DEFAULT '{}',

    is_built_in BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_practice_templates_domain ON practice_templates(subject_domain);
CREATE INDEX idx_practice_templates_type ON practice_templates(practice_type);
CREATE INDEX idx_practice_templates_concepts ON practice_templates USING GIN(concepts);

-- Generated practice instances for students
CREATE TABLE practice_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    template_id UUID NOT NULL REFERENCES practice_templates(id),
    teaching_session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,

    -- Generated content
    prompt TEXT NOT NULL,
    starter_code TEXT,
    expected_solution TEXT,
    validation_config JSONB DEFAULT '{}',

    -- State
    status TEXT DEFAULT 'pending',                -- 'pending', 'in_progress', 'submitted', 'completed', 'abandoned'
    student_response TEXT,
    validation_result JSONB,
    score NUMERIC(5,2),
    feedback TEXT,

    -- Adaptive metadata
    difficulty_adjustment INTEGER DEFAULT 0,      -- -2 to +2
    adapted_for TEXT[],                           -- what was adapted: 'difficulty', 'hints', 'scaffolding'

    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_practice_instances_user ON practice_instances(user_id);
CREATE INDEX idx_practice_instances_session ON practice_instances(teaching_session_id);
CREATE INDEX idx_practice_instances_status ON practice_instances(status);

-- ============================================================================
-- TEACHING SESSION CONTINUITY (extended from Phase 12)
-- ============================================================================

-- Enhanced teaching sessions with continuity tracking
ALTER TABLE teaching_sessions ADD COLUMN IF NOT EXISTS teaching_mode TEXT DEFAULT 'teaching';  -- 'teaching', 'doubt', 'practice', 'review'
ALTER TABLE teaching_sessions ADD COLUMN IF NOT EXISTS active_doubt TEXT;
ALTER TABLE teaching_sessions ADD COLUMN IF NOT EXISTS doubt_context JSONB DEFAULT '{}';
ALTER TABLE teaching_sessions ADD COLUMN IF NOT EXISTS next_planned_activity JSONB;
ALTER TABLE teaching_sessions ADD COLUMN IF NOT EXISTS continuity_token TEXT; -- for session restoration

-- Session state snapshots for full restoration
CREATE TABLE teaching_session_snapshots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES teaching_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Full state snapshot
    session_state JSONB NOT NULL,                 -- complete teaching_sessions row
    activities_state JSONB NOT NULL,              -- all teaching_activities
    artifacts_state JSONB NOT NULL,               -- all visual_learning_artifacts
    practice_state JSONB NOT NULL,                -- all practice_instances
    adaptation_state JSONB NOT NULL,              -- teaching_adaptations for session concepts
    memory_state JSONB NOT NULL,                  -- relevant learner_memory

    snapshot_type TEXT DEFAULT 'auto',            -- 'auto', 'manual', 'pre_doubt', 'post_doubt'
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_session_snapshots_session ON teaching_session_snapshots(session_id);
CREATE INDEX idx_session_snapshots_user ON teaching_session_snapshots(user_id);

-- ============================================================================
-- DOUBT HANDLING
-- ============================================================================

CREATE TABLE teaching_doubts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    teaching_session_id UUID REFERENCES teaching_sessions(id) ON DELETE SET NULL,

    -- Doubt details
    doubt_text TEXT NOT NULL,
    doubt_type TEXT DEFAULT 'clarification',      -- 'clarification', 'confusion', 'error', 'curiosity', 'extension'
    context_concept TEXT,
    context_lesson_id UUID,
    context_exercise_id UUID,

    -- Resolution
    status TEXT DEFAULT 'open',                   -- 'open', 'in_progress', 'resolved', 'deferred', 'escalated'
    resolution_explanation TEXT,
    resolution_activities UUID[],                 -- teaching_activity IDs that resolved it
    resolution_artifacts UUID[],                  -- visual_learning_artifact IDs used
    student_satisfaction TEXT,                    -- 'satisfied', 'partial', 'unsatisfied'

    -- Timing
    raised_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    time_to_resolve INTERVAL,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_teaching_doubts_user ON teaching_doubts(user_id);
CREATE INDEX idx_teaching_doubts_session ON teaching_doubts(teaching_session_id);
CREATE INDEX idx_teaching_doubts_status ON teaching_doubts(status);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

-- teaching_strategies - public read
ALTER TABLE teaching_strategies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read teaching strategies" ON teaching_strategies FOR SELECT USING (true);

-- teaching_adaptations - user owns their adaptations
ALTER TABLE teaching_adaptations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User owns teaching adaptations" ON teaching_adaptations
    FOR ALL USING (auth.uid() = user_id);

-- visual_artifact_templates - public read
ALTER TABLE visual_artifact_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read visual templates" ON visual_artifact_templates FOR SELECT USING (true);

-- practice_templates - public read
ALTER TABLE practice_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read practice templates" ON practice_templates FOR SELECT USING (true);

-- practice_instances - user owns their instances
ALTER TABLE practice_instances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User owns practice instances" ON practice_instances
    FOR ALL USING (auth.uid() = user_id);

-- teaching_session_snapshots - user owns their snapshots
ALTER TABLE teaching_session_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User owns session snapshots" ON teaching_session_snapshots
    FOR ALL USING (auth.uid() = user_id);

-- teaching_doubts - user owns their doubts
ALTER TABLE teaching_doubts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User owns teaching doubts" ON teaching_doubts
    FOR ALL USING (auth.uid() = user_id);

-- ============================================================================
-- DEFAULT DATA
-- ============================================================================

-- Teaching strategies
INSERT INTO teaching_strategies (name, description, category, required_modalities, applicable_modes, default_parameters) VALUES
('introduce_concept', 'Introduce a new concept with motivation and overview', 'introduce', '{"text"}', '{"teaching", "review"}', '{"depth": "overview", "use_analogy": true}'),
('explain_fundamentals', 'Explain fundamental principles and theory', 'explain', '{"text"}', '{"teaching", "review"}', '{"depth": "balanced", "step_by_step": true}'),
('break_down_topic', 'Break complex topic into manageable parts', 'explain', '{"text", "diagram"}', '{"teaching"}', '{"granularity": "fine", "visual_aids": true}'),
('give_example', 'Provide concrete example or case study', 'demonstrate', '{"text", "code"}', '{"teaching", "practice"}', '{"example_type": "code", "interactive": false}'),
('use_analogy', 'Use analogy to explain abstract concept', 'explain', '{"text"}', '{"teaching", "doubt"}', '{"analogy_domain": "real_world"}'),
('demonstrate_code', 'Live code demonstration with explanation', 'demonstrate', '{"code", "text"}', '{"teaching", "practice"}', '{"language": "python", "step_by_step": true}'),
('ask_question', 'Ask checking question to assess understanding', 'question', '{"text"}', '{"teaching", "practice", "review"}', '{"question_type": "conceptual"}'),
('check_understanding', 'Explicitly verify student comprehension', 'question', '{"text"}', '{"teaching", "practice", "review"}', '{"method": "question"}'),
('give_hint', 'Provide progressive hint without giving answer', 'guide', '{"text"}', '{"practice", "doubt"}', '{"hint_level": 1, "max_hints": 3}'),
('explain_mistake', 'Explain why an answer/approach is incorrect', 'guide', '{"text", "code"}', '{"practice", "doubt"}', '{"normalize_mistake": true}'),
('guide_debugging', 'Guide student through debugging process', 'guide', '{"code", "text"}', '{"practice", "doubt"}', '{"method": "socratic"}'),
('provide_exercise', 'Give practice exercise with appropriate scaffolding', 'practice', '{"code", "text"}', '{"practice"}', '{"scaffolding": "medium"}'),
('guide_project', 'Guide student through project milestone', 'practice', '{"code", "text", "diagram"}', '{"practice", "project_guidance"}', '{"milestone_based": true}'),
('revisit_prerequisite', 'Review prerequisite concept that is blocking progress', 'review', '{"text", "diagram"}', '{"teaching", "doubt"}', '{"depth": "targeted"}'),
('summarize', 'Summarize key points covered', 'review', '{"text"}', '{"teaching", "review"}', '{"include_takeaways": true}'),
('transition', 'Transition to next concept or activity', 'review', '{"text"}', '{"teaching", "review"}', '{"preview_next": true}'),
('handle_doubt', 'Address student doubt with targeted explanation', 'guide', '{"text", "diagram", "code"}', '{"doubt"}', '{"mode": "doubt"}'),
('adapt_approach', 'Adapt teaching approach based on student signals', 'guide', '{"text"}', '{"teaching", "doubt", "practice"}', '{"trigger": "feedback"}')
ON CONFLICT (name) DO NOTHING;

-- Visual artifact templates
INSERT INTO visual_artifact_templates (name, artifact_type, render_format, subject_domains, concepts, source_template, default_config, validation_rules, is_built_in) VALUES
('control_flow_mermaid', 'flowchart', 'mermaid', '{"backend", "frontend", "fullstack"}', '{"control_flow", "conditionals", "loops"}',
'flowchart TD
    A[{{start}}] --> B{{{condition}}}
    B -- True --> C[{{true_branch}}]
    B -- False --> D[{{false_branch}}]
    C --> E[{{end}}]
    D --> E',
'{"theme": "default", "direction": "TD"}', '{"required_variables": ["start", "condition", "true_branch", "false_branch", "end"]}', TRUE),

('function_call_stack', 'execution_flow', 'mermaid', '{"backend", "frontend", "fullstack"}', '{"functions", "recursion", "call_stack"}',
'sequenceDiagram
    participant Main
    {{#each functions}}
    participant {{name}}
    {{/each}}
    Main->>{{first_function}}: {{call}}
    {{#each calls}}
    {{from}}->>{{to}}: {{action}}
    {{/each}}
    {{last_function}}-->>Main: {{return}}',
'{"theme": "default"}', '{"required_variables": ["functions", "calls", "first_function", "last_function", "call", "return"]}', TRUE),

('data_structure_visualization', 'data_structure', 'react_flow', '{"backend", "data", "ai-ml"}', '{"arrays", "linked_lists", "trees", "graphs", "hash_maps"}',
'{"nodes": {{nodes}}, "edges": {{edges}}}',
'{"nodeTypes": {"array": "arrayNode", "linkedList": "linkedListNode", "tree": "treeNode"}, "layout": "hierarchical"}', '{"required_fields": ["nodes", "edges"]}', TRUE),

('architecture_diagram', 'architecture_diagram', 'mermaid', '{"backend", "devops", "fullstack", "database"}', '{"microservices", "api_gateway", "database", "cache", "message_queue"}',
'graph TB
    subgraph Client
        UI[{{client}}]
    end
    subgraph Gateway
        GW[API Gateway]
    end
    {{#each services}}
    subgraph {{name}}
        {{id}}[{{description}}]
    end
    {{/each}}
    UI --> GW
    GW --> {{#each services}}{{id}}{{/each}}',
'{"theme": "default", "direction": "TB"}', '{"required_variables": ["client", "services"]}', TRUE),

('algorithm_steps', 'algorithm_visualization', 'mermaid', '{"backend", "data", "ai-ml"}', '{"sorting", "searching", "graph_algorithms", "dynamic_programming"}',
'flowchart TD
    {{#each steps}}
    S{{@index}}[{{description}}]
    {{/each}}
    {{#each connections}}
    S{{from}} --> S{{to}}
    {{/each}}',
'{"theme": "default", "direction": "TD"}', '{"required_variables": ["steps", "connections"]}', TRUE),

('math_formula_katex', 'process_diagram', 'katex', '{"data", "ai-ml", "testing"}', '{"probability", "statistics", "linear_algebra", "calculus"}',
'{{formula}}',
'{"displayMode": true, "throwOnError": false}', '{"required_variables": ["formula"]}', TRUE),

('interactive_sorting', 'interactive_simulation', 'pyodide', '{"backend", "data", "ai-ml"}', '{"sorting", "algorithms"}',
'# Interactive Sorting Visualization
import asyncio

async def visualize_sort(arr, algorithm="bubble"):
    steps = []
    # {{algorithm_implementation}}
    return steps

# Run visualization
arr = {{initial_array}}
steps = await visualize_sort(arr, "{{algorithm}}")
steps',
'{"show_code": true, "animation_speed": 500}', '{"required_variables": ["algorithm", "initial_array", "algorithm_implementation"]}', TRUE),

('sql_query_plan', 'database_relationship', 'pglite', '{"database", "backend", "fullstack"}', '{"sql", "query_optimization", "joins", "indexes"}',
'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
{{query}};',
'{"show_costs": true, "show_buffers": true}', '{"required_variables": ["query"]}', TRUE)
ON CONFLICT (name) DO NOTHING;

-- Practice templates
INSERT INTO practice_templates (name, practice_type, subject_domain, concepts, difficulty, estimated_minutes, template_data, validation_spec, min_competency_score, max_competency_score, is_built_in) VALUES
('guided_variable_assignment', 'guided_exercise', 'frontend', '{"variables", "assignment"}', 'beginner', 5,
'{"prompt": "Create a variable `name` and assign it your name as a string.", "starter_code": "// TODO: Create variable\n", "hints": ["Use `const` or `let`", "Strings go in quotes"], "solution": "const name = \"Your Name\";"}',
'{"type": "code_execution", "language": "javascript", "test_cases": [{"input": "", "expected_output": "", "check": "variable_exists:name"}]}', 0, 30, TRUE),

('debugging_off_by_one', 'debugging', 'backend', '{"loops", "arrays", "indexing"}', 'intermediate', 10,
'{"prompt": "This loop has an off-by-one error. Fix it.", "starter_code": "for (let i = 0; i <= arr.length; i++) {\n  console.log(arr[i]);\n}", "bug_type": "off_by_one", "hints": ["Check the loop condition", "Array indices go from 0 to length-1"], "solution": "for (let i = 0; i < arr.length; i++) {\n  console.log(arr[i]);\n}"}',
'{"type": "code_execution", "language": "javascript", "test_cases": [{"input": "[1,2,3]", "expected_output": "1\\n2\\n3", "check": "exact_output"}]}', 40, 70, TRUE),

('sql_select_basic', 'sql_query', 'database', '{"sql", "select", "where"}', 'beginner', 8,
'{"prompt": "Write a query to select all users older than 25.", "schema": "CREATE TABLE users (id INT, name TEXT, age INT);", "starter_code": "SELECT * FROM users WHERE ", "hints": ["Use WHERE clause", "Compare age column"], "solution": "SELECT * FROM users WHERE age > 25;"}',
'{"type": "sql_execution", "database": "pglite", "test_cases": [{"setup": "INSERT INTO users VALUES (1, \"Alice\", 30), (2, \"Bob\", 20);", "expected_rows": 1, "check": "row_count"}]}', 0, 40, TRUE),

('concept_check_recursion', 'concept_check', 'backend', '{"recursion", "base_case", "recursive_case"}', 'intermediate', 5,
'{"prompt": "What is the base case in this recursive function?", "question": "function factorial(n) {\n  if (n <= 1) return 1;\n  return n * factorial(n - 1);\n}", "options": ["n <= 1", "n * factorial(n - 1)", "return 1", "factorial(n - 1)"], "correct": 0, "explanation": "The base case stops the recursion. Here, when n <= 1, we return 1 without calling factorial again."}',
'{"type": "multiple_choice", "check": "option_index"}', 30, 80, TRUE),

('code_completion_loop', 'code_completion', 'frontend', '{"loops", "iteration"}', 'beginner', 5,
'{"prompt": "Complete the loop to print numbers 1 to 5.", "starter_code": "for (let i = 1; i <= 5; i++) {\n  // TODO: print i\n}", "completion_point": "// TODO: print i", "solution": "console.log(i);", "hints": ["Use console.log()"]}',
'{"type": "code_completion", "language": "javascript", "check": "exact_match"}', 0, 35, TRUE),

('mini_project_todo_api', 'mini_project', 'fullstack', '{"api", "rest", "crud", "express"}', 'advanced', 30,
'{"prompt": "Build a simple TODO REST API with Express", "requirements": ["GET /todos - list all", "POST /todos - create", "PUT /todos/:id - update", "DELETE /todos/:id - delete"], "starter_files": {"server.js": "const express = require(\"express\");\nconst app = express();\napp.use(express.json());\n// TODO: implement routes\napp.listen(3000);"}, "hints": ["Use an array for storage", "Each todo needs id, title, completed"], "solution": "full_implementation"}',
'{"type": "project_validation", "checks": ["server_starts", "get_works", "post_works", "put_works", "delete_works"]}', 70, 100, TRUE)
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to get next teaching activity based on adaptive parameters
CREATE OR REPLACE FUNCTION get_next_teaching_activity(
    p_user_id UUID,
    p_session_id UUID,
    p_current_concept TEXT
) RETURNS JSONB AS $$
DECLARE
    v_adaptation RECORD;
    v_strategy RECORD;
    v_result JSONB;
BEGIN
    -- Get adaptation for this concept
    SELECT * INTO v_adaptation
    FROM teaching_adaptations
    WHERE user_id = p_user_id AND concept_key = p_current_concept;

    -- Default strategy selection logic based on session state
    -- This is a simplified version; real implementation would be in application layer
    v_result := jsonb_build_object(
        'suggested_strategy', 'explain_fundamentals',
        'adaptation', COALESCE(jsonb_build_object(
            'depth', v_adaptation.explanation_depth,
            'pace', v_adaptation.preferred_pace,
            'example_type', v_adaptation.example_type_preference,
            'visual_enabled', v_adaptation.visual_preference = 'enabled',
            'guidance_style', v_adaptation.guidance_style
        ), '{}')
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to create session snapshot
CREATE OR REPLACE FUNCTION create_teaching_session_snapshot(
    p_session_id UUID,
    p_user_id UUID,
    p_snapshot_type TEXT DEFAULT 'auto'
) RETURNS UUID AS $$
DECLARE
    v_snapshot_id UUID;
    v_session_state JSONB;
    v_activities_state JSONB;
    v_artifacts_state JSONB;
    v_practice_state JSONB;
    v_adaptation_state JSONB;
    v_memory_state JSONB;
BEGIN
    -- Get session state
    SELECT to_jsonb(t) INTO v_session_state FROM teaching_sessions t WHERE t.id = p_session_id;

    -- Get activities
    SELECT jsonb_agg(to_jsonb(a)) INTO v_activities_state
    FROM teaching_activities a WHERE a.session_id = p_session_id;

    -- Get artifacts
    SELECT jsonb_agg(to_jsonb(v)) INTO v_artifacts_state
    FROM visual_learning_artifacts v WHERE v.session_id = p_session_id;

    -- Get practice instances
    SELECT jsonb_agg(to_jsonb(p)) INTO v_practice_state
    FROM practice_instances p WHERE p.teaching_session_id = p_session_id;

    -- Get adaptations for session concepts
    SELECT jsonb_agg(to_jsonb(ta)) INTO v_adaptation_state
    FROM teaching_adaptations ta
    WHERE ta.user_id = p_user_id
    AND ta.concept_key IN (
        SELECT DISTINCT concept FROM teaching_activities
        WHERE session_id = p_session_id AND concept IS NOT NULL
    );

    -- Get relevant memory
    SELECT jsonb_agg(to_jsonb(lm)) INTO v_memory_state
    FROM learner_memory lm
    WHERE lm.user_id = p_user_id
    AND lm.memory_type IN ('observed_fact', 'inferred_pattern', 'assessment_evidence')
    AND (lm.expires_at IS NULL OR lm.expires_at > NOW());

    INSERT INTO teaching_session_snapshots (
        session_id, user_id, session_state, activities_state,
        artifacts_state, practice_state, adaptation_state, memory_state, snapshot_type
    ) VALUES (
        p_session_id, p_user_id, v_session_state, v_activities_state,
        v_artifacts_state, v_practice_state, v_adaptation_state, v_memory_state, p_snapshot_type
    ) RETURNING id INTO v_snapshot_id;

    RETURN v_snapshot_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to restore session from snapshot
CREATE OR REPLACE FUNCTION restore_teaching_session_from_snapshot(
    p_snapshot_id UUID,
    p_user_id UUID
) RETURNS JSONB AS $$
DECLARE
    v_snapshot RECORD;
    v_new_session_id UUID;
BEGIN
    SELECT * INTO v_snapshot FROM teaching_session_snapshots WHERE id = p_snapshot_id AND user_id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Snapshot not found or access denied';
    END IF;

    -- Create new session from snapshot
    INSERT INTO teaching_sessions (user_id, conversation_id, session_type, status, lesson_id, exercise_id, project_id, learning_objective, current_concept, concepts_covered, difficulty_adjustment, pace_adjustment, metadata, teaching_mode, active_doubt, doubt_context, next_planned_activity, continuity_token)
    SELECT
        p_user_id,
        (v_snapshot.session_state->>'conversation_id')::UUID,
        v_snapshot.session_state->>'session_type',
        'active',
        (v_snapshot.session_state->>'lesson_id')::UUID,
        (v_snapshot.session_state->>'exercise_id')::UUID,
        (v_snapshot.session_state->>'project_id')::UUID,
        v_snapshot.session_state->>'learning_objective',
        v_snapshot.session_state->>'current_concept',
        COALESCE((v_snapshot.session_state->>'concepts_covered')::TEXT[], '{}'),
        COALESCE((v_snapshot.session_state->>'difficulty_adjustment')::INTEGER, 0),
        v_snapshot.session_state->>'pace_adjustment',
        v_snapshot.session_state->>'metadata',
        v_snapshot.session_state->>'teaching_mode',
        v_snapshot.session_state->>'active_doubt',
        v_snapshot.session_state->>'doubt_context',
        v_snapshot.session_state->>'next_planned_activity',
        gen_random_uuid()::TEXT
    RETURNING id INTO v_new_session_id;

    -- Restore activities
    INSERT INTO teaching_activities (session_id, user_id, activity_type, concept, explanation, visual_artifact_id, exercise_id, code_demonstrated, question_asked, student_response, understood, student_feedback, adaptation_triggered, adaptation_type, metadata)
    SELECT
        v_new_session_id,
        p_user_id,
        a->>'activity_type',
        a->>'concept',
        a->>'explanation',
        (a->>'visual_artifact_id')::UUID,
        (a->>'exercise_id')::UUID,
        a->>'code_demonstrated',
        a->>'question_asked',
        a->>'student_response',
        (a->>'understood')::BOOLEAN,
        a->>'student_feedback',
        (a->>'adaptation_triggered')::BOOLEAN,
        a->>'adaptation_type',
        a->>'metadata'
    FROM jsonb_array_elements(v_snapshot.activities_state) a;

    -- Restore artifacts
    INSERT INTO visual_learning_artifacts (user_id, session_id, activity_id, artifact_type, render_format, title, description, source_code, config, validated, validation_errors)
    SELECT
        p_user_id,
        v_new_session_id,
        (art->>'activity_id')::UUID,
        art->>'artifact_type',
        art->>'render_format',
        art->>'title',
        art->>'description',
        art->>'source_code',
        art->>'config',
        (art->>'validated')::BOOLEAN,
        art->>'validation_errors'
    FROM jsonb_array_elements(v_snapshot.artifacts_state) art;

    RETURN jsonb_build_object('session_id', v_new_session_id, 'restored', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update updated_at
CREATE TRIGGER update_teaching_strategies_updated_at BEFORE UPDATE ON teaching_strategies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_teaching_adaptations_updated_at BEFORE UPDATE ON teaching_adaptations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_visual_artifact_templates_updated_at BEFORE UPDATE ON visual_artifact_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_practice_templates_updated_at BEFORE UPDATE ON practice_templates FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_practice_instances_updated_at BEFORE UPDATE ON practice_instances FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_teaching_doubts_updated_at BEFORE UPDATE ON teaching_doubts FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();