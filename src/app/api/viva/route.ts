import { NextRequest, NextResponse } from "next/server";
import { getDb, recordAiUsage, saveDb } from "@/lib/db/store";
import { evaluateVivaResponses, generateVivaFollowUp } from "@/lib/ai/client";
import { calculateUnderstandingScore } from "@/lib/understanding/calculator";
import type { IntegrityEvent, UnderstandingScore } from "@/types/database";

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();

  const session = db.viva_sessions.find((v) => v.id === body.session_id);
  if (!session) {
    return NextResponse.json({ error: "Viva session not found" }, { status: 404 });
  }

  const submission = db.submissions.find((s) => s.id === session.submission_id);
  const material = db.materials.find((m) => m.id === session.material_id);
  const classroom = db.classrooms.find((c) => c.id === session.classroom_id);
  const student = db.profiles.find((p) => p.id === session.student_id);

  // Action 1: Voice Viva Adaptive Follow-up Question
  if (body.action === "followup") {
    const q = session.questions.find((item) => item.id === body.question_id);
    if (!q) return NextResponse.json({ error: "Question not found" }, { status: 404 });

    const followUp = await generateVivaFollowUp({
      previousQuestion: q.question_text,
      studentAnswer: String(body.answer_text || ""),
      submissionExcerpt: q.submission_excerpt,
    });

    recordAiUsage({
      teacher_id: classroom?.teacher_id || "user-teacher-1",
      endpoint: "followUpQuestion",
      model: followUp.meta.model,
      provider: followUp.meta.provider,
      prompt_tokens: followUp.meta.promptTokens,
      completion_tokens: followUp.meta.completionTokens,
      estimated_cost_usd: followUp.meta.estimatedCostUsd,
      latency_ms: followUp.meta.latencyMs,
      fallback_used: followUp.meta.fallbackUsed,
    });

    if (!followUp.data.done && followUp.data.question) {
      const followId = `${session.id}-fu-${Date.now()}`;
      const hasFollowUpAlready = session.questions.some((item) => item.is_follow_up);
      if (!hasFollowUpAlready) {
        session.questions.push({
          id: followId,
          session_id: session.id,
          order_index: session.questions.length,
          question_text: followUp.data.question,
          tests_section: `Adaptive Voice Follow-Up (${q.tests_section})`,
          submission_excerpt: q.submission_excerpt,
          expected_points: q.expected_points,
          rubric: "Adaptive oral follow-up probing depth of claimed mechanism.",
          difficulty: "hard",
          max_marks: 15,
          is_follow_up: true,
        });
        saveDb(db);
      }
    }

    return NextResponse.json({ ok: true, followUp: followUp.data, session });
  }

  // Action 2: Live Viva Queue (Teacher asks in class & records scores directly)
  if (body.action === "live_score") {
    const scoresMap: Record<string, number> = body.scores || {};
    const notesMap: Record<string, string> = body.notes || {};

    let earned = 0;
    let maxTotal = 0;
    session.answers = session.questions.map((q) => {
      const sc = Math.min(q.max_marks, Math.max(0, Number(scoresMap[q.id] ?? 0)));
      earned += sc;
      maxTotal += q.max_marks;
      return {
        id: `va-live-${session.id}-${q.id}`,
        session_id: session.id,
        question_id: q.id,
        answer_text: notesMap[q.id] || "Assessed live in classroom by instructor.",
        transcript_source: "live_teacher",
        ai_score: sc,
        final_score: sc,
        max_marks: q.max_marks,
        evidence_quote: notesMap[q.id] || "Live oral assessment",
        consistency_rating: sc / q.max_marks >= 0.7 ? "consistent" : sc / q.max_marks >= 0.4 ? "partial" : "inconsistent",
        justification: "Scored directly by instructor in Live Viva Queue.",
        confidence: 1,
      };
    });

    const overallPct = maxTotal > 0 ? Math.round((earned / maxTotal) * 1000) / 10 : 0;
    session.mode = "live";
    session.status = "evaluated";
    session.completed_at = new Date().toISOString();
    session.overall_score = overallPct;
    session.confidence = 1;
    session.how_to_improve = String(
      body.how_to_improve || "Live oral viva completed with instructor."
    );

    const understanding = upsertUnderstandingScore(db, session, submission, material, overallPct);
    if (submission) submission.status = "graded";
    saveDb(db);
    return NextResponse.json({ ok: true, session, understanding });
  }

  // Action 3: Evaluate Written or Voice Viva Answers
  const rawAnswers: Record<string, string> = body.answers || {};
  const transcriptSource: "typed" | "voice" = body.mode === "voice" ? "voice" : "typed";
  const rawEvents: Array<Partial<IntegrityEvent>> = Array.isArray(body.integrity_events)
    ? body.integrity_events
    : [];

  const qaPairs = session.questions.map((q) => ({
    questionId: q.id,
    questionText: q.question_text,
    submissionExcerpt: q.submission_excerpt,
    expectedPoints: q.expected_points,
    maxMarks: q.max_marks,
    studentAnswer: String(rawAnswers[q.id] ?? ""),
  }));

  const evalRes = await evaluateVivaResponses({
    submissionText: submission?.extracted_text || "",
    qaPairs,
  });

  recordAiUsage({
    teacher_id: classroom?.teacher_id || "user-teacher-1",
    endpoint: "evaluateViva",
    model: evalRes.meta.model,
    provider: evalRes.meta.provider,
    prompt_tokens: evalRes.meta.promptTokens,
    completion_tokens: evalRes.meta.completionTokens,
    estimated_cost_usd: evalRes.meta.estimatedCostUsd,
    latency_ms: evalRes.meta.latencyMs,
    fallback_used: evalRes.meta.fallbackUsed,
  });

  session.mode = transcriptSource === "voice" ? "voice" : "written";
  session.status = "evaluated";
  session.started_at = session.started_at || new Date(Date.now() - 180_000).toISOString();
  session.completed_at = new Date().toISOString();
  session.overall_score = evalRes.data.overall_score;
  session.confidence = evalRes.data.confidence;
  session.how_to_improve = evalRes.data.how_to_improve;
  session.answers = evalRes.data.evaluations.map((e) => ({
    id: `va-${session.id}-${e.question_id}`,
    session_id: session.id,
    question_id: e.question_id,
    answer_text: String(rawAnswers[e.question_id] ?? ""),
    transcript_source: transcriptSource,
    ai_score: e.score,
    final_score: e.score,
    max_marks: e.max_marks,
    evidence_quote: e.evidence_quote,
    consistency_rating: e.consistency_rating,
    justification: e.justification,
    confidence: e.confidence,
  }));
  session.integrity_events = rawEvents.map((ev, idx) => ({
    id: `vint-${session.id}-${idx + 1}`,
    viva_session_id: session.id,
    student_id: session.student_id,
    event_type: ev.event_type || "tab_switch",
    occurred_at: ev.occurred_at || new Date().toISOString(),
    duration_ms: Number(ev.duration_ms || 0),
    possible_false_positive: Boolean(ev.possible_false_positive),
    action_taken: ev.action_taken || "logged",
  }));
  session.anti_cheat_violations = session.integrity_events.filter(
    (e) => !e.possible_false_positive && (e.action_taken === "warning" || e.action_taken === "auto_submit")
  ).length;

  const understanding = upsertUnderstandingScore(
    db,
    session,
    submission,
    material,
    evalRes.data.overall_score
  );

  if (submission) {
    submission.status = "graded";
  }

  if (understanding.gap_flagged && classroom) {
    db.notifications.unshift({
      id: `notif-gap-${Date.now()}`,
      user_id: classroom.teacher_id,
      classroom_id: classroom.id,
      type: "gap_flag",
      title: `Understanding Gap Flag: ${student?.full_name ?? session.student_id}`,
      message: understanding.gap_explanation || "Significant gap between assignment and viva scores.",
      link: "/viva",
      read: false,
      created_at: new Date().toISOString(),
    });
  }

  saveDb(db);
  return NextResponse.json({
    ok: true,
    session,
    understanding,
    injectionDetected: evalRes.injectionDetected,
  });
}

