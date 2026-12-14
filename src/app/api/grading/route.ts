import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db/store";
import { exportMoodleGradebookCsv } from "@/integrations/csv-adapter";
import { calculateUnderstandingScore } from "@/lib/understanding/calculator";

/**
 * GET /api/grading?classroomId=...&format=csv
 * Exports a Moodle-compatible Gradebook CSV.
 */
export async function GET(req: NextRequest) {
  const db = getDb();
  const classroomId = req.nextUrl.searchParams.get("classroomId") || db.classrooms[0]?.id;
  const csv = exportMoodleGradebookCsv(db, classroomId);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ProofLearn_Moodle_Gradebook_${classroomId}.csv"`,
    },
  });
}

/**
 * POST /api/grading
 * Human-in-the-loop mark editing with mandatory Grade Audit Log.
 * Supports: quiz_answer | understanding_score | paper_marks_batch
 */
export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const teacherId = String(body.teacher_id || "user-teacher-1");
  const teacher = db.profiles.find((p) => p.id === teacherId);
  const teacherName = teacher?.full_name || "Instructor";
  const reason = String(body.reason || "Instructor review adjustment").trim();

  // 1. Edit an individual quiz attempt answer mark
  if (body.action === "edit_quiz_answer") {
    const attempt = db.quiz_attempts.find((a) => a.id === body.attempt_id);
    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    const ans = attempt.answers.find((a) => a.id === body.answer_id);
    if (!ans) return NextResponse.json({ error: "Answer not found" }, { status: 404 });

    const newMarks = Math.min(ans.max_marks, Math.max(0, Number(body.new_marks)));
    const oldMarks = ans.final_marks;
    ans.final_marks = newMarks;
    ans.flagged_for_review = false;
    if (body.feedback) ans.teacher_feedback = String(body.feedback);

    attempt.score = Math.round(attempt.answers.reduce((s, a) => s + a.final_marks, 0) * 10) / 10;

    const student = db.profiles.find((p) => p.id === attempt.student_id);
    const quiz = db.quizzes.find((q) => q.id === attempt.quiz_id);

    db.grade_audit_log.unshift({
      id: `audit-${Date.now()}`,
      classroom_id: quiz?.classroom_id || db.classrooms[0].id,
      entity_type: "quiz_answer",
      entity_id: ans.id,
      student_id: attempt.student_id,
      student_name: student?.full_name || attempt.student_id,
      changed_by: teacherId,
      changed_by_name: teacherName,
      old_value: oldMarks,
      new_value: newMarks,
      reason,
      created_at: new Date().toISOString(),
    });

    saveDb(db);
    return NextResponse.json({ ok: true, attempt });
  }

  // 2. Edit Understanding Score weights, assignment marks, or viva override
  if (body.action === "edit_understanding") {
    const und = db.understanding_scores.find((u) => u.id === body.understanding_id);
    if (!und) return NextResponse.json({ error: "Understanding record not found" }, { status: 404 });

    const oldCombined = und.combined_score_pct;
    if (typeof body.assignment_score_pct === "number") {
      und.assignment_score_pct = Math.min(100, Math.max(0, body.assignment_score_pct));
    }
    if (typeof body.viva_score_pct === "number") {
      und.viva_score_pct = Math.min(100, Math.max(0, body.viva_score_pct));
    }
    if (typeof body.viva_weight === "number") {
      und.viva_weight = Math.min(100, Math.max(0, body.viva_weight));
      und.assignment_weight = 100 - und.viva_weight;
    }

    const calc = calculateUnderstandingScore({
      assignmentScorePct: und.assignment_score_pct,
      vivaScorePct: und.viva_score_pct,
      assignmentWeight: und.assignment_weight,
      vivaWeight: und.viva_weight,
      gapThreshold: 40,
    });

    und.combined_score_pct = calc.combinedScorePct;
    und.gap_points = calc.gapPoints;
    und.gap_flagged = calc.gapFlagged;
    und.gap_explanation = calc.gapExplanation;
    und.teacher_reviewed = true;
    if (body.teacher_note !== undefined) und.teacher_note = String(body.teacher_note);
    und.updated_at = new Date().toISOString();

    const student = db.profiles.find((p) => p.id === und.student_id);
    db.grade_audit_log.unshift({
      id: `audit-${Date.now()}`,
      classroom_id: und.classroom_id,
      entity_type: "understanding_score",
      entity_id: und.id,
      student_id: und.student_id,
      student_name: student?.full_name || und.student_id,
      changed_by: teacherId,
      changed_by_name: teacherName,
      old_value: oldCombined,
      new_value: und.combined_score_pct,
      reason,
      created_at: new Date().toISOString(),
    });

    saveDb(db);
    return NextResponse.json({ ok: true, understanding: und });
  }

  // 3. Paper Mode Fast Manual Marks Grid entry
  if (body.action === "paper_marks_batch") {
    const quiz = db.quizzes.find((q) => q.id === body.quiz_id);
    if (!quiz) return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
    const entries: Array<{ student_id: string; score: number }> = Array.isArray(body.entries)
      ? body.entries
      : [];

    for (const entry of entries) {
      const clamped = Math.min(quiz.total_marks, Math.max(0, Number(entry.score || 0)));
      const existing = db.quiz_attempts.find(
        (a) => a.quiz_id === quiz.id && a.student_id === entry.student_id
      );
      if (existing) {
        const oldScore = existing.score;
        existing.score = clamped;
        const stu = db.profiles.find((p) => p.id === entry.student_id);
        if (oldScore !== clamped) {
          db.grade_audit_log.unshift({
            id: `audit-${Date.now()}-${entry.student_id}`,
            classroom_id: quiz.classroom_id,
            entity_type: "quiz_answer",
            entity_id: existing.id,
            student_id: entry.student_id,
            student_name: stu?.full_name || entry.student_id,
            changed_by: teacherId,
            changed_by_name: teacherName,
            old_value: oldScore,
            new_value: clamped,
            reason: "Paper Mode manual grade grid entry",
            created_at: new Date().toISOString(),
          });
        }
      } else {
        db.quiz_attempts.unshift({
          id: `att-paper-${Date.now()}-${entry.student_id}`,
          quiz_id: quiz.id,
          student_id: entry.student_id,
          started_at: new Date().toISOString(),
          submitted_at: new Date().toISOString(),
          status: "submitted",
          score: clamped,
          max_score: quiz.total_marks,
          violation_count: 0,
          answers: [],
          integrity_events: [],
        });
      }
    }
    saveDb(db);
    return NextResponse.json({ ok: true, updated: entries.length });
  }

  return NextResponse.json({ error: "Invalid grading action" }, { status: 400 });
}
