import { z } from "zod";

export const SourceRefSchema = z.object({
  documentId: z.string().optional(),
  documentTitle: z.string().min(1),
  pageRef: z.string().min(1),
  snippet: z.string().min(1),
});

export const GeneratedQuestionSchema = z.object({
  question_text: z.string().min(5),
  type: z.enum(["mcq", "short", "long", "true_false"]),
  options: z.array(z.string()).optional(),
  correct_answer: z.string().min(1),
  model_answer: z.string().min(1),
  rubric: z.string().min(3),
  marks: z.number().positive().max(100),
  difficulty: z.enum(["easy", "medium", "hard"]),
  topic_tag: z.string().min(1),
  bloom_level: z.enum(["Remember", "Understand", "Apply", "Analyze", "Evaluate"]),
  source_ref: SourceRefSchema,
});

export const GenerateQuizOutputSchema = z.object({
  questions: z.array(GeneratedQuestionSchema).min(1),
});

export const GradeAnswerOutputSchema = z.object({
  marks: z.number().min(0),
  max_marks: z.number().positive(),
  justification: z.string().min(5),
  confidence: z.number().min(0).max(1),
  flag_for_review: z.boolean(),
  lecture_explanation: z.string().optional(),
});

export const VivaQuestionOutputSchema = z.object({
  question_text: z.string().min(8),
  tests_section: z.string().min(2),
  submission_excerpt: z.string().min(5),
  expected_points: z.array(z.string().min(2)).min(1),
  rubric: z.string().min(5),
  difficulty: z.enum(["easy", "medium", "hard"]),
  max_marks: z.number().positive(),
});

export const GenerateVivaOutputSchema = z.object({
  questions: z.array(VivaQuestionOutputSchema).min(3).max(7),
});

export const FollowUpQuestionOutputSchema = z.object({
  done: z.boolean(),
  question: z.string().optional(),
  reason: z.string().min(3),
});

export const VivaAnswerEvalSchema = z.object({
  question_id: z.string(),
  score: z.number().min(0),
  max_marks: z.number().positive(),
  evidence_quote: z.string(),
  consistency_rating: z.enum(["consistent", "partial", "inconsistent"]),
  justification: z.string().min(5),
  confidence: z.number().min(0).max(1),
});

export const EvaluateVivaOutputSchema = z.object({
  evaluations: z.array(VivaAnswerEvalSchema).min(1),
  overall_score: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  how_to_improve: z.string().min(10),
});

export const LectureSummaryOutputSchema = z.object({
  summary: z.string().min(10),
  key_concepts: z.array(
    z.object({
      term: z.string(),
      explanation: z.string(),
      page_ref: z.string(),
    })
  ),
  suggested_discussion_questions: z.array(z.string()),
});

export const RubricOutputSchema = z.object({
  title: z.string(),
  total_marks: z.number().positive(),
  criteria: z.array(
    z.object({
      name: z.string(),
      weight_marks: z.number().positive(),
      excellent: z.string(),
      satisfactory: z.string(),
      needs_improvement: z.string(),
    })
  ),
});

export type GenerateQuizOutput = z.infer<typeof GenerateQuizOutputSchema>;
export type GradeAnswerOutput = z.infer<typeof GradeAnswerOutputSchema>;
export type GenerateVivaOutput = z.infer<typeof GenerateVivaOutputSchema>;
export type FollowUpQuestionOutput = z.infer<typeof FollowUpQuestionOutputSchema>;
export type EvaluateVivaOutput = z.infer<typeof EvaluateVivaOutputSchema>;
export type LectureSummaryOutput = z.infer<typeof LectureSummaryOutputSchema>;
export type RubricOutput = z.infer<typeof RubricOutputSchema>;
