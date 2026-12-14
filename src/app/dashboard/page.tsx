"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileWarning,
  GraduationCap,
  Mic,
  Sparkles,
  Users,
  ArrowRight,
  ShieldAlert,
  BookOpen,
  Cpu,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";

export default function DashboardPage() {
  const { state, t } = useApp();

  if (!state) return <AppShell><div /></AppShell>;

  const user = state.currentUser;
  const isTeacher = user.role === "teacher";
  const isAdmin = user.role === "admin";
  const classroom = state.classrooms[0];

  const gapFlagged = state.understanding_scores.filter((u) => u.gap_flagged);
  const highSimReports = state.similarity_reports.filter((r) => r.max_similarity >= 55);
  const integrityAttempts = state.quiz_attempts.filter(
    (a) => a.status === "auto_submitted_integrity" || a.violation_count > 0
  );
  const pendingReviewAnswers = state.quiz_attempts.flatMap((a) =>
    a.answers.filter((ans) => ans.flagged_for_review)
  );
  const profileMap = new Map(state.profiles.map((p) => [p.id, p]));

  const myPendingViva = state.viva_sessions.find((v) => v.status === "ready");
  const myScores = state.understanding_scores;
  const myAttempts = state.quiz_attempts;

  const avgUnderstanding =
    state.understanding_scores.length > 0
      ? Math.round(
          state.understanding_scores.reduce((s, u) => s + u.combined_score_pct, 0) /
            state.understanding_scores.length
        )
      : 0;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
              {isAdmin ? "Institution Administration" : isTeacher ? "Faculty Workspace" : "Student Workspace"} · {user.institution}
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight mt-0.5 text-stone-950 dark:text-white">
              Welcome back, {user.full_name}
            </h1>
            <p className="text-sm text-stone-500 dark:text-slate-400 mt-0.5">
              {classroom
                ? `${classroom.course_code}: ${classroom.name} (${classroom.semester})`
                : "No active classroom"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isTeacher && (
              <>
                <Link
                  href="/quizzes"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs sm:text-sm font-semibold"
                >
                  <Sparkles className="h-4 w-4" /> {t.generateQuiz}
                </Link>
                <Link
                  href="/viva"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold"
                >
                  <Mic className="h-4 w-4" /> Review Viva & Gaps
                </Link>
              </>
            )}
            {user.role === "student" && (
              <>
                <Link
                  href="/viva"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold"
                >
                  <Mic className="h-4 w-4" /> {t.startViva}
                </Link>
                <Link
                  href="/quizzes"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold"
                >
                  <BookOpen className="h-4 w-4" /> {t.takeQuiz} / {t.practiceMode}
                </Link>
              </>
            )}
          </div>
        </div>

        {isAdmin && (
          <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-5 grid sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500">Total Platform Users</p>
              <p className="text-2xl font-extrabold">{state.profiles.length}</p>
              <p className="text-[11px] text-emerald-600">All approved</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Active Classrooms</p>
              <p className="text-2xl font-extrabold">{state.classrooms.length}</p>
              <p className="text-[11px] text-slate-500">NUTECH Fall 2026</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">AI Calls Logged</p>
              <p className="text-2xl font-extrabold">{state.ai_usage.length}</p>
              <p className="text-[11px] text-slate-500">
                Est. Cost: ${state.ai_usage.reduce((s, u) => s + u.estimated_cost_usd, 0).toFixed(4)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">LMS Integration Status</p>
              <p className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                CSV Active · LTI 1.3 Stub Ready
              </p>
            </div>
          </div>
        )}

        {(isTeacher || isAdmin) && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                  <span>Enrolled Students</span>
                  <Users className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                </div>
                <p className="text-2xl font-extrabold mt-2">{state.enrollments.length}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Avg Understanding: <strong className="text-emerald-600">{avgUnderstanding}%</strong>
                </p>
              </div>

              <Link
                href="/viva"
                className="rounded-2xl border-2 border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-4 hover:border-rose-400 transition-colors"
              >
                <div className="flex items-center justify-between text-rose-700 dark:text-rose-400 text-xs font-semibold">
                  <span>Understanding Gap Flags</span>
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <p className="text-2xl font-extrabold text-rose-700 dark:text-rose-400 mt-2">
                  {gapFlagged.length}
                </p>
                <p className="text-xs text-rose-800/80 dark:text-rose-300 mt-1">
                  High submission, low Viva
                </p>
              </Link>

              <Link
                href="/viva"
                className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-4 hover:border-amber-400 transition-colors"
              >
                <div className="flex items-center justify-between text-amber-800 dark:text-amber-400 text-xs font-semibold">
                  <span>High Similarity Pairs</span>
                  <FileWarning className="h-4 w-4" />
                </div>
                <p className="text-2xl font-extrabold text-amber-800 dark:text-amber-400 mt-2">
                  {highSimReports.length}
                </p>
                <p className="text-xs text-amber-900/75 dark:text-amber-300 mt-1">
                  Shingling + Code AST check
                </p>
              </Link>

              <Link
                href="/grading"
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-blue-400 transition-colors"
              >
                <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                  <span>Integrity & Review Queue</span>
                  <ShieldAlert className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                </div>
                <p className="text-2xl font-extrabold mt-2">
                  {integrityAttempts.length + pendingReviewAnswers.length}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {integrityAttempts.length} tab-switch · {pendingReviewAnswers.length} low-conf AI
                </p>
              </Link>
            </div>

            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Flagged Students Needing Human Review
                  </h2>
                  <Link href="/viva" className="text-xs font-semibold text-blue-700 dark:text-sky-400 hover:underline">
                    Open Viva Console →
                  </Link>
                </div>

                {gapFlagged.map((item) => {
                  const stu = profileMap.get(item.student_id);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-sm">{stu?.full_name}</span>
                          <span className="ml-2 text-xs text-slate-500">{stu?.roll_number}</span>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-600 text-white">
                          Gap: {Math.round(item.gap_points)} pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        <strong>{t.gapFlagTitle}:</strong> Assignment {item.assignment_score_pct}% vs Viva{" "}
                        {item.viva_score_pct}% → Combined Understanding Score:{" "}
                        <strong>{item.combined_score_pct}%</strong>.
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Presented as a conversation prompt for office hours, never an automatic misconduct penalty.
                      </p>
                    </div>
                  );
                })}

                {integrityAttempts.map((att) => {
                  const stu = profileMap.get(att.student_id);
                  const quiz = state.quizzes.find((q) => q.id === att.quiz_id);
                  return (
                    <div
                      key={att.id}
                      className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-sm">
                          {stu?.full_name} · <span className="text-amber-700 dark:text-amber-400">Auto-submitted (Integrity)</span>
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {quiz?.title} · {att.violation_count} confirmed tab switch(es) · Partial score: {att.score}/{att.max_score}
                        </p>
                      </div>
                      <Link
                        href="/grading"
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-amber-600 text-white shrink-0"
                      >
                        View Log
                      </Link>
                    </div>
                  );
                })}
              </div>

              <div className="lg:col-span-5 space-y-5">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <h2 className="font-bold text-base flex items-center gap-2">
                    <Clock className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                    Upcoming Deadlines
                  </h2>
                  {state.materials
                    .filter((m) => m.due_at)
                    .map((m) => (
                      <Link
                        key={m.id}
                        href="/classroom"
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{m.title}</p>
                          <p className="text-[11px] text-slate-500">
                            Due {new Date(m.due_at!).toLocaleDateString()} · {m.total_marks} marks
                          </p>
                        </div>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200">
                          {m.type}
                        </span>
                      </Link>
                    ))}
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-sm flex items-center gap-2">
                      <Cpu className="h-4 w-4 text-emerald-600" />
                      AI Usage & Cost Guard
                    </h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      {state.aiConfigured ? "Gemini Live" : "Local Grounded NLP"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {state.ai_usage.length} / 100 daily AI generations used · Est. cost: $
                    {state.ai_usage.reduce((s, u) => s + u.estimated_cost_usd, 0).toFixed(4)}
                  </p>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-600 to-emerald-500"
                      style={{ width: `${Math.min(100, state.ai_usage.length)}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {user.role === "student" && (
          <div className="space-y-6">
            {myPendingViva && (
              <div className="rounded-2xl border-2 border-emerald-400 dark:border-emerald-700 bg-gradient-to-r from-emerald-50 to-sky-50 dark:from-emerald-950/40 dark:to-blue-950/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Action Required · Proof of Learning
                  </span>
                  <h2 className="text-lg font-extrabold">
                    Your Personalized Viva Check is Ready!
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {myPendingViva.questions.length} custom questions were generated specifically from your Assignment 1 submission. Complete via Written or Voice Viva to unlock your Understanding Score.
                  </p>
                </div>
                <Link
                  href="/viva"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shrink-0 shadow-md"
                >
                  <Mic className="h-4 w-4" /> Start Viva Now <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}

            <div className="grid md:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                  My {t.understandingScore}s
                </h2>
                {myScores.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    Complete your pending Viva check to see your Understanding Score breakdown here.
                  </p>
                ) : (
                  myScores.map((sc) => (
                    <div
                      key={sc.id}
                      className={`rounded-xl border p-4 space-y-2 ${
                        sc.gap_flagged
                          ? "border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/20"
                          : "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">Assignment 1: Zero-Trust</span>
                        <span className="text-xl font-extrabold">{sc.combined_score_pct}%</span>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 flex gap-4">
                        <span>Assignment: <strong>{sc.assignment_score_pct}%</strong></span>
                        <span>Viva: <strong>{sc.viva_score_pct}%</strong></span>
                      </div>
                      {sc.gap_flagged && (
                        <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                          Notice: Your viva score was much lower than your written work. Check Viva feedback for how to improve and talk with Dr. Tariq.
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Active Quizzes & My Attempts
                </h2>
                {state.quizzes.map((q) => {
                  const att = myAttempts.find((a) => a.quiz_id === q.id);
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{q.title}</p>
                        <p className="text-xs text-slate-500">
                          {q.questions.length} Qs · {q.time_limit_minutes} mins · {q.anti_cheat_policy.toUpperCase()} integrity
                        </p>
                      </div>
                      {att ? (
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shrink-0">
                          {att.score}/{att.max_score}
                        </span>
                      ) : (
                        <Link
                          href="/quizzes"
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-blue-900 text-white shrink-0"
                        >
                          Start
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
