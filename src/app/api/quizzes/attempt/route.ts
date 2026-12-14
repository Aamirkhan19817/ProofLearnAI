import { NextRequest, NextResponse } from "next/server";
import { getDb, recordAiUsage, saveDb } from "@/lib/db/store";
import { gradeStudentAnswer } from "@/lib/ai/client";
import type { AttemptAnswer, IntegrityEvent, QuizAttempt } from "@/types/database";

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();

  const quiz = db.quizzes.find((q) => q.id === body.quiz_id);
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }

  const studentId = String(body.student_id || "stu-02");
  const student = db.profiles.find((p) => p.id === studentId);
  const attemptId = `att-${Date.now()}`;
  const rawAnswers: Record<string, string> = body.answers || {};
  const rawEvents: Array<Partial<IntegrityEvent>> = Array.isArray(body.integrity_events)
    ? body.integrity_events
    : [];
  const status: QuizAttempt["status"] =
    body.status === "auto_submitted_integrity" ? "auto_submitted_integrity" : "submitted";

  const gradedAnswers: AttemptAnswer[] = [];
  let totalScore = 0;
  let injectionFlaggedAny = false;

  for (const q of quiz.questions) {
    const ansText = String(rawAnswers[q.id] ?? "").trim();

    if (q.type === "mcq" || q.type === "true_false") {
      const isCorrect =
        ansText.length > 0 &&
        ansText.toLowerCase() === q.correct_answer.trim().toLowerCase();
      const marks = isCorrect ? q.marks : 0;
      totalScore += marks;
      gradedAnswers.push({
        id: `ans-${attemptId}-${q.id}`,
        attempt_id: attemptId,
        question_id: q.id,
        answer_text: ansText,
        auto_marks: marks,
        final_marks: marks,
        max_marks: q.marks,
        flagged_for_review: false,
        lecture_explanation: isCorrect
          ? `Correct! Grounded in ${q.source_ref.documentTitle} (${q.source_ref.pageRef}).`
          : `Expected: "${q.correct_answer}". Review ${q.source_ref.documentTitle} (${q.source_ref.pageRef}): ${q.source_ref.snippet}`,
      });
    } else {
      const graded = await gradeStudentAnswer({
        questionText: q.question_text,
        modelAnswer: q.model_answer,
        rubric: q.rubric,
        maxMarks: q.marks,
        studentAnswer: ansText,
        sourceSnippet: q.source_ref.snippet,
      });

      if (graded.injectionDetected) injectionFlaggedAny = true;

      recordAiUsage({
        teacher_id: quiz.teacher_id,
        endpoint: "gradeAnswer",
        model: graded.meta.model,
        provider: graded.meta.provider,
        prompt_tokens: graded.meta.promptTokens,
        completion_tokens: graded.meta.completionTokens,
        estimated_cost_usd: graded.meta.estimatedCostUsd,
        latency_ms: graded.meta.latencyMs,
        fallback_used: graded.meta.fallbackUsed,
      });

      totalScore += graded.data.marks;
      gradedAnswers.push({
        id: `ans-${attemptId}-${q.id}`,
        attempt_id: attemptId,
        question_id: q.id,
        answer_text: ansText,
        ai_marks: graded.data.marks,
        final_marks: graded.data.marks,
        max_marks: q.marks,
        ai_justification: graded.data.justification,
        ai_confidence: graded.data.confidence,
        flagged_for_review: graded.data.flag_for_review,
        lecture_explanation: graded.data.lecture_explanation,
      });
    }
  }

  const integrityEvents: IntegrityEvent[] = rawEvents.map((ev, idx) => ({
    id: `int-${attemptId}-${idx + 1}`,
    attempt_id: attemptId,
    student_id: studentId,
    event_type: ev.event_type || "tab_switch",
    occurred_at: ev.occurred_at || new Date().toISOString(),
    duration_ms: Number(ev.duration_ms || 0),
    possible_false_positive: Boolean(ev.possible_false_positive),
    action_taken: ev.action_taken || "logged",
  }));

  const confirmedViolations = integrityEvents.filter(
    (e) => !e.possible_false_positive && (e.action_taken === "warning" || e.action_taken === "auto_submit")
  ).length;

  const attempt: QuizAttempt = {
    id: attemptId,
    quiz_id: quiz.id,
    student_id: studentId,
    started_at: body.started_at || new Date(Date.now() - 120_000).toISOString(),
    submitted_at: new Date().toISOString(),
    status,
    score: Math.round(totalScore * 10) / 10,
    max_score: quiz.total_marks,
    violation_count: confirmedViolations,
    answers: gradedAnswers,
    integrity_events: integrityEvents,
  };

  // Don't persist ungraded practice quiz or teacher preview attempts into official gradebook
  if (!quiz.is_practice && !body.preview_only) {
    db.quiz_attempts.unshift(attempt);

    if (status === "auto_submitted_integrity" || injectionFlaggedAny) {
      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        user_id: quiz.teacher_id,
        classroom_id: quiz.classroom_id,
        type: "integrity",
        title:
          status === "auto_submitted_integrity"
            ? `Auto-Submitted (Integrity): ${student?.full_name ?? studentId}`
            : `Prompt-Injection Attempt Ignored: ${student?.full_name ?? studentId}`,
        message:
          status === "auto_submitted_integrity"
            ? `${confirmedViolations} integrity violation(s) on "${quiz.title}". Partial marks (${attempt.score}/${attempt.max_score}) computed.`
            : `Suspicious grading instruction detected inside student answer on "${quiz.title}". Flagged for review.`,
        link: "/grading",
        read: false,
        created_at: new Date().toISOString(),
      });
    }
    saveDb(db);
  }

  return NextResponse.json({ ok: true, attempt, injectionFlagged: injectionFlaggedAny });
}
