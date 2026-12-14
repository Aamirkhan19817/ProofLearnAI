"use client";

import React, { useState } from "react";
import {
  ClipboardCheck,
  Download,
  ShieldAlert,
  History,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";

export default function GradingPage() {
  const { state, refreshState, notify, t } = useApp();
  const [editMarks, setEditMarks] = useState<Record<string, number>>({});
  const [editReasons, setEditReasons] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  if (!state) return <AppShell><div /></AppShell>;

  const user = state.currentUser;
  const classroom = state.classrooms[0];
  const profileMap = new Map(state.profiles.map((p) => [p.id, p]));
  const quizMap = new Map(state.quizzes.map((q) => [q.id, q]));

  // Collect all borderline / low-confidence AI answers flagged for human review
  const reviewQueue = state.quiz_attempts.flatMap((att) => {
    const quiz = quizMap.get(att.quiz_id);
    const student = profileMap.get(att.student_id);
    return att.answers
      .filter((ans) => ans.flagged_for_review)
      .map((ans) => ({
        attempt: att,
        answer: ans,
        quiz,
        question: quiz?.questions.find((q) => q.id === ans.question_id),
        student,
      }));
  });

  const integrityAttempts = state.quiz_attempts.filter(
    (a) => a.integrity_events.length > 0 || a.status === "auto_submitted_integrity"
  );

  const enrolledStudents = state.profiles.filter((p) =>
    state.enrollments.some((e) => e.classroom_id === classroom.id && e.student_id === p.id)
  );

  async function handleSaveAnswerMark(attemptId: string, answerId: string, defaultMarks: number) {
    setSavingId(answerId);
    try {
      const res = await fetch("/api/grading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit_quiz_answer",
          teacher_id: user.id,
          attempt_id: attemptId,
          answer_id: answerId,
          new_marks: editMarks[answerId] ?? defaultMarks,
          reason: editReasons[answerId] || "Confirmed after human review of borderline AI grading",
        }),
      });
      if (res.ok) {
        notify("Updated mark & appended entry to Grade Audit Trail!", "success");
        await refreshState();
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Grading Queue, Integrity Logs & Moodle Gradebook
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              {t.humanInLoopNotice} Every mark edit is tracked in an immutable audit trail.
            </p>
          </div>
          <a
            href={`/api/grading?classroomId=${classroom.id}&format=csv`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold shadow-sm shrink-0"
          >
            <Download className="h-4 w-4" /> {t.exportGradebook}
          </a>
        </div>

        {/* 1. AI LOW-CONFIDENCE REVIEW QUEUE */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-blue-700 dark:text-sky-400" />
            AI Borderline / Low-Confidence Review Queue ({reviewQueue.length})
          </h2>
          {reviewQueue.length === 0 ? (
            <p className="text-xs text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> All flagged answers have been reviewed by instructor!
            </p>
          ) : (
            reviewQueue.map(({ attempt, answer, quiz, question, student }) => (
              <div
                key={answer.id}
                className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/15 p-4 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm">{student?.full_name}</span>
                    <span className="ml-2 text-slate-500">{student?.roll_number} · {quiz?.title}</span>
                  </div>
                  <span className="font-bold px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950">
                    AI Confidence: {Math.round((answer.ai_confidence ?? 0.6) * 100)}%
                  </span>
                </div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Q: {question?.question_text}
                </p>
                <p className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                  <strong>Student Answer:</strong> {answer.answer_text}
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  <strong>AI Proposed ({answer.ai_marks}/{answer.max_marks}):</strong> {answer.ai_justification}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <label className="font-bold">Final Marks (/{answer.max_marks}):</label>
                  <input
                    type="number"
                    min={0}
                    max={answer.max_marks}
                    step={0.5}
                    value={editMarks[answer.id] ?? answer.final_marks}
                    onChange={(e) =>
                      setEditMarks((p) => ({ ...p, [answer.id]: Number(e.target.value) }))
                    }
                    className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-bold text-center"
                  />
                  <input
                    value={editReasons[answer.id] || ""}
                    onChange={(e) => setEditReasons((p) => ({ ...p, [answer.id]: e.target.value }))}
                    placeholder="Reason for adjustment..."
                    className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1"
                  />
                  <button
                    onClick={() => handleSaveAnswerMark(attempt.id, answer.id, answer.final_marks)}
                    disabled={savingId === answer.id}
                    className="px-4 py-1.5 rounded-lg bg-blue-900 text-white font-bold cursor-pointer"
                  >
                    {savingId === answer.id ? "Saving..." : "Approve / Edit Mark"}
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        {/* 2. INTEGRITY EVENT LOG VIEWER */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="font-bold text-base flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-600" />
            Quiz Integrity & Tab-Switch Event Logs ({integrityAttempts.length})
          </h2>
          {integrityAttempts.map((att) => {
            const stu = profileMap.get(att.student_id);
            const quiz = quizMap.get(att.quiz_id);
            return (
              <div
                key={att.id}
                className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/15 p-4 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-sm">{stu?.full_name}</span>
                    <span className="ml-2 text-slate-500">{stu?.roll_number} · {quiz?.title}</span>
                  </div>
                  <span className="font-bold px-2.5 py-1 rounded-lg bg-rose-600 text-white">
                    {att.status === "auto_submitted_integrity" ? "Auto-Submitted (Integrity)" : "Logged"} · Partial Marks: {att.score}/{att.max_score}
                  </span>
                </div>
                <div className="space-y-1 pt-1">
                  {att.integrity_events.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/70"
                    >
                      <span>
                        <strong>{ev.event_type}</strong> · Away {(ev.duration_ms / 1000).toFixed(1)}s ·{" "}
                        {new Date(ev.occurred_at).toLocaleTimeString()}
                      </span>
                      <span
                        className={`font-bold uppercase ${
                          ev.possible_false_positive
                            ? "text-amber-600"
                            : ev.action_taken === "auto_submit"
                            ? "text-rose-600"
                            : "text-blue-700"
                        }`}
                      >
                        {ev.possible_false_positive ? "Possible False Positive (Grace)" : ev.action_taken}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>

        {/* 3. FULL CLASS GRADEBOOK TABLE */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 overflow-x-auto">
          <h2 className="font-bold text-base">Classroom Gradebook ({classroom.course_code})</h2>
          <table className="w-full text-xs text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 px-2">Student</th>
                <th className="py-2.5 px-2">Quiz 1</th>
                <th className="py-2.5 px-2">Assignment 1</th>
                <th className="py-2.5 px-2">Viva</th>
                <th className="py-2.5 px-2">Understanding Score</th>
                <th className="py-2.5 px-2">Status / Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrolledStudents.map((stu) => {
                const latestQuiz = state.quizzes.find((q) => !q.is_practice) || state.quizzes[0];
                const q1 = latestQuiz
                  ? state.quiz_attempts.find((a) => a.quiz_id === latestQuiz.id && a.student_id === stu.id)
                  : undefined;
                const und = state.understanding_scores.find((u) => u.student_id === stu.id);
                const sim = und
                  ? state.similarity_reports.find((r) => r.submission_id === und.submission_id)
                  : state.similarity_reports.find((r) =>
                      state.submissions.some((s) => s.id === r.submission_id && s.student_id === stu.id)
                    );
                return (
                  <tr key={stu.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-2">
                      <p className="font-bold">{stu.full_name}</p>
                      <p className="text-[11px] text-slate-500">{stu.roll_number}</p>
                    </td>
                    <td className="py-2.5 px-2 font-semibold">
                      {q1 ? `${q1.score}/${q1.max_score}` : "—"}
                    </td>
                    <td className="py-2.5 px-2">{und ? `${und.assignment_score_pct}%` : "—"}</td>
                    <td className="py-2.5 px-2">{und ? `${und.viva_score_pct}%` : "Pending"}</td>
                    <td className="py-2.5 px-2 font-extrabold text-sm">
                      {und ? `${und.combined_score_pct}%` : "—"}
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex flex-wrap gap-1">
                        {und?.gap_flagged && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-bold">
                            <AlertTriangle className="h-3 w-3" /> Gap Flag
                          </span>
                        )}
                        {q1?.status === "auto_submitted_integrity" && (
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            Tab-Switch Auto
                          </span>
                        )}
                        {sim && sim.max_similarity >= 55 && (
                          <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">
                            {sim.max_similarity}% Sim
                          </span>
                        )}
                        {!und?.gap_flagged && q1?.status !== "auto_submitted_integrity" && (!sim || sim.max_similarity < 55) && (
                          <span className="text-emerald-600 font-semibold">Verified</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        {/* 4. GRADE AUDIT TRAIL */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="font-bold text-base flex items-center gap-2">
            <History className="h-4 w-4 text-blue-700 dark:text-sky-400" />
            Immutable Grade Audit Trail ({state.grade_audit_log.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {state.grade_audit_log.map((entry) => (
              <div key={entry.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <div>
                  <strong>{entry.changed_by_name}</strong> changed{" "}
                  <strong>{entry.student_name}</strong>&apos;s{" "}
                  <code className="text-[11px]">{entry.entity_type}</code> from{" "}
                  <span className="line-through text-slate-400">{entry.old_value}</span> →{" "}
                  <strong className="text-emerald-600">{entry.new_value}</strong>
                  {entry.reason && <span className="text-slate-500"> — &ldquo;{entry.reason}&rdquo;</span>}
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {new Date(entry.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
