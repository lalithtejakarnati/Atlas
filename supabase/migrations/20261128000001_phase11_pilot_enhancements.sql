-- Phase 11: Learner Pilot Enhancements
-- Additive migration for pilot cohort management, learner experience, and outcome measurement

-- 1. Add capacity and more fields to pilot_cohorts
ALTER TABLE pilot_cohorts
  ADD COLUMN IF NOT EXISTS capacity INTEGER DEFAULT 30,
  ADD COLUMN IF NOT EXISTS objectives TEXT[],
  ADD COLUMN IF NOT EXISTS onboarding_steps JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;

-- 2. Pilot invitations
CREATE TABLE IF NOT EXISTS pilot_invitations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  invited_by UUID REFERENCES profiles(id),
  token TEXT UNIQUE NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  status TEXT CHECK (status IN ('pending', 'accepted', 'declined', 'expired')) DEFAULT 'pending',
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pilot_invitations_cohort ON pilot_invitations(cohort_id);
CREATE INDEX IF NOT EXISTS idx_pilot_invitations_token ON pilot_invitations(token);
CREATE INDEX IF NOT EXISTS idx_pilot_invitations_email ON pilot_invitations(email);

-- 3. Cohort assignments (learning paths, projects, assessments)
CREATE TABLE IF NOT EXISTS cohort_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  assignment_type TEXT CHECK (assignment_type IN ('learning_path', 'course', 'module', 'lesson', 'project', 'assessment', 'challenge')) NOT NULL,
  assignment_id UUID NOT NULL, -- References the respective table
  title TEXT NOT NULL,
  description TEXT,
  order_index INTEGER DEFAULT 0,
  required BOOLEAN DEFAULT TRUE,
  due_date TIMESTAMPTZ,
  unlock_at TIMESTAMPTZ,
  prerequisites UUID[], -- Array of cohort_assignment ids
  settings JSONB DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cohort_assignments_cohort ON cohort_assignments(cohort_id);
CREATE INDEX IF NOT EXISTS idx_cohort_assignments_type ON cohort_assignments(assignment_type);

-- 4. Participant assignment progress
CREATE TABLE IF NOT EXISTS participant_assignment_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES pilot_participants(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES cohort_assignments(id) ON DELETE CASCADE,
  status TEXT CHECK (status IN ('not_started', 'in_progress', 'completed', 'submitted', 'evaluated')) DEFAULT 'not_started',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  score NUMERIC(5,2), -- Percentage score if applicable
  max_score NUMERIC(5,2),
  attempts INTEGER DEFAULT 0,
  time_spent_seconds INTEGER DEFAULT 0,
  hints_used INTEGER DEFAULT 0,
  solutions_viewed INTEGER DEFAULT 0,
  assistance_events JSONB DEFAULT '[]'::jsonb, -- Detailed tracking of assistance
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(participant_id, assignment_id)
);

CREATE INDEX IF NOT EXISTS idx_participant_progress_participant ON participant_assignment_progress(participant_id);
CREATE INDEX IF NOT EXISTS idx_participant_progress_assignment ON participant_assignment_progress(assignment_id);
CREATE INDEX IF NOT EXISTS idx_participant_progress_status ON participant_assignment_progress(status);

-- 5. Learning outcome measurements (baseline, final, and periodic)
CREATE TABLE IF NOT EXISTS learning_outcome_measurements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES pilot_participants(id) ON DELETE CASCADE,
  measurement_type TEXT CHECK (measurement_type IN ('baseline', 'formative', 'summative', 'final', 'transfer')) NOT NULL,
  assessment_id UUID, -- References assessments table
  competency_id UUID, -- References competencies table
  dimension TEXT CHECK (dimension IN (
    'conceptual_understanding',
    'practical_coding',
    'problem_decomposition',
    'debugging_diagnosis',
    'learning_agility',
    'knowledge_transfer',
    'code_quality',
    'technical_communication',
    'independent_problem_solving',
    'skill_transfer'
  )),
  score NUMERIC(5,2) NOT NULL, -- 0-100 scale
  max_score NUMERIC(5,2) DEFAULT 100,
  percentile_rank NUMERIC(5,2), -- Within cohort
  z_score NUMERIC(5,2), -- Standardized
  confidence_level NUMERIC(3,2), -- 0-1 reliability of measurement
  raw_responses JSONB, -- For detailed analysis
  rubric_scores JSONB, -- Per-criterion scores if rubric used
  metadata JSONB DEFAULT '{}'::jsonb,
  measured_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_outcomes_participant ON learning_outcome_measurements(participant_id);
