"use client";

import React from "react";
import {
  BarChart3,
  AlertTriangle,
  Sparkles,
  Download,
  TrendingUp,
  Printer,
  Cpu,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";

export default function AnalyticsPage() {
  const { state } = useApp();
  if (!state) return <AppShell><div /></AppShell>;

  const user = state.currentUser;
  const isTeacher = user.role === "teacher" || user.role === "admin";
  const classroom = state.classrooms[0];

  // Build Class Weakness Map per Topic Tag across quiz attempts
  const topicStats = new Map<string, { earned: number; max: number; count: number; difficulty: string }>();
  for (const quiz of state.quizzes) {
    const qMap = new Map(quiz.questions.map((q) => [q.id, q]));
    const attempts = state.quiz_attempts.filter((a) => a.quiz_id === quiz.id);
    for (const att of attempts) {
      for (const ans of att.answers) {
        const q = qMap.get(ans.question_id);
        if (!q) continue;
        const curr = topicStats.get(q.topic_tag) || { earned: 0, max: 0, count: 0, difficulty: q.difficulty };
        curr.earned += ans.final_marks;
        curr.max += ans.max_marks;
        curr.count += 1;
        topicStats.set(q.topic_tag, curr);
      }
    }
  }

  const weaknessRows = [...topicStats.entries()]
    .map(([topic, d]) => ({
      topic,
      pct: d.max > 0 ? Math.round((d.earned / d.max) * 100) : 0,
      responses: d.count,
      intendedDifficulty: d.difficulty,
      actualDifficulty:
        d.max > 0 && d.earned / d.max < 0.55
          ? "Hard (Needs Re-Teach)"
          : d.earned / d.max < 0.78
          ? "Medium"
          : "Easy",
    }))
    .sort((a, b) => a.pct - b.pct);

  const reteachTopics = weaknessRows.filter((r) => r.pct < 68);

  // Score distribution buckets for Understanding Scores
  const buckets = [
    { label: "90–100%", count: state.understanding_scores.filter((u) => u.combined_score_pct >= 90).length },
    { label: "75–89%", count: state.understanding_scores.filter((u) => u.combined_score_pct >= 75 && u.combined_score_pct < 90).length },
    { label: "60–74%", count: state.understanding_scores.filter((u) => u.combined_score_pct >= 60 && u.combined_score_pct < 75).length },
    { label: "<60%", count: state.understanding_scores.filter((u) => u.combined_score_pct < 60).length },
  ];
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {isTeacher ? "Class Weakness Map & Learning Analytics" : "My Learning Progress & Weak Topics"}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Actionable topic-level mastery across quizzes and personalized Viva checks ({classroom.course_code}).
            </p>
          </div>
          <div className="no-print flex gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Printer className="h-4 w-4" /> Export PDF Report
            </button>
            {isTeacher && (
              <a
                href={`/api/grading?classroomId=${classroom.id}&format=csv`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-900 text-white text-xs font-semibold"
              >
                <Download className="h-4 w-4" /> Export CSV
              </a>
            )}
          </div>
        </div>

        {/* CLASS WEAKNESS MAP */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                {isTeacher ? "Class Weakness Map by Topic Tag" : "Your Topic Mastery Breakdown"}
              </h2>
              <span className="text-xs text-slate-500">Sorted weakest → strongest</span>
            </div>

            {weaknessRows.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                Take a quiz to see topic-level analytics here!
              </p>
            ) : (
              <div className="space-y-3.5">
                {weaknessRows.map((row) => (
                  <div key={row.topic} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">{row.topic}</span>
                      <span className="text-slate-500">
                        <strong
                          className={
                            row.pct < 60
                              ? "text-rose-600"
                              : row.pct < 78
                              ? "text-amber-600"
                              : "text-emerald-600"
                          }
                        >
                          {row.pct}% avg
                        </strong>{" "}
                        · Intended: {row.intendedDifficulty} → Actual: {row.actualDifficulty}
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          row.pct < 60
                            ? "bg-rose-500"
                            : row.pct < 78
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {reteachTopics.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/20 p-3.5 text-xs space-y-1">
                <p className="font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4" />
                  {isTeacher ? "Suggested Topics to Re-Teach Next Lecture:" : "Recommended Topics to Practice:"}
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  {reteachTopics.map((r) => `${r.topic} (${r.pct}%)`).join(" · ")} — consider running a 3-question Exit Ticket after reviewing these concepts.
                </p>
              </div>
            )}
          </div>

          {/* Score Distribution + AI Usage Telemetry */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h2 className="font-bold text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                Understanding Score Distribution
              </h2>
              <div className="grid grid-cols-4 gap-3 items-end h-40 pt-4">
                {buckets.map((b) => (
                  <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-xs font-extrabold">{b.count}</span>
                    <div className="w-full rounded-t-xl bg-blue-900/15 dark:bg-sky-500/15 flex items-end h-28 overflow-hidden">
                      <div
                        className="w-full rounded-t-xl bg-gradient-to-t from-blue-900 to-sky-500 transition-all"
                        style={{ height: `${(b.count / maxBucket) * 100}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">{b.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {isTeacher && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                  AI Token & Cost Telemetry (Freemium Guard)
                </h2>
                <div className="space-y-2 text-xs max-h-48 overflow-y-auto">
                  {state.ai_usage.slice(0, 6).map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                    >
                      <div>
                        <span className="font-bold">{u.endpoint}</span>
                        <span className="ml-2 text-slate-500">{u.model}</span>
                      </div>
                      <span className="font-mono text-slate-600 dark:text-slate-300">
                        {u.prompt_tokens + u.completion_tokens} tok · {u.latency_ms}ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!isTeacher && state.understanding_scores.some((u) => u.gap_flagged) && (
              <div className="rounded-2xl border border-rose-300 bg-rose-50/50 dark:bg-rose-950/20 p-4 text-xs flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <span>
                  You have an Understanding Gap Flag on Assignment 1. Use Practice Mode in Quizzes to strengthen your weak topics before office hours!
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
