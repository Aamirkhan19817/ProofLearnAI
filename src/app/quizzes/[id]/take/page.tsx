"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldAlert,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Wifi,
  Maximize2,
  EyeOff,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { evaluateTabSwitchPolicy } from "@/lib/understanding/calculator";
import type { IntegrityEvent, QuizAttempt } from "@/types/database";

export default function TakeQuizPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { state, refreshState, notify } = useApp();

  const quiz = state?.quizzes.find((q) => q.id === params.id);
  const user = state?.currentUser;

  const [started, setStarted] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [integrityEvents, setIntegrityEvents] = useState<Array<Partial<IntegrityEvent>>>([]);
  const [confirmedViolations, setConfirmedViolations] = useState(0);
  const [warningBanner, setWarningBanner] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resultAttempt, setResultAttempt] = useState<QuizAttempt | null>(null);
  const [savedIndicator, setSavedIndicator] = useState("Autosaved locally");

  const blurStartRef = useRef<number | null>(null);
  const startedAtRef = useRef<string>(new Date().toISOString());
  const submittedRef = useRef<boolean>(false);

  const storageKey = quiz && user ? `pl_quiz_autosave_${quiz.id}_${user.id}` : "";

  // Deterministic per-student question AND option order when shuffle settings are enabled
  const orderedQuestions = useMemo(() => {
    if (!quiz) return [];
    const seed = user
      ? user.id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
      : 17;

    const list = quiz.questions.map((q, qIdx) => {
      if (quiz.shuffle_options && q.options && q.options.length > 2) {
        const opts = [...q.options];
        const rot = (seed + qIdx) % opts.length;
        const rotated = [...opts.slice(rot), ...opts.slice(0, rot)];
        return { ...q, options: rotated };
      }
      return q;
    });

    if (quiz.shuffle_questions) {
      list.sort((a, b) => ((a.order_index + seed) % 7) - ((b.order_index + seed) % 7));
    }
    return list;
  }, [quiz, user]);

  // Restore autosaved answers on resume after refresh / network drop
  useEffect(() => {
    if (!storageKey || !quiz) return;
    setSecondsLeft(quiz.time_limit_minutes * 60);
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.answers) setAnswers(parsed.answers);
      }
    } catch {
      // ignore
    }
  }, [storageKey, quiz]);

  // Autosave on every answer change
  useEffect(() => {
    if (!storageKey || !started) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ answers, updatedAt: Date.now() }));
      setSavedIndicator("Saved locally (resume safe)");
    } catch {
      // ignore
    }
  }, [answers, storageKey, started]);

  const isTeacherPreview = user?.role === "teacher" || user?.role === "admin";

  const handleSubmit = useCallback(
    async (
      status: "submitted" | "auto_submitted_integrity" = "submitted",
      overrideEvents?: Array<Partial<IntegrityEvent>>
    ) => {
      if (!quiz || !user || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        const res = await fetch("/api/quizzes/attempt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quiz_id: quiz.id,
            student_id: user.id,
            started_at: startedAtRef.current,
            status,
            answers,
            integrity_events: overrideEvents ?? integrityEvents,
            preview_only: isTeacherPreview,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Submission failed");
        setResultAttempt(data.attempt);
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore
        }
        await refreshState();
        notify(
          status === "auto_submitted_integrity"
            ? "Quiz auto-submitted due to integrity policy. Partial marks computed."
            : `Quiz submitted! Score: ${data.attempt.score}/${data.attempt.max_score}`,
          status === "auto_submitted_integrity" ? "error" : "success"
        );
      } catch (err) {
        submittedRef.current = false;
        notify(err instanceof Error ? err.message : "Could not submit quiz", "error");
      } finally {
        setSubmitting(false);
      }
    },
    [quiz, user, answers, integrityEvents, storageKey, refreshState, notify]
  );

  // Countdown Timer
  useEffect(() => {
    if (!started || resultAttempt) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          handleSubmit("submitted");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [started, resultAttempt, handleSubmit]);

  // Process tab-switch / blur event with grace period & policy engine
  const recordFocusLoss = useCallback(
    (awayDurationMs: number, eventType: IntegrityEvent["event_type"] = "tab_switch") => {
      if (!quiz || !started || resultAttempt || submittedRef.current) return;

      const decision = evaluateTabSwitchPolicy({
        policy: quiz.anti_cheat_policy,
        gracePeriodSeconds: quiz.grace_period_seconds,
        awayDurationMs,
        priorConfirmedViolations: confirmedViolations,
      });

      const newEvent: Partial<IntegrityEvent> = {
        event_type: eventType,
        occurred_at: new Date().toISOString(),
        duration_ms: awayDurationMs,
        possible_false_positive: decision.possibleFalsePositive,
        action_taken: decision.action,
      };

      const nextEvents = [...integrityEvents, newEvent];
      setIntegrityEvents(nextEvents);
      setConfirmedViolations(decision.newViolationCount);

      if (decision.action === "auto_submit") {
        setWarningBanner(decision.message);
        handleSubmit("auto_submitted_integrity", nextEvents);
      } else {
        setWarningBanner(decision.message);
      }
    },
    [quiz, started, resultAttempt, confirmedViolations, integrityEvents, handleSubmit]
  );

  // Real Browser Page Visibility & Window Blur Listeners
  useEffect(() => {
    if (!started || resultAttempt) return;

    const onVisibility = () => {
      if (document.hidden) {
        blurStartRef.current = Date.now();
      } else if (blurStartRef.current) {
        const dur = Date.now() - blurStartRef.current;
        blurStartRef.current = null;
        recordFocusLoss(dur, "tab_switch");
      }
    };

    const onBlur = () => {
      if (!blurStartRef.current) blurStartRef.current = Date.now();
    };

    const onFocus = () => {
      if (blurStartRef.current && !document.hidden) {
        const dur = Date.now() - blurStartRef.current;
        blurStartRef.current = null;
        if (dur >= 500) recordFocusLoss(dur, "window_blur");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [started, resultAttempt, recordFocusLoss]);

  if (!quiz || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <p className="text-sm text-slate-500">Loading quiz...</p>
          <Link href="/quizzes" className="text-xs text-blue-600 underline">Back to Quizzes</Link>
        </div>
      </div>
    );
  }

  // RESULT SCREEN
  if (resultAttempt) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 sm:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div
            className={`rounded-3xl border-2 p-6 space-y-3 ${
              resultAttempt.status === "auto_submitted_integrity"
                ? "border-rose-400 bg-rose-50 dark:bg-rose-950/30"
                : "border-emerald-400 bg-emerald-50 dark:bg-emerald-950/25"
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider">
                  {resultAttempt.status === "auto_submitted_integrity"
                    ? "Auto-Submitted (Integrity Policy — Partial Marking)"
                    : "Quiz Submitted Successfully"}
                </span>
                <h1 className="text-2xl font-extrabold mt-1">{quiz.title}</h1>
              </div>
              <div className="text-right">
                <p className="text-3xl font-extrabold">
                  {resultAttempt.score} / {resultAttempt.max_score}
                </p>
                <p className="text-xs font-semibold">
                  {Math.round((resultAttempt.score / Math.max(1, resultAttempt.max_score)) * 100)}%
                </p>
              </div>
            </div>

            {resultAttempt.integrity_events.length > 0 && (
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 p-3 text-xs space-y-1">
                <p className="font-bold text-rose-700 dark:text-rose-400">
                  Integrity Event Log ({resultAttempt.violation_count} confirmed violation(s)):
                </p>
                {resultAttempt.integrity_events.map((ev, i) => (
                  <p key={i} className="text-slate-600 dark:text-slate-300">
                    • {ev.event_type} ({(ev.duration_ms / 1000).toFixed(1)}s) →{" "}
                    <strong>{ev.action_taken}</strong>
                    {ev.possible_false_positive && " (Possible false positive — within grace period)"}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Per-Answer Grounded Feedback */}
          <div className="space-y-3">
            <h2 className="font-bold text-base">Per-Answer Feedback & Lecture Citations</h2>
            {resultAttempt.answers.map((ans, idx) => {
              const q = quiz.questions.find((item) => item.id === ans.question_id);
              return (
                <div
                  key={ans.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold text-sm">
                      Q{idx + 1}. {q?.question_text}
                    </p>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
                      {ans.final_marks} / {ans.max_marks}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <strong>Your Answer:</strong> {ans.answer_text || "(Unanswered)"}
                  </p>
                  {ans.ai_justification && (
                    <p className="text-xs text-blue-800 dark:text-sky-300">
                      <strong>AI Grader ({Math.round((ans.ai_confidence ?? 0.85) * 100)}% conf):</strong>{" "}
                      {ans.ai_justification}
                    </p>
                  )}
                  {ans.lecture_explanation && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 p-2 rounded-lg">
                      {ans.lecture_explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            onClick={() => router.push("/quizzes")}
            className="w-full py-3 rounded-xl bg-blue-900 text-white font-bold text-sm cursor-pointer"
          >
            Return to Quizzes
          </button>
        </div>
      </div>
    );
  }

  // CONSENT & RULES NOTICE BEFORE STARTING
  if (!started) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-lg w-full rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl space-y-5">
          <Link href="/quizzes" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Quizzes
          </Link>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-sky-400">
              Consent & Integrity Rules Notice
            </span>
            <h1 className="text-2xl font-extrabold mt-1">{quiz.title}</h1>
            <p className="text-xs text-slate-500 mt-1">
              {quiz.questions.length} Questions · {quiz.time_limit_minutes} Minutes · {quiz.total_marks} Marks
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" />
              Policy: {quiz.anti_cheat_policy === "strict" ? "STRICT MODE" : "STANDARD MODE"}
            </p>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                {quiz.anti_cheat_policy === "strict"
                  ? "Strict Mode: Your first confirmed tab/app switch immediately auto-submits the quiz with partial marks for answered questions."
                  : "Standard Mode: Your first tab/app switch shows a warning; a second switch auto-submits with partial marks."}
              </li>
              <li>
                <strong>{quiz.grace_period_seconds}-second grace period:</strong> Brief phone notifications or accidental focus flickers are flagged as possible false positives, not penalties.
              </li>
              <li>
                <strong className="inline-flex items-center gap-1">
                  <EyeOff className="h-3 w-3" /> Privacy promise:
                </strong>{" "}
                NO webcam, NO screen recording. Copy/paste is disabled and questions are watermarked with your roll number ({user.roll_number || user.email}).
              </li>
              <li>Answers autosave locally on every tap so you can resume if mobile internet drops.</li>
            </ul>
          </div>

          <label className="flex items-start gap-2.5 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4"
            />
            <span>
              I understand the integrity rules and consent to tab-switch event logging during this quiz attempt.
            </span>
          </label>

          <button
            disabled={!consentChecked}
            onClick={() => {
              startedAtRef.current = new Date().toISOString();
              setStarted(true);
              document.documentElement.requestFullscreen?.().catch(() => {});
            }}
            className="w-full py-3.5 rounded-2xl bg-blue-900 hover:bg-blue-800 disabled:opacity-40 text-white font-bold text-sm cursor-pointer transition-all"
          >
            Start Protected Quiz
          </button>
        </div>
      </div>
    );
  }

  // ACTIVE PROTECTED QUIZ PLAYER (Mobile One-Handed + Anti-Cheat)
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const activeQ = orderedQuestions[currentIdx];
  const answeredCount = orderedQuestions.filter((q) => Boolean(answers[q.id]?.trim())).length;

  return (
    <div
      className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col select-none relative"
      onCopy={(e) => {
        e.preventDefault();
        setIntegrityEvents((prev) => [
          ...prev,
          { event_type: "copy_attempt", occurred_at: new Date().toISOString(), duration_ms: 0, possible_false_positive: false, action_taken: "logged" },
        ]);
        notify("Copy/paste is disabled during quizzes.", "error");
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        notify("Right-click is disabled during quizzes.", "info");
      }}
    >
      {/* Subtle Student Roll-Number Watermark */}
      <div className="quiz-watermark flex flex-wrap gap-16 p-8 -rotate-12 text-lg font-extrabold text-slate-900 dark:text-white">
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i}>{user.roll_number || user.full_name} · ProofLearn</span>
        ))}
      </div>

      {/* Sticky Quiz Top Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">{quiz.title}</p>
            <p className="text-[11px] text-emerald-600 flex items-center gap-1">
              <Wifi className="h-3 w-3" /> {savedIndicator} · {answeredCount}/{orderedQuestions.length} answered
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`px-3 py-1.5 rounded-xl font-mono font-bold text-sm flex items-center gap-1 ${
                secondsLeft < 120
                  ? "bg-rose-100 text-rose-700 animate-pulse"
                  : "bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-sky-300"
              }`}
            >
              <Clock className="h-4 w-4" />
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </span>
            <button
              type="button"
              onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
              title="Fullscreen"
              className="hidden sm:inline-flex p-2 rounded-xl border border-slate-200 dark:border-slate-700"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        {/* Progress bar */}
        <div className="max-w-3xl mx-auto mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-700 transition-all"
            style={{ width: `${((currentIdx + 1) / Math.max(1, orderedQuestions.length)) * 100}%` }}
          />
        </div>
      </header>

      {/* Integrity Warning Overlay Banner */}
      {warningBanner && (
        <div className="bg-rose-600 text-white px-4 py-3 text-xs sm:text-sm font-semibold text-center flex items-center justify-center gap-2 z-40">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{warningBanner}</span>
          <button
            onClick={() => setWarningBanner(null)}
            className="ml-2 px-2 py-0.5 rounded bg-white/20 text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Question Card(s) — supports both one_by_one and all_in_one teacher layouts */}
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 sm:p-6 space-y-5 z-20">
        {isTeacherPreview && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 font-medium">
            Instructor Preview Mode — submissions here are graded for preview and will not be saved into the student gradebook.
          </div>
        )}

        {(quiz.display_mode === "all_in_one" ? orderedQuestions : activeQ ? [activeQ] : []).map(
          (qItem, renderIdx) => {
            const qNumber = quiz.display_mode === "all_in_one" ? renderIdx + 1 : currentIdx + 1;
            return (
              <div
                key={qItem.id}
                className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 shadow-xs space-y-5"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-blue-900 dark:text-sky-400">
                    Question {qNumber} of {orderedQuestions.length}
                  </span>
                  <span>
                    {qItem.marks} Marks · {qItem.topic_tag}
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-bold leading-snug">{qItem.question_text}</h2>

                {qItem.options && qItem.options.length > 0 ? (
                  <div className="space-y-2.5">
                    {qItem.options.map((opt, idx) => {
                      const selected = answers[qItem.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [qItem.id]: opt }))}
                          className={`w-full text-left p-4 rounded-xl border text-sm sm:text-base font-medium transition-all cursor-pointer flex items-start gap-3 ${
                            selected
                              ? "border-blue-900 bg-blue-50/70 dark:bg-blue-950/50 text-blue-950 dark:text-white"
                              : "border-stone-200 dark:border-slate-700 hover:border-stone-400"
                          }`}
                        >
                          <span
                            className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                              selected ? "bg-blue-900 text-white" : "bg-stone-100 dark:bg-slate-800"
                            }`}
                          >
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <textarea
                    rows={4}
                    value={answers[qItem.id] || ""}
                    onChange={(e) => setAnswers((prev) => ({ ...prev, [qItem.id]: e.target.value }))}
                    onPaste={(e) => {
                      e.preventDefault();
                      notify("Paste is disabled inside quiz answer boxes.", "error");
                    }}
                    placeholder="Type your concise explanation here..."
                    className="w-full rounded-xl border border-stone-300 dark:border-slate-700 bg-transparent p-3.5 text-sm select-text focus:border-blue-800 focus:outline-none"
                  />
                )}
              </div>
            );
          }
        )}

        {/* Hackathon Live-Demo Controls for Testing Anti-Cheat Grace Period & Auto-Submit */}
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white/60 dark:bg-slate-900/60">
          <span className="text-slate-500">
            <strong>Live Demo Anti-Cheat Test:</strong> Switch browser tabs for real, or simulate events:
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => recordFocusLoss(1600, "window_blur")}
              className="px-2.5 py-1 rounded-lg border border-amber-400 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
            >
              Simulate 1.6s Phone Call (Grace)
            </button>
            <button
              type="button"
              onClick={() => recordFocusLoss(6500, "tab_switch")}
              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer"
            >
              Simulate 6.5s Tab Switch
            </button>
          </div>
        </div>
      </main>

      {/* Bottom One-Handed Mobile Navigation */}
      <footer className="sticky bottom-0 z-40 bg-white/95 dark:bg-slate-900/95 border-t border-stone-200 dark:border-slate-800 p-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          {quiz.display_mode === "all_in_one" ? (
            <div className="w-full flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {answeredCount} of {orderedQuestions.length} answered
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit("submitted")}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-bold cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? "Grading..." : "Submit Quiz"}
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-stone-300 dark:border-slate-700 disabled:opacity-35 text-sm font-semibold cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" /> Prev
              </button>

              {currentIdx < orderedQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(orderedQuestions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-6 py-3 rounded-xl bg-blue-950 text-white text-sm font-bold cursor-pointer"
                >
                  Next <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmit("submitted")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-bold cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {submitting ? "Grading..." : "Submit Quiz"}
                </button>
              )}
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