CREATE INDEX IF NOT EXISTS idx_learning_outcomes_cohort ON learning_outcome_measurements(cohort_id);
CREATE INDEX IF NOT EXISTS idx_learning_outcomes_type ON learning_outcome_measurements(measurement_type);
CREATE INDEX IF NOT EXISTS idx_learning_outcomes_dimension ON learning_outcome_measurements(dimension);
CREATE INDEX IF NOT EXISTS idx_learning_outcomes_assessment ON learning_outcome_measurements(assessment_id);

-- 6. Independent problem-solving indicators
CREATE TABLE IF NOT EXISTS problem_solving_indicators (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES pilot_participants(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES cohort_assignments(id) ON DELETE CASCADE,
  indicator_type TEXT CHECK (indicator_type IN (
    'hint_requested',
    'repeated_attempt',
    'solution_exposure',
    'debugging_assistance',
    'independent_completion',
    'follow_up_performance',
    'time_to_first_hint',
    'hints_per_problem',
    'attempts_before_success',
    'solution_viewed_before_attempt'
  )) NOT NULL,
  value NUMERIC NOT NULL,
  context JSONB DEFAULT '{}'::jsonb, -- Problem context, difficulty, etc.
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_problem_solving_participant ON problem_solving_indicators(participant_id);
CREATE INDEX IF NOT EXISTS idx_problem_solving_assignment ON problem_solving_indicators(assignment_id);
CREATE INDEX IF NOT EXISTS idx_problem_solving_type ON problem_solving_indicators(indicator_type);

-- 7. Pilot feedback (extend existing with pilot-specific fields)
ALTER TABLE learner_feedback
  ADD COLUMN IF NOT EXISTS is_pilot_feedback BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS cohort_phase TEXT CHECK (cohort_phase IN ('onboarding', 'week1', 'midpoint', 'final', 'post_pilot')),
  ADD COLUMN IF NOT EXISTS would_recommend BOOLEAN;

-- 8. Cohort announcements
CREATE TABLE IF NOT EXISTS cohort_announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  type TEXT CHECK (type IN ('info', 'warning', 'milestone', 'deadline', 'general')) DEFAULT 'general',
  published_by UUID REFERENCES profiles(id),
  published_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cohort_announcements_cohort ON cohort_announcements(cohort_id);

-- 9. Participant announcements read tracking
CREATE TABLE IF NOT EXISTS participant_announcement_reads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  announcement_id UUID REFERENCES cohort_announcements(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES pilot_participants(id) ON DELETE CASCADE,
  read_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(announcement_id, participant_id)
);

-- 10. Update triggers
CREATE TRIGGER update_pilot_invitations_updated_at
  BEFORE UPDATE ON pilot_invitations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cohort_assignments_updated_at
  BEFORE UPDATE ON cohort_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_participant_assignment_progress_updated_at
  BEFORE UPDATE ON participant_assignment_progress
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cohort_announcements_updated_at
  BEFORE UPDATE ON cohort_announcements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 11. RLS Policies

-- Pilot invitations
ALTER TABLE pilot_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pilot_invitations_admin_all" ON pilot_invitations FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "pilot_invitations_participant_select" ON pilot_invitations FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.cohort_id = pilot_invitations.cohort_id
    AND pilot_participants.user_id = auth.uid()
  )
);
CREATE POLICY "pilot_invitations_public_accept" ON pilot_invitations FOR SELECT USING (
  token IS NOT NULL AND status = 'pending' AND expires_at > NOW()
);
CREATE POLICY "pilot_invitations_accept_update" ON pilot_invitations FOR UPDATE USING (
  token IS NOT NULL AND status = 'pending' AND expires_at > NOW()
) WITH CHECK (
  token IS NOT NULL AND status IN ('accepted', 'declined')
);

