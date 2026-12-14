-- ============================================================================
-- ProofLearn: Supabase / PostgreSQL Initial Schema + Row Level Security (RLS)
-- Version: 1.0.0 | AWS x IEEE HACKDAY NUTECH 2026
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('teacher', 'student', 'admin')),
  roll_number TEXT,
  department TEXT DEFAULT 'Computer Science',
  institution TEXT DEFAULT 'NUTECH Islamabad',
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  avatar_initials TEXT NOT NULL DEFAULT 'PL',
  preferred_lang TEXT NOT NULL DEFAULT 'en' CHECK (preferred_lang IN ('en', 'ur', 'roman_ur')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. CLASSROOMS
CREATE TABLE IF NOT EXISTS public.classrooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  course_code TEXT NOT NULL,
  semester TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  description TEXT DEFAULT '',
  cover_color TEXT NOT NULL DEFAULT '#1e3a8a',
  join_code TEXT UNIQUE NOT NULL,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  practice_mode_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  data_retention_days INTEGER NOT NULL DEFAULT 365,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ENROLLMENTS
CREATE TABLE IF NOT EXISTS public.enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(classroom_id, student_id)
);

-- 4. MATERIALS (Lectures, Assignments, Labs)
CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('lecture', 'assignment', 'lab')),
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  storage_path TEXT,
  raw_text TEXT NOT NULL DEFAULT '',
  due_at TIMESTAMPTZ,
  total_marks NUMERIC(6,2),
  late_policy TEXT DEFAULT 'allow_flagged',
  viva_mode TEXT DEFAULT 'written' CHECK (viva_mode IN ('written', 'voice', 'live')),
  viva_weight INTEGER DEFAULT 50 CHECK (viva_weight BETWEEN 0 AND 100),
  gap_threshold INTEGER DEFAULT 40 CHECK (gap_threshold BETWEEN 10 AND 90),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. MATERIAL CHUNKS (Page / Slide Grounded Chunks)
CREATE TABLE IF NOT EXISTS public.material_chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  chunk_index INTEGER NOT NULL,
  page_ref TEXT NOT NULL,
  content TEXT NOT NULL,
  topic_hint TEXT
);

-- 6. SUBMISSIONS + VERSION HISTORY
CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  storage_path TEXT,
  extracted_text TEXT NOT NULL DEFAULT '',
  is_code BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_late BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'viva_pending', 'viva_completed', 'graded')),
  assignment_marks NUMERIC(6,2) DEFAULT 0,
  max_marks NUMERIC(6,2) DEFAULT 100,
  teacher_feedback TEXT
);

CREATE TABLE IF NOT EXISTS public.submission_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  extracted_text TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. SIMILARITY REPORTS + MATCHES
CREATE TABLE IF NOT EXISTS public.similarity_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  max_similarity NUMERIC(5,2) NOT NULL DEFAULT 0,
  ai_likelihood_signal TEXT NOT NULL DEFAULT 'low',
  ai_likelihood_note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.similarity_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id UUID NOT NULL REFERENCES public.similarity_reports(id) ON DELETE CASCADE,
  matched_submission_id UUID REFERENCES public.submissions(id) ON DELETE SET NULL,
  matched_source_label TEXT NOT NULL,
  matched_student_name TEXT,
  similarity_score NUMERIC(5,2) NOT NULL,
  matched_snippets JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- 8. QUESTION BANK & QUIZZES
