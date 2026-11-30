-- Pilot Analytics & Feedback Schema
-- Additive migration only - no existing table modifications
-- Part of Atlas Phase 11: Learner Pilot & Product Validation

-- Pilot cohorts
CREATE TABLE pilot_cohorts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  description TEXT,
  start_date DATE,
  end_date DATE,
  status TEXT CHECK (status IN ('draft', 'active', 'completed', 'archived')) DEFAULT 'draft',
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Participant enrollment
CREATE TABLE pilot_participants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ DEFAULT NOW(),
  baseline_completed BOOLEAN DEFAULT FALSE,
  final_completed BOOLEAN DEFAULT FALSE,
  consent_given BOOLEAN DEFAULT FALSE,
  UNIQUE(cohort_id, user_id)
);

-- Analytics events (immutable append-only)
CREATE TABLE analytics_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE SET NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  session_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB DEFAULT '{}',
  page_url TEXT,
  page_path TEXT,
  client_info JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_analytics_cohort_created ON analytics_events(cohort_id, created_at);
CREATE INDEX idx_analytics_user_created ON analytics_events(user_id, created_at);
CREATE INDEX idx_analytics_type_created ON analytics_events(event_type, created_at);
CREATE INDEX idx_analytics_session ON analytics_events(session_id);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type);

-- Learner feedback
CREATE TABLE learner_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id UUID REFERENCES pilot_cohorts(id) ON DELETE SET NULL,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  context_type TEXT CHECK (context_type IN ('lesson', 'exercise', 'general', 'onboarding', 'week1', 'final')),
  context_id UUID,
  rating INTEGER CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT,
  category TEXT CHECK (category IN ('confusing', 'broken', 'missing', 'suggestion', 'praise', 'other')),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_feedback_cohort ON learner_feedback(cohort_id);
CREATE INDEX idx_feedback_user ON learner_feedback(user_id);
CREATE INDEX idx_feedback_context ON learner_feedback(context_type, context_id);
CREATE INDEX idx_feedback_created ON learner_feedback(created_at);

-- Updated_at trigger for pilot_cohorts
CREATE TRIGGER update_pilot_cohorts_updated_at
  BEFORE UPDATE ON pilot_cohorts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies
ALTER TABLE pilot_cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE learner_feedback ENABLE ROW LEVEL SECURITY;

-- Pilot cohorts: admins manage; participants read own cohort
CREATE POLICY "pilot_cohorts_admin_all" ON pilot_cohorts FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "pilot_cohorts_participant_read" ON pilot_cohorts FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE pilot_participants.cohort_id = pilot_cohorts.id
    AND pilot_participants.user_id = auth.uid()
  )
);

-- Participants: users see own; admins see all
CREATE POLICY "pilot_participants_own_select" ON pilot_participants FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "pilot_participants_admin_all" ON pilot_participants FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "pilot_participants_self_enroll" ON pilot_participants FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (SELECT 1 FROM pilot_cohorts WHERE id = cohort_id AND status = 'active')
);

-- Analytics events: users insert own; users read own; admins read all; instructors read cohort
CREATE POLICY "analytics_events_insert_own" ON analytics_events FOR INSERT WITH CHECK (
  auth.uid() = user_id
  AND (cohort_id IS NULL OR EXISTS (
    SELECT 1 FROM pilot_participants
    WHERE cohort_id = analytics_events.cohort_id
    AND user_id = auth.uid()
  ))
);
CREATE POLICY "analytics_events_select_own" ON analytics_events FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "analytics_events_admin_all" ON analytics_events FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "analytics_events_instructor_cohort" ON analytics_events FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.cohort_id = analytics_events.cohort_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);

-- Feedback: users manage own; admins read all; instructors read cohort
CREATE POLICY "learner_feedback_own_all" ON learner_feedback FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "learner_feedback_admin_select" ON learner_feedback FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role = 'admin')
);
CREATE POLICY "learner_feedback_instructor_cohort" ON learner_feedback FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM pilot_participants pp
    JOIN profiles p ON p.id = pp.user_id
    WHERE pp.cohort_id = learner_feedback.cohort_id
    AND p.id = auth.uid()
    AND p.role IN ('admin', 'instructor')
  )
);