-- Cohort assignments
ALTER TABLE cohort_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cohort_assignments_admin_all" ON cohort_assignments FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "cohort_assignments_participant_select" ON cohort_assignments FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.cohort_id = cohort_assignments.cohort_id
    AND pilot_participants.user_id = auth.uid()
  )
);

-- Participant assignment progress
ALTER TABLE participant_assignment_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "participant_progress_own_all" ON participant_assignment_progress FOR ALL USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.id = participant_assignment_progress.participant_id
    AND pilot_participants.user_id = auth.uid()
  )
);
CREATE POLICY "participant_progress_admin_all" ON participant_assignment_progress FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "participant_progress_instructor_cohort" ON participant_assignment_progress FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.id = participant_assignment_progress.participant_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);

-- Learning outcome measurements
ALTER TABLE learning_outcome_measurements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "learning_outcomes_admin_all" ON learning_outcome_measurements FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "learning_outcomes_participant_own" ON learning_outcome_measurements FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.id = learning_outcome_measurements.participant_id
    AND pilot_participants.user_id = auth.uid()
  )
);
CREATE POLICY "learning_outcomes_instructor_cohort" ON learning_outcome_measurements FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.id = learning_outcome_measurements.participant_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);

-- Problem solving indicators
ALTER TABLE problem_solving_indicators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "problem_solving_admin_all" ON problem_solving_indicators FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "problem_solving_participant_own" ON problem_solving_indicators FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.id = problem_solving_indicators.participant_id
    AND pilot_participants.user_id = auth.uid()
  )
);
CREATE POLICY "problem_solving_instructor_cohort" ON problem_solving_indicators FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.id = problem_solving_indicators.participant_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);

-- Cohort announcements
ALTER TABLE cohort_announcements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "cohort_announcements_admin_all" ON cohort_announcements FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "cohort_announcements_participant_select" ON cohort_announcements FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.cohort_id = cohort_announcements.cohort_id
    AND pilot_participants.user_id = auth.uid()
  )
);

-- Participant announcement reads
ALTER TABLE participant_announcement_reads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "announcement_reads_own_all" ON participant_announcement_reads FOR ALL USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.id = participant_announcement_reads.participant_id
    AND pilot_participants.user_id = auth.uid()
  )
);
CREATE POLICY "announcement_reads_admin_all" ON participant_announcement_reads FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);

-- 12. Helper functions