CREATE TABLE IF NOT EXISTS public.question_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('mcq', 'short', 'long', 'true_false')),
  options JSONB,
  correct_answer TEXT NOT NULL,
  model_answer TEXT NOT NULL,
  rubric TEXT NOT NULL,
  marks NUMERIC(5,2) NOT NULL DEFAULT 2,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  topic_tag TEXT NOT NULL,
  bloom_level TEXT NOT NULL,
  source_ref JSONB NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  material_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  time_limit_minutes INTEGER NOT NULL DEFAULT 15,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  attempts_allowed INTEGER NOT NULL DEFAULT 1,
  shuffle_questions BOOLEAN NOT NULL DEFAULT TRUE,
  shuffle_options BOOLEAN NOT NULL DEFAULT TRUE,
  show_results_mode TEXT NOT NULL DEFAULT 'immediate',
  anti_cheat_policy TEXT NOT NULL DEFAULT 'standard' CHECK (anti_cheat_policy IN ('standard', 'strict')),
  grace_period_seconds INTEGER NOT NULL DEFAULT 3,
  display_mode TEXT NOT NULL DEFAULT 'one_by_one',
  language TEXT NOT NULL DEFAULT 'en',
  total_marks NUMERIC(6,2) NOT NULL DEFAULT 0,
  is_exit_ticket BOOLEAN NOT NULL DEFAULT FALSE,
  is_practice BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.quiz_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('mcq', 'short', 'long', 'true_false')),
  options JSONB,
  correct_answer TEXT NOT NULL,
  model_answer TEXT NOT NULL,
  rubric TEXT NOT NULL,
  marks NUMERIC(5,2) NOT NULL DEFAULT 2,
  difficulty TEXT NOT NULL,
  topic_tag TEXT NOT NULL,
  bloom_level TEXT NOT NULL,
  source_ref JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quiz_id UUID NOT NULL REFERENCES public.quizzes(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'auto_submitted_integrity')),
  score NUMERIC(6,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 0,
  violation_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.attempt_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.quiz_questions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL DEFAULT '',
  auto_marks NUMERIC(5,2),
  ai_marks NUMERIC(5,2),
  final_marks NUMERIC(5,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(5,2) NOT NULL DEFAULT 0,
  ai_justification TEXT,
  ai_confidence NUMERIC(4,3),
  flagged_for_review BOOLEAN NOT NULL DEFAULT FALSE,
  teacher_feedback TEXT,
  lecture_explanation TEXT
);

CREATE TABLE IF NOT EXISTS public.integrity_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  viva_session_id UUID,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  possible_false_positive BOOLEAN NOT NULL DEFAULT FALSE,
  action_taken TEXT NOT NULL
);

-- 9. VIVA SESSIONS, QUESTIONS, ANSWERS & UNDERSTANDING SCORES
CREATE TABLE IF NOT EXISTS public.viva_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'written' CHECK (mode IN ('written', 'voice', 'live')),
  status TEXT NOT NULL DEFAULT 'ready',
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  overall_score NUMERIC(6,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 100,
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.85,
  teacher_override_score NUMERIC(6,2),
  how_to_improve TEXT DEFAULT '',
  anti_cheat_violations INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.viva_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.viva_sessions(id) ON DELETE CASCADE,
  order_index INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  tests_section TEXT NOT NULL,
  submission_excerpt TEXT NOT NULL,
  expected_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  rubric TEXT NOT NULL,
  difficulty TEXT NOT NULL,
  max_marks NUMERIC(5,2) NOT NULL DEFAULT 25,
  is_follow_up BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.viva_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.viva_sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.viva_questions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL,
  transcript_source TEXT NOT NULL DEFAULT 'typed',
  ai_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  final_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(5,2) NOT NULL DEFAULT 25,
  evidence_quote TEXT,
  consistency_rating TEXT NOT NULL DEFAULT 'partial',
  justification TEXT,
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.8
);

CREATE TABLE IF NOT EXISTS public.understanding_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID UNIQUE NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assignment_score_pct NUMERIC(5,2) NOT NULL,
  viva_score_pct NUMERIC(5,2) NOT NULL,
  quiz_score_pct NUMERIC(5,2),
  assignment_weight INTEGER NOT NULL DEFAULT 50,
  viva_weight INTEGER NOT NULL DEFAULT 50,
  combined_score_pct NUMERIC(5,2) NOT NULL,
  gap_points NUMERIC(5,2) NOT NULL,
  gap_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  gap_explanation TEXT,
  teacher_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  teacher_note TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. AUDIT LOG, NOTIFICATIONS & AI USAGE
