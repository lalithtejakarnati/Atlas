-- Phase 8: Project Competency Integration
-- Created: 2026-11-24
-- Adds auto-competency evidence creation on project completion/approval

-- ============================================
-- 1. FUNCTION TO CALCULATE PROJECT COMPETENCY SCORE
-- ============================================

create or replace function calculate_user_project_competency_score(
  p_user_id uuid,
  p_competency_id uuid,
  p_project_id uuid
) returns numeric language plpgsql as $$
declare
  v_total_weight numeric := 0;
  v_weighted_score numeric := 0;
  v_evidence_count integer := 0;
  v_last_assessed timestamp with time zone;
  v_mapping record;
  v_submission record;
  v_rubric_evaluation record;
begin
  -- Get all competency evidence mappings for this competency and project
  for v_mapping in (
    select ce.*
    from competency_evidence ce
    where ce.competency_id = p_competency_id
      and ce.project_id = p_project_id
  ) loop
    -- Get the user's best approved/completed submission for this project
    select into v_submission
      ps.id, ps.score, ps.rubric_scores, ps.submitted_at
    from project_submissions ps
    join learner_projects lp on lp.id = ps.learner_project_id
    where ps.project_id = p_project_id
      and lp.user_id = p_user_id
      and ps.status in ('approved', 'completed')
    order by ps.submitted_at desc
    limit 1;

    if v_submission is not null then
      -- Calculate score based on submission
      -- If rubric evaluation exists, use that; otherwise use submission score
      select into v_rubric_evaluation
        re.total_score, re.max_possible_score, re.percentage
      from rubric_evaluations re
      where re.submission_id = v_submission.id
      order by re.created_at desc
      limit 1;

      if v_rubric_evaluation is not null and v_rubric_evaluation.max_possible_score > 0 then
        v_weighted_score := v_weighted_score + v_rubric_evaluation.percentage * v_mapping.weight;
      elsif v_submission.score is not null then
        v_weighted_score := v_weighted_score + v_submission.score * v_mapping.weight;
      end if;

      v_total_weight := v_total_weight + v_mapping.weight;

      -- Check if threshold met
      if (v_rubric_evaluation is not null and v_rubric_evaluation.percentage >= v_mapping.min_score_threshold)
         or (v_rubric_evaluation is null and v_submission.score is not null and v_submission.score >= v_mapping.min_score_threshold) then
        v_evidence_count := v_evidence_count + 1;

        -- Track latest assessment time
        if v_submission.submitted_at > coalesce(v_last_assessed, '1970-01-01'::timestamp) then
          v_last_assessed := v_submission.submitted_at;
        end if;
      end if;
    end if;
  end loop;

  -- Calculate final score
  if v_total_weight > 0 then
    return round(v_weighted_score / v_total_weight, 2);
  else
    return 0;
  end if;
end;
$$;

-- ============================================
-- 2. FUNCTION TO AWARD COMPETENCY EVIDENCE FROM PROJECT
-- ============================================

create or replace function award_competency_evidence_from_project(
  p_user_id uuid,
  p_competency_id uuid,
  p_project_id uuid,
  p_learner_project_id uuid,
  p_submission_id uuid,
  p_score numeric,
  p_rubric_percentage numeric
) returns void language plpgsql as $$
declare
  v_mapping record;
  v_user_competency_id uuid;
  v_threshold_met boolean := false;
  v_best_percentage numeric := 0;
begin
  -- Get the competency mapping for this project and competency
  select into v_mapping
    ce.*, c.code as competency_code
  from competency_evidence ce
  join competencies c on c.id = ce.competency_id
  where ce.competency_id = p_competency_id
    and ce.project_id = p_project_id
  limit 1;

  if v_mapping is null then
    return; -- No mapping for this competency/project
  end if;

  -- Determine if threshold is met (use rubric percentage if available, else submission score)
  v_best_percentage := coalesce(p_rubric_percentage, p_score, 0);
  v_threshold_met := v_best_percentage >= v_mapping.min_score_threshold;

  if not v_threshold_met then
    return; -- Threshold not met, no evidence awarded
  end if;

  -- Get or create user_competencies record
  select into v_user_competency_id id
  from user_competencies
  where user_id = p_user_id
    and competency_id = p_competency_id;

  if v_user_competency_id is null then
    insert into user_competencies (user_id, competency_id, status, score, evidence_count, last_assessed_at)
    values (p_user_id, p_competency_id, 'not-assessed', 0, 0, null)
    returning id into v_user_competency_id;
  end if;

  -- Check if evidence already exists for this submission
  if exists (
    select 1 from user_competency_evidence
    where user_competency_id = v_user_competency_id
      and attempt_id is not null -- For assessments
      -- We'll use a different check for projects - check by submission_id in metadata or notes
      and notes like '%' || p_submission_id || '%'
  ) then
    return; -- Evidence already recorded for this submission
  end if;

  -- Record competency evidence from project submission
  insert into user_competency_evidence (
    user_competency_id,
    attempt_id, -- null for projects
    assessment_id, -- null for projects
    question_ids,
    score_achieved,
    awarded_at,
    notes
  ) values (
    v_user_competency_id,
    null, -- No assessment attempt for projects
    null, -- No assessment for projects
    '{}', -- No questions for projects
    v_best_percentage,
    now(),
    'Project submission: ' || p_submission_id || ' (project: ' || p_project_id || ')'
  ) on conflict do nothing;

  -- Update user_competencies score and status
  -- This will be recalculated by the trigger on user_competencies
