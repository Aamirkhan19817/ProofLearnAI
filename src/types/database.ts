export type UserRole = "teacher" | "student" | "admin";
export type LanguageCode = "en" | "ur" | "roman_ur";
export type MaterialType = "lecture" | "assignment" | "lab";
export type QuestionType = "mcq" | "short" | "long" | "true_false";
export type DifficultyLevel = "easy" | "medium" | "hard";
export type AntiCheatPolicy = "standard" | "strict";
export type VivaMode = "written" | "voice" | "live";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  roll_number?: string;
  department: string;
  institution: string;
  approved: boolean;
  avatar_initials: string;
  preferred_lang: LanguageCode;
  created_at: string;
}

export interface Classroom {
  id: string;
  teacher_id: string;
  name: string;
  course_code: string;
  semester: string;
  section: string;
  description: string;
  cover_color: string;
  join_code: string;
  archived: boolean;
  practice_mode_enabled: boolean;
  data_retention_days: number;
  created_at: string;
}

export interface Enrollment {
  id: string;
  classroom_id: string;
  student_id: string;
  enrolled_at: string;
}

export interface Material {
  id: string;
  classroom_id: string;
  type: MaterialType;
  title: string;
  description: string;
  file_name: string;
  file_type: string;
  raw_text: string;
  due_at?: string;
  total_marks?: number;
  late_policy?: "allow_flagged" | "deduct_10" | "strict_block";
  viva_mode?: VivaMode;
  viva_weight?: number; // 0-100 (default 50)
  gap_threshold?: number; // default 40 percentage points
  created_at: string;
}

export interface MaterialChunk {
  id: string;
  material_id: string;
  chunk_index: number;
  page_ref: string;
  content: string;
  topic_hint?: string;
}

export interface SubmissionVersion {
  id: string;
  submission_id: string;
  version: number;
  file_name: string;
  extracted_text: string;
  submitted_at: string;
}

export interface Submission {
  id: string;
  material_id: string;
  classroom_id: string;
  student_id: string;
  version: number;
  file_name: string;
  file_type: string;
  extracted_text: string;
  is_code: boolean;
  submitted_at: string;
  is_late: boolean;
  status: "submitted" | "viva_pending" | "viva_completed" | "graded";
  assignment_marks: number;
  max_marks: number;
  teacher_feedback?: string;
  versions: SubmissionVersion[];
}

export interface SimilaritySnippet {
  sourceText: string;
  targetText: string;
  similarity: number;
}

export interface SimilarityMatch {
  id: string;
  report_id: string;
  matched_submission_id?: string;
  matched_source_label: string;
  matched_student_name?: string;
  similarity_score: number; // 0-100
  matched_snippets: SimilaritySnippet[];
}

export interface SimilarityReport {
  id: string;
  material_id: string;
  submission_id: string;
  max_similarity: number; // 0-100
  ai_likelihood_signal: "low" | "moderate" | "elevated";
  ai_likelihood_note: string;
  matches: SimilarityMatch[];
  created_at: string;
}

export interface SourceRef {
  documentId?: string;
  documentTitle: string;
  pageRef: string;
  snippet: string;
}

export interface QuestionBankItem {
  id: string;
  classroom_id: string;
  teacher_id: string;
  question_text: string;
  type: QuestionType;
  options?: string[];
  correct_answer: string;
  model_answer: string;
  rubric: string;
  marks: number;
  difficulty: DifficultyLevel;
  topic_tag: string;
  bloom_level: "Remember" | "Understand" | "Apply" | "Analyze" | "Evaluate";
  source_ref: SourceRef;
  language: LanguageCode;
  created_at: string;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  order_index: number;
  question_text: string;
  type: QuestionType;
  options?: string[];
  correct_answer: string;
  model_answer: string;
  rubric: string;
  marks: number;
  difficulty: DifficultyLevel;
  topic_tag: string;
  bloom_level: "Remember" | "Understand" | "Apply" | "Analyze" | "Evaluate";
  source_ref: SourceRef;
}

export interface Quiz {
  id: string;
  classroom_id: string;
  teacher_id: string;
  title: string;
  description: string;
  material_ids: string[];
  time_limit_minutes: number;
  start_at?: string;
  end_at?: string;
  attempts_allowed: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  show_results_mode: "immediate" | "after_release";
  anti_cheat_policy: AntiCheatPolicy;
  grace_period_seconds: number;
  display_mode: "one_by_one" | "all_in_one";
  language: LanguageCode;
  total_marks: number;
  is_exit_ticket: boolean;
  is_practice: boolean;
  published: boolean;
  questions: QuizQuestion[];
  created_at: string;
}