CREATE TABLE IF NOT EXISTS public.grade_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  changed_by UUID NOT NULL REFERENCES public.profiles(id),
  changed_by_name TEXT NOT NULL,
  old_value NUMERIC(6,2) NOT NULL,
  new_value NUMERIC(6,2) NOT NULL,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  model TEXT NOT NULL,
  provider TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0,
  latency_ms INTEGER NOT NULL DEFAULT 0,
  fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — ENABLED ON EVERY TABLE
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.material_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.similarity_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.similarity_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrity_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viva_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viva_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.viva_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.understanding_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- Profiles: users read own profile; teachers read enrolled students
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (auth.uid() = id OR EXISTS (
    SELECT 1 FROM public.classrooms c
    JOIN public.enrollments e ON e.classroom_id = c.id
    WHERE c.teacher_id = auth.uid() AND e.student_id = profiles.id
  ));

-- Classrooms: teachers own theirs; enrolled students can read theirs
CREATE POLICY classrooms_teacher_all ON public.classrooms
  FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY classrooms_student_select ON public.classrooms
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.enrollments e WHERE e.classroom_id = classrooms.id AND e.student_id = auth.uid()
  ));

-- Submissions: students only see & manage their own; classroom teacher sees all in their class
CREATE POLICY submissions_student_own ON public.submissions
  FOR ALL USING (student_id = auth.uid());

CREATE POLICY submissions_teacher_select ON public.submissions
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.classrooms c WHERE c.id = submissions.classroom_id AND c.teacher_id = auth.uid()
  ));

-- Similarity reports: TEACHER-ONLY (students must never see peer similarity comparisons)
CREATE POLICY similarity_teacher_only ON public.similarity_reports
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.materials m
    JOIN public.classrooms c ON c.id = m.classroom_id
    WHERE m.id = similarity_reports.material_id AND c.teacher_id = auth.uid()
  ));

-- Quiz attempts & answers: student owns theirs; teacher reads/grades their classroom
CREATE POLICY attempts_student_own ON public.quiz_attempts
  FOR ALL USING (student_id = auth.uid());

CREATE POLICY attempts_teacher_read ON public.quiz_attempts
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.quizzes q
    JOIN public.classrooms c ON c.id = q.classroom_id
    WHERE q.id = quiz_attempts.quiz_id AND c.teacher_id = auth.uid()
  ));

-- Viva & Understanding Scores: student sees own; teacher sees & overrides classroom's
CREATE POLICY viva_student_own ON public.viva_sessions
  FOR ALL USING (student_id = auth.uid());

CREATE POLICY viva_teacher_all ON public.viva_sessions
  FOR ALL USING (EXISTS (
    SELECT 1 FROM public.classrooms c WHERE c.id = viva_sessions.classroom_id AND c.teacher_id = auth.uid()
  ));

CREATE POLICY understanding_student_own ON public.understanding_scores
  FOR SELECT USING (student_id = auth.uid());

CREATE POLICY understanding_teacher_all ON public.understanding_scores
  FOR ALL USING (EXISTS (
    SELECT 1 FROM public.classrooms c WHERE c.id = understanding_scores.classroom_id AND c.teacher_id = auth.uid()
  ));

-- Audit log & AI usage: teachers only for their classrooms / own usage
CREATE POLICY audit_teacher_read ON public.grade_audit_log
  FOR SELECT USING (EXISTS (
    SELECT 1 FROM public.classrooms c WHERE c.id = grade_audit_log.classroom_id AND c.teacher_id = auth.uid()
  ));

CREATE POLICY ai_usage_teacher_own ON public.ai_usage
  FOR ALL USING (teacher_id = auth.uid());

CREATE POLICY notifications_own ON public.notifications
  FOR ALL USING (user_id = auth.uid());