end;
$$;

-- ============================================
-- 3. TRIGGER FUNCTION ON LEARNER_PROJECTS STATUS CHANGE TO COMPLETED
-- ============================================

create or replace function update_user_competencies_on_project_completion()
returns trigger language plpgsql as $$
declare
  v_competency_id uuid;
  v_score numeric;
  v_status user_competency_status;
  v_evidence_count integer;
  v_last_assessed timestamp with time zone;
  v_rubric_percentage numeric;
begin
  -- Only act on transition to completed (or approved which leads to completed)
  if NEW.status not in ('completed', 'approved') or OLD.status in ('completed', 'approved') then
    return NEW;
  end if;

  -- Find competencies linked to this project
  for v_competency_id in (
    select distinct ce.competency_id
    from competency_evidence ce
    where ce.project_id = NEW.project_id
  ) loop
    -- Get the latest rubric evaluation percentage for this learner project
    select into v_rubric_percentage
      re.percentage
    from rubric_evaluations re
    join project_submissions ps on ps.id = re.submission_id
    where ps.learner_project_id = NEW.id
      and re.status = 'submitted'
    order by re.created_at desc
    limit 1;

    -- Award competency evidence
    perform award_competency_evidence_from_project(
      NEW.user_id,
      v_competency_id,
      NEW.project_id,
      NEW.id,
      (
        select id from project_submissions
        where learner_project_id = NEW.id
        and status in ('approved', 'completed')
        order by submitted_at desc
        limit 1
      ),
      NEW.score,
      v_rubric_percentage
    );

    -- Calculate new overall competency score
    v_score := calculate_user_competency_score(NEW.user_id, v_competency_id);
    v_status := determine_competency_status(v_score);

    -- Count evidence items where threshold met
    select into v_evidence_count count(*)
    from competency_evidence ce
    where ce.competency_id = v_competency_id
      and exists (
        select 1 from user_competency_evidence uce
        join user_competencies uc on uc.id = uce.user_competency_id
        where uc.user_id = NEW.user_id
          and uc.competency_id = v_competency_id
          and uce.notes like '%' || ce.project_id || '%'
      );

    -- Get latest assessment time from project submissions
    select into v_last_assessed max(ps.submitted_at)
    from project_submissions ps
    join competency_evidence ce on ce.project_id = ps.project_id
    where ce.competency_id = v_competency_id
      and ps.learner_project_id = NEW.id
      and ps.status in ('approved', 'completed');

    -- Upsert user_competencies
    insert into user_competencies (user_id, competency_id, status, score, evidence_count, last_assessed_at)
    values (NEW.user_id, v_competency_id, v_status, v_score, v_evidence_count, v_last_assessed)
    on conflict (user_id, competency_id) do update set
      status = EXCLUDED.status,
      score = EXCLUDED.score,
      evidence_count = EXCLUDED.evidence_count,
      last_assessed_at = EXCLUDED.last_assessed_at,
      updated_at = now();
  end loop;

  return NEW;
end;
$$;

-- Trigger on learner_projects for completion/approval
drop trigger if exists trigger_update_competencies_on_project_completion on learner_projects;
create trigger trigger_update_competencies_on_project_completion
  after update on learner_projects
  for each row
  execute function update_user_competencies_on_project_completion();

-- ============================================
-- 4. ALSO TRIGGER ON PROJECT_SUBMISSIONS APPROVAL
-- ============================================

create or replace function update_user_competencies_on_submission_approval()
returns trigger language plpgsql as $$
declare
  v_learner_project record;
  v_rubric_percentage numeric;
  v_competency_id uuid;
  v_score numeric;
  v_status user_competency_status;
  v_evidence_count integer;
  v_last_assessed timestamp with time zone;