function upsertUnderstandingScore(
  db: ReturnType<typeof getDb>,
  session: ReturnType<typeof getDb>["viva_sessions"][number],
  submission: ReturnType<typeof getDb>["submissions"][number] | undefined,
  material: ReturnType<typeof getDb>["materials"][number] | undefined,
  vivaScorePct: number
): UnderstandingScore {
  const assignmentPct = submission
    ? Math.round((submission.assignment_marks / Math.max(1, submission.max_marks)) * 1000) / 10
    : 80;
  const vivaWeight = material?.viva_weight ?? 50;
  const assignmentWeight = 100 - vivaWeight;
  const gapThreshold = material?.gap_threshold ?? 40;

  const calc = calculateUnderstandingScore({
    assignmentScorePct: assignmentPct,
    vivaScorePct,
    assignmentWeight,
    vivaWeight,
    gapThreshold,
  });

  const existingIdx = db.understanding_scores.findIndex(
    (u) => u.submission_id === session.submission_id
  );
  const record: UnderstandingScore = {
    id: existingIdx >= 0 ? db.understanding_scores[existingIdx].id : `und-${Date.now()}`,
    submission_id: session.submission_id,
    material_id: session.material_id,
    classroom_id: session.classroom_id,
    student_id: session.student_id,
    assignment_score_pct: assignmentPct,
    viva_score_pct: vivaScorePct,
    assignment_weight: assignmentWeight,
    viva_weight: vivaWeight,
    combined_score_pct: calc.combinedScorePct,
    gap_points: calc.gapPoints,
    gap_flagged: calc.gapFlagged,
    gap_explanation: calc.gapExplanation,
    teacher_reviewed: false,
    updated_at: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    db.understanding_scores[existingIdx] = record;
  } else {
    db.understanding_scores.unshift(record);
  }
  return record;
}