export interface AttemptAnswer {
  id: string;
  attempt_id: string;
  question_id: string;
  answer_text: string;
  auto_marks?: number;
  ai_marks?: number;
  final_marks: number;
  max_marks: number;
  ai_justification?: string;
  ai_confidence?: number; // 0-1
  flagged_for_review: boolean;
  teacher_feedback?: string;
  lecture_explanation?: string;
}

export interface IntegrityEvent {
  id: string;
  attempt_id?: string;
  viva_session_id?: string;
  student_id: string;
  event_type:
    | "tab_switch"
    | "window_blur"
    | "fullscreen_exit"
    | "copy_attempt"
    | "right_click";
  occurred_at: string;
  duration_ms: number;
  possible_false_positive: boolean;
  action_taken: "logged" | "warning" | "auto_submit";
}

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  student_id: string;
  started_at: string;
  submitted_at?: string;
  status: "in_progress" | "submitted" | "auto_submitted_integrity";
  score: number;
  max_score: number;
  violation_count: number;
  answers: AttemptAnswer[];
  integrity_events: IntegrityEvent[];
}

export interface VivaQuestion {
  id: string;
  session_id: string;
  order_index: number;
  question_text: string;
  tests_section: string;
  submission_excerpt: string;
  expected_points: string[];
  rubric: string;
  difficulty: DifficultyLevel;
  max_marks: number;
  is_follow_up?: boolean;
}

export interface VivaAnswer {
  id: string;
  session_id: string;
  question_id: string;
  answer_text: string;
  transcript_source: "typed" | "voice" | "live_teacher";
  ai_score: number;
  final_score: number;
  max_marks: number;
  evidence_quote: string;
  consistency_rating: "consistent" | "partial" | "inconsistent";
  justification: string;
  confidence: number;
}

export interface VivaSession {
  id: string;
  submission_id: string;
  material_id: string;
  classroom_id: string;
  student_id: string;
  mode: VivaMode;
  status: "ready" | "in_progress" | "completed" | "evaluated";
  started_at?: string;
  completed_at?: string;
  overall_score: number;
  max_score: number;
  confidence: number;
  teacher_override_score?: number;
  how_to_improve: string;
  anti_cheat_violations: number;
  questions: VivaQuestion[];
  answers: VivaAnswer[];
  integrity_events: IntegrityEvent[];
}

export interface UnderstandingScore {
  id: string;
  submission_id: string;
  material_id: string;
  classroom_id: string;
  student_id: string;
  assignment_score_pct: number;
  viva_score_pct: number;
  quiz_score_pct?: number;
  assignment_weight: number; // e.g., 50
  viva_weight: number; // e.g., 50
  combined_score_pct: number;
  gap_points: number; // assignment_score_pct - viva_score_pct
  gap_flagged: boolean;
  gap_explanation?: string;
  teacher_reviewed: boolean;
  teacher_note?: string;
  updated_at: string;
}

export interface GradeAuditEntry {
  id: string;
  classroom_id: string;
  entity_type: "quiz_answer" | "submission" | "viva" | "understanding_score";
  entity_id: string;
  student_id: string;
  student_name: string;
  changed_by: string;
  changed_by_name: string;
  old_value: number;
  new_value: number;
  reason?: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  classroom_id?: string;
  type: "material" | "deadline" | "grade" | "gap_flag" | "integrity" | "viva";
  title: string;
  message: string;
  link?: string;
  read: boolean;
  created_at: string;
}

export interface AIUsageLog {
  id: string;
  teacher_id: string;
  endpoint: string;
  model: string;
  provider: string;
  prompt_tokens: number;
  completion_tokens: number;
  estimated_cost_usd: number;
  latency_ms: number;
  fallback_used: boolean;
  created_at: string;
}

export interface ProofLearnDatabase {
  profiles: Profile[];
  classrooms: Classroom[];
  enrollments: Enrollment[];
  materials: Material[];
  material_chunks: MaterialChunk[];
  submissions: Submission[];
  similarity_reports: SimilarityReport[];
  question_bank: QuestionBankItem[];
  quizzes: Quiz[];
  quiz_attempts: QuizAttempt[];
  viva_sessions: VivaSession[];
  understanding_scores: UnderstandingScore[];
  grade_audit_log: GradeAuditEntry[];
  notifications: NotificationItem[];
  ai_usage: AIUsageLog[];
}