begin
  -- Only act on submission approval
  if NEW.status != 'approved' or OLD.status = 'approved' then
    return NEW;
  end if;

  -- Get learner project
  select into v_learner_project *
  from learner_projects
  where id = NEW.learner_project_id;

  if v_learner_project is null then
    return NEW;
  end if;

  -- Get rubric evaluation percentage
  select into v_rubric_percentage
    re.percentage
  from rubric_evaluations re
  where re.submission_id = NEW.id
    and re.status = 'submitted'
  order by re.created_at desc
  limit 1;

  -- Find competencies linked to this project
  for v_competency_id in (
    select distinct ce.competency_id
    from competency_evidence ce
    where ce.project_id = NEW.project_id
  ) loop
    -- Award competency evidence
    perform award_competency_evidence_from_project(
      v_learner_project.user_id,
      v_competency_id,
      NEW.project_id,
      NEW.learner_project_id,
      NEW.id,
      NEW.score,
      v_rubric_percentage
    );

    -- Calculate new overall competency score
    v_score := calculate_user_competency_score(v_learner_project.user_id, v_competency_id);
    v_status := determine_competency_status(v_score);

    -- Count evidence
    select into v_evidence_count count(*)
    from competency_evidence ce
    where ce.competency_id = v_competency_id
      and exists (
        select 1 from user_competency_evidence uce
        join user_competencies uc on uc.id = uce.user_competency_id
        where uc.user_id = v_learner_project.user_id
          and uc.competency_id = v_competency_id
          and uce.notes like '%' || ce.project_id || '%'
      );

    -- Get latest assessment time
    select into v_last_assessed max(ps.submitted_at)
    from project_submissions ps
    join competency_evidence ce on ce.project_id = ps.project_id
    where ce.competency_id = v_competency_id
      and ps.learner_project_id = NEW.learner_project_id
      and ps.status in ('approved', 'completed');

    -- Upsert user_competencies
    insert into user_competencies (user_id, competency_id, status, score, evidence_count, last_assessed_at)
    values (v_learner_project.user_id, v_competency_id, v_status, v_score, v_evidence_count, v_last_assessed)
    on conflict (user_id, competency_id) do update set
      status = EXCLUDED.status,
      score = EXCLUDED.score,
      evidence_count = EXCLUDED.evidence_count,
      last_assessed_at = EXCLUDED.last_assessed_at,
      updated_at = now();
  end loop;

  return NEW;
end;
$$;

drop trigger if exists trigger_update_competencies_on_submission_approval on project_submissions;
create trigger trigger_update_competencies_on_submission_approval
  after update on project_submissions
  for each row
  execute function update_user_competencies_on_submission_approval();

-- ============================================
-- 5. SEED PROJECT-COMPETENCY MAPPINGS FOR EXISTING PROJECTS
-- ============================================

-- Personal Portfolio Website -> Frontend competencies
insert into competency_evidence (competency_id, project_id, min_score_threshold, weight)
select c.id, p.id, 70, 1.0
from competencies c
join projects p on p.slug = 'personal-portfolio-website'
where c.code in (
  'frontend.html.semantic',
  'frontend.css.flexbox',
  'frontend.css.grid',
  'frontend.js.variables',
  'frontend.js.control-flow',
  'frontend.js.functions',
  'frontend.js.dom',
  'frontend.js.events'
)
on conflict do nothing;

-- Task Manager API -> Backend competencies
insert into competency_evidence (competency_id, project_id, min_score_threshold, weight)
select c.id, p.id, 70, 1.0
from competencies c
join projects p on p.slug = 'task-manager-api'
where c.code in (
  'backend.python.variables',
  'backend.python.functions',
  'backend.python.control-flow',
  'backend.python.data-structures',
  'backend.http.fundamentals',
  'backend.http.rest',
  'backend.auth.jwt',
  'backend.database.sql',
  'backend.testing.unit',
  'backend.api.documentation'
)
on conflict do nothing;

-- E-commerce Database -> Database competencies
insert into competency_evidence (competency_id, project_id, min_score_threshold, weight)
select c.id, p.id, 70, 1.0
from competencies c
join projects p on p.slug = 'ecommerce-database'
where c.code in (
  'database.sql.select',
  'database.sql.joins',
  'database.sql.aggregation',
  'database.design.er',
  'database.design.normalization',
  'database.design.indexing',
  'database.operations.migrations'
)
on conflict do nothing;

-- React Admin Dashboard -> Frontend competencies (advanced)
insert into competency_evidence (competency_id, project_id, min_score_threshold, weight)
select c.id, p.id, 70, 1.0
from competencies c
join projects p on p.slug = 'react-admin-dashboard'
where c.code in (
  'frontend.react.components',
  'frontend.react.hooks',
  'frontend.react.forms',
  'frontend.typescript.types',
  'frontend.typescript.generics',
  'frontend.nextjs.app-router',
  'frontend.js.async'
)
on conflict do nothing;

-- SQL Analytics -> Database competencies (advanced)
insert into competency_evidence (competency_id, project_id, min_score_threshold, weight)
select c.id, p.id, 70, 1.0
from competencies c
join projects p on p.slug = 'sql-analytics-reporting'
where c.code in (
  'database.sql.select',
  'database.sql.joins',
  'database.sql.aggregation',
  'database.postgresql.advanced',
  'database.data-engineering.etl',
  'database.data-engineering.modeling'
)
on conflict do nothing;

-- ============================================
-- 6. GRANT PERMISSIONS
-- ============================================

grant execute on function calculate_user_project_competency_score to authenticated, service_role;
grant execute on function award_competency_evidence_from_project to authenticated, service_role;
grant execute on function update_user_competencies_on_project_completion to authenticated, service_role;
grant execute on function update_user_competencies_on_submission_approval to authenticated, service_role;