-- Function to accept invitation and enroll participant
CREATE OR REPLACE FUNCTION accept_pilot_invitation(p_token TEXT, p_user_id UUID)
RETURNS TABLE(success BOOLEAN, message TEXT, participant_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_invitation RECORD;
  v_participant RECORD;
BEGIN
  -- Find and validate invitation
  SELECT * INTO v_invitation
  FROM pilot_invitations
  WHERE token = p_token
    AND status = 'pending'
    AND expires_at > NOW()
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT FALSE, 'Invalid or expired invitation', NULL::UUID;
    RETURN;
  END IF;

  -- Check if user already enrolled
  SELECT * INTO v_participant
  FROM pilot_participants
  WHERE cohort_id = v_invitation.cohort_id
    AND user_id = p_user_id;

  IF FOUND THEN
    -- Update invitation status
    UPDATE pilot_invitations
    SET status = 'accepted', accepted_at = NOW()
    WHERE id = v_invitation.id;

    RETURN QUERY SELECT TRUE, 'Already enrolled in this cohort', v_participant.id;
    RETURN;
  END IF;

  -- Check cohort capacity
  IF EXISTS (
    SELECT 1 FROM pilot_cohorts pc
    JOIN (
      SELECT COUNT(*) as cnt FROM pilot_participants WHERE cohort_id = pc.id
    ) p ON TRUE
    WHERE pc.id = v_invitation.cohort_id
    AND pc.capacity IS NOT NULL
    AND p.cnt >= pc.capacity
  ) THEN
    RETURN QUERY SELECT FALSE, 'Cohort is at capacity', NULL::UUID;
    RETURN;
  END IF;

  -- Enroll participant
  INSERT INTO pilot_participants (cohort_id, user_id, consent_given)
  VALUES (v_invitation.cohort_id, p_user_id, FALSE)
  RETURNING id INTO v_participant;

  -- Update invitation
  UPDATE pilot_invitations
  SET status = 'accepted', accepted_at = NOW()
  WHERE id = v_invitation.id;

  RETURN QUERY SELECT TRUE, 'Successfully enrolled in pilot cohort', v_participant.id;
END;
$$;

-- Function to record problem-solving indicator
CREATE OR REPLACE FUNCTION record_problem_solving_indicator(
  p_cohort_id UUID,
  p_participant_id UUID,
  p_assignment_id UUID,
  p_indicator_type TEXT,
  p_value NUMERIC,
  p_context JSONB DEFAULT '{}'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO problem_solving_indicators (
    cohort_id, participant_id, assignment_id, indicator_type, value, context
  ) VALUES (
    p_cohort_id, p_participant_id, p_assignment_id, p_indicator_type, p_value, p_context
  );
END;
$$;

-- Function to calculate cohort learning outcome summary
CREATE OR REPLACE FUNCTION get_cohort_learning_outcomes(p_cohort_id UUID)
RETURNS TABLE(
  dimension TEXT,
  measurement_type TEXT,
  participant_count INTEGER,
  avg_score NUMERIC,
  avg_percentile NUMERIC,
  improvement NUMERIC,
  independent_solving_rate NUMERIC
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH baseline_scores AS (
    SELECT participant_id, dimension, AVG(score) as avg_score
    FROM learning_outcome_measurements
    WHERE cohort_id = p_cohort_id
      AND measurement_type = 'baseline'
    GROUP BY participant_id, dimension
  ),
  final_scores AS (
    SELECT participant_id, dimension, AVG(score) as avg_score
    FROM learning_outcome_measurements
    WHERE cohort_id = p_cohort_id
      AND measurement_type = 'final'
    GROUP BY participant_id, dimension
  ),
  independent_solving AS (
    SELECT
      participant_id,
      COUNT(*) FILTER (WHERE indicator_type = 'independent_completion' AND value > 0) as independent_count,
      COUNT(*) FILTER (WHERE indicator_type IN ('independent_completion', 'hint_requested', 'solution_exposure')) as total_problems
    FROM problem_solving_indicators
    WHERE cohort_id = p_cohort_id
    GROUP BY participant_id
  )
  SELECT
    lom.dimension,
    lom.measurement_type,
    COUNT(DISTINCT lom.participant_id) as participant_count,
    ROUND(AVG(lom.score)::numeric, 2) as avg_score,
    ROUND(AVG(lom.percentile_rank)::numeric, 2) as avg_percentile,
    CASE
      WHEN lom.measurement_type = 'final' AND b.avg_score > 0
      THEN ROUND(AVG(lom.score - b.avg_score)::numeric, 2)
      ELSE NULL
    END as improvement,
    CASE
      WHEN i.total_problems > 0
      THEN ROUND(AVG(i.independent_count::numeric / i.total_problems * 100)::numeric, 2)
      ELSE NULL
    END as independent_solving_rate
  FROM learning_outcome_measurements lom
  LEFT JOIN baseline_scores b ON b.participant_id = lom.participant_id AND b.dimension = lom.dimension
  LEFT JOIN independent_solving i ON i.participant_id = lom.participant_id
  WHERE lom.cohort_id = p_cohort_id
    AND lom.measurement_type IN ('baseline', 'final')
  GROUP BY lom.dimension, lom.measurement_type, b.avg_score;
END;
$$;

GRANT EXECUTE ON FUNCTION accept_pilot_invitation TO authenticated;
GRANT EXECUTE ON FUNCTION record_problem_solving_indicator TO authenticated;
GRANT EXECUTE ON FUNCTION get_cohort_learning_outcomes TO authenticated;