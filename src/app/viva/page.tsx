"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  Sliders,
  Sparkles,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCheck,
  Info,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import type { VivaSession } from "@/types/database";

// Minimal browser SpeechRecognition typing
interface SpeechRecInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function VivaPage() {
  const { state, refreshState, notify, t } = useApp();
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>("mat-asgn-1");
  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>("sub-asgn1-3"); // Default to Usman Gap Flag!
  const [teacherSubTab, setTeacherSubTab] = useState<"understanding" | "similarity" | "live_queue">("understanding");

  // Teacher override form
  const [overrideAssignment, setOverrideAssignment] = useState<number | null>(null);
  const [overrideViva, setOverrideViva] = useState<number | null>(null);
  const [overrideWeight, setOverrideWeight] = useState<number>(50);
  const [overrideReason, setOverrideReason] = useState("Instructor review after 1-on-1 discussion");
  const [savingOverride, setSavingOverride] = useState(false);

  // Live Viva Queue scoring state
  const [liveScores, setLiveScores] = useState<Record<string, number>>({});
  const [liveNotes, setLiveNotes] = useState<Record<string, string>>({});

  // Student Viva taking state
  const [vivaMode, setVivaMode] = useState<"written" | "voice">("written");
  const [studentAnswers, setStudentAnswers] = useState<Record<string, string>>({});
  const [vivaIntegrityEvents, setVivaIntegrityEvents] = useState<
    Array<{ event_type: "tab_switch"; occurred_at: string; duration_ms: number; possible_false_positive: boolean; action_taken: "logged" | "warning" }>
  >([]);
  const [listeningQId, setListeningQId] = useState<string | null>(null);
  const [evaluatingViva, setEvaluatingViva] = useState(false);
  const [requestingFollowUp, setRequestingFollowUp] = useState(false);
  const recognitionRef = useRef<SpeechRecInstance | null>(null);
  const vivaBlurStartRef = useRef<number | null>(null);

  // Track tab-switches during Written Viva (same grace-period integrity logging as quizzes)
  useEffect(() => {
    const isStu = state?.currentUser?.role === "student";
    const hasReadyViva = state?.viva_sessions?.some((s) => s.status === "ready");
    if (!isStu || !hasReadyViva || vivaMode !== "written") return;

    const onVis = () => {
      if (document.hidden) {
        vivaBlurStartRef.current = Date.now();
      } else if (vivaBlurStartRef.current) {
        const dur = Date.now() - vivaBlurStartRef.current;
        vivaBlurStartRef.current = null;
        const grace = dur < 3000;
        setVivaIntegrityEvents((prev) => [
          ...prev,
          {
            event_type: "tab_switch",
            occurred_at: new Date().toISOString(),
            duration_ms: dur,
            possible_false_positive: grace,
            action_taken: grace ? "logged" : "warning",
          },
        ]);
        if (!grace) {
          notify("Tab switch detected during Written Viva — logged for instructor review.", "error");
        }
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [state, vivaMode, notify]);

  const assignments = useMemo(
    () => (state?.materials ?? []).filter((m) => m.type === "assignment" || m.type === "lab"),
    [state]
  );

  if (!state) return <AppShell><div /></AppShell>;

  const user = state.currentUser;
  const isTeacher = user.role === "teacher" || user.role === "admin";
  const profileMap = new Map(state.profiles.map((p) => [p.id, p]));

  // ---------------- STUDENT VIVA FLOW ----------------
  if (!isTeacher) {
    const mySessions = state.viva_sessions;
    const activeSession: VivaSession | undefined =
      mySessions.find((s) => s.status === "ready") || mySessions[0];
    const mySub = state.submissions.find((s) => s.id === activeSession?.submission_id);
    const myUnderstanding = state.understanding_scores.find(
      (u) => u.submission_id === activeSession?.submission_id
    );

    function startVoiceCapture(qId: string) {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecInstance;
        webkitSpeechRecognition?: new () => SpeechRecInstance;
      };
      const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Rec) {
        notify("Web Speech API not supported in this browser — type your answer below instead.", "info");
        return;
      }
      if (listeningQId === qId) {
        recognitionRef.current?.stop();
        setListeningQId(null);
        return;
      }
      const rec = new Rec();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const last = ev.results[ev.results.length - 1]?.[0]?.transcript || "";
        setStudentAnswers((prev) => ({
          ...prev,
          [qId]: prev[qId] ? `${prev[qId]} ${last}` : last,
        }));
      };
      rec.onerror = () => {
        setListeningQId(null);
        notify("Microphone permission denied or unavailable — typed fallback active.", "info");
      };
      rec.onend = () => setListeningQId(null);
      recognitionRef.current = rec;
      setListeningQId(qId);
      rec.start();
    }

    async function handleVoiceFollowUp(session: VivaSession, qId: string) {
      const ans = studentAnswers[qId]?.trim();
      if (!ans) {
        notify("Speak or type an answer to this question first to get an adaptive follow-up.", "info");
        return;
      }
      setRequestingFollowUp(true);
      try {
        const res = await fetch("/api/viva", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "followup",
            session_id: session.id,
            question_id: qId,
            answer_text: ans,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          notify(
            data.followUp.done
              ? "Examiner satisfied — ready to submit!"
              : "Adaptive follow-up question added to your Voice Viva!",
            "success"
          );
          await refreshState();
        }
      } finally {
        setRequestingFollowUp(false);
      }
    }

    async function handleEvaluateViva(session: VivaSession) {
      setEvaluatingViva(true);
      try {
        const res = await fetch("/api/viva", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_id: session.id,
            mode: vivaMode,
            answers: studentAnswers,
            integrity_events: vivaIntegrityEvents,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Viva evaluation failed");
        notify(
          `Viva evaluated! Understanding Score: ${data.understanding.combined_score_pct}%`,
          data.understanding.gap_flagged ? "error" : "success"
        );
        await refreshState();
      } catch (err) {
        notify(err instanceof Error ? err.message : "Evaluation failed", "error");
      } finally {
        setEvaluatingViva(false);
      }
    }

    return (
      <AppShell>
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Proof of Learning · Personalized Viva Check
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">
              Verify Understanding of Your Own Submission
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              Every student receives unique questions generated directly from their own submitted paragraphs or code — sharing answers across classmates won&apos;t work.
            </p>
          </div>

          {!activeSession ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
              <p className="font-semibold">No Viva sessions yet.</p>
              <p className="text-xs text-slate-500">Submit an assignment or lab in your Classroom first to unlock your personalized Viva.</p>
            </div>
          ) : activeSession.status === "evaluated" && myUnderstanding ? (
            <div className="space-y-5">
              {/* Student Understanding Score Result Card */}
              <div
                className={`rounded-3xl border-2 p-6 space-y-4 ${
                  myUnderstanding.gap_flagged
                    ? "border-rose-400 bg-rose-50/60 dark:bg-rose-950/25"
                    : "border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider">
                      {myUnderstanding.gap_flagged ? "Understanding Gap Flagged" : "Understanding Verified"}
                    </span>
                    <h2 className="text-xl font-extrabold mt-0.5">{mySub?.file_name}</h2>
                  </div>
                  <div className="text-right">
                    <p className="text-4xl font-extrabold">{myUnderstanding.combined_score_pct}%</p>
                    <p className="text-xs font-semibold">{t.understandingScore}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 p-3">
                    <span className="text-slate-500 block">Written Assignment ({myUnderstanding.assignment_weight}%)</span>
                    <span className="text-lg font-extrabold">{myUnderstanding.assignment_score_pct}%</span>
                  </div>
                  <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 p-3">
                    <span className="text-slate-500 block">Personalized Viva ({myUnderstanding.viva_weight}%)</span>
                    <span className="text-lg font-extrabold">{myUnderstanding.viva_score_pct}%</span>
                  </div>
                  <div className="rounded-xl bg-white/85 dark:bg-slate-900/70 p-3 col-span-2 sm:col-span-1">
                    <span className="text-slate-500 block">Gap</span>
                    <span className="text-lg font-extrabold">{Math.round(myUnderstanding.gap_points)} pts</span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/90 dark:bg-slate-900/80 p-4 text-xs space-y-1">
                  <p className="font-bold text-blue-900 dark:text-sky-300">How to Improve:</p>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{activeSession.how_to_improve}</p>
                </div>
              </div>

              {/* Per-Question Viva Feedback */}
              <div className="space-y-3">
                <h3 className="font-bold text-base">Your Viva Breakdown</h3>
                {activeSession.questions.map((q, idx) => {
                  const ans = activeSession.answers.find((a) => a.question_id === q.id);
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-blue-700 dark:text-sky-400">
                            Tests: {q.tests_section}
                          </span>
                          <p className="font-semibold text-sm mt-0.5">Q{idx + 1}. {q.question_text}</p>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
                          {ans?.final_score ?? 0} / {q.max_marks}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <strong>Your Response:</strong> {ans?.answer_text}
                      </p>
                      {ans && (
                        <p className="text-xs text-slate-500">
                          <strong>Consistency with submission:</strong>{" "}
                          <span
                            className={`font-bold uppercase ${
                              ans.consistency_rating === "consistent"
                                ? "text-emerald-600"
                                : ans.consistency_rating === "partial"
                                ? "text-amber-600"
                                : "text-rose-600"
                            }`}
                          >
                            {ans.consistency_rating}
                          </span>{" "}
                          — {ans.justification}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ACTIVE LIVE VIVA SESSION FOR STUDENT (WRITTEN OR VOICE!) */
            <div className="space-y-5">
              <div className="rounded-2xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs space-y-1">
                  <p className="font-bold text-blue-950 dark:text-sky-300">
                    Submission Under Verification: {mySub?.file_name}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    Choose Written Viva or Voice Viva (browser Speech-to-Text with adaptive follow-up).
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setVivaMode("written")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      vivaMode === "written"
                        ? "bg-blue-900 text-white"
                        : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    Written Viva
                  </button>
                  <button
                    type="button"
                    onClick={() => setVivaMode("voice")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      vivaMode === "voice"
                        ? "bg-emerald-600 text-white"
                        : "bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
                    }`}
                  >
                    <Mic className="h-3.5 w-3.5" /> Voice Viva
                  </button>
                </div>
              </div>

              {/* Demo Quick-Fill Helper so student/judges can test Strong vs Weak Viva instantly */}
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-500">Demo Quick-Fill (test both outcomes):</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const filled: Record<string, string> = {};
                      activeSession.questions.forEach((q) => {
                        filled[q.id] = `Based on my submission, ${q.expected_points.join(". Also, ")}. This ensures strong Zero-Trust defense and prevents unauthorized lateral movement.`;
                      });
                      setStudentAnswers(filled);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-semibold cursor-pointer"
                  >
                    Fill Genuine Understanding Answers
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const filled: Record<string, string> = {};
                      activeSession.questions.forEach((q) => {
                        filled[q.id] = "I'm not sure, I forgot why I wrote that part — maybe it makes the Wi-Fi faster.";
                      });
                      setStudentAnswers(filled);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-semibold cursor-pointer"
                  >
                    Fill Weak Answers (Trigger Gap Flag!)
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {activeSession.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className={`rounded-2xl border p-5 space-y-3 bg-white dark:bg-slate-900 ${
                      q.is_follow_up
                        ? "border-emerald-400 dark:border-emerald-700"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-blue-800 dark:text-sky-400">
                        {q.is_follow_up ? "Adaptive Follow-Up" : `Viva Q${idx + 1}`} · Tests: {q.tests_section}
                      </span>
                      <span className="text-slate-500">{q.max_marks} Marks · {q.difficulty}</span>
                    </div>

                    <div className="text-xs italic bg-slate-50 dark:bg-slate-800/60 border-l-4 border-blue-700 pl-3 py-2 text-slate-600 dark:text-slate-300">
                      From your submission: &ldquo;{q.submission_excerpt}&rdquo;
                    </div>

                    <p className="font-bold text-sm sm:text-base">{q.question_text}</p>

                    <textarea
                      rows={3}
                      value={studentAnswers[q.id] || ""}
                      onChange={(e) =>
                        setStudentAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={
                        vivaMode === "voice"
                          ? "Click 'Speak Answer' to dictate via Web Speech API, or type directly..."
                          : "Explain clearly in your own words..."
                      }
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm"
                    />

                    {vivaMode === "voice" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startVoiceCapture(q.id)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            listeningQId === q.id
                              ? "bg-rose-600 text-white animate-pulse"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          {listeningQId === q.id ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                          {listeningQId === q.id ? "Stop Recording" : "Speak Answer (Mic)"}
                        </button>
                        {idx === 0 && !activeSession.questions.some((item) => item.is_follow_up) && (
                          <button
                            type="button"
                            disabled={requestingFollowUp}
                            onClick={() => handleVoiceFollowUp(activeSession, q.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-400 text-emerald-800 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {requestingFollowUp ? "Thinking..." : "Ask Adaptive Follow-Up"}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={evaluatingViva}
                onClick={() => handleEvaluateViva(activeSession)}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Send className="h-4 w-4" />
                {evaluatingViva
                  ? "Evaluating Consistency with Your Submission..."
                  : "Submit Viva & Compute Understanding Score"}
              </button>
            </div>
          )}
        </div>
      </AppShell>
    );
  }

  // ---------------- TEACHER VIVA, SIMILARITY & UNDERSTANDING CONSOLE ----------------
  const materialSubmissions = state.submissions.filter(
    (s) => s.material_id === selectedMaterialId
  );
  const activeSub =
    materialSubmissions.find((s) => s.id === selectedSubmissionId) || materialSubmissions[0];
  const activeStudent = activeSub ? profileMap.get(activeSub.student_id) : undefined;
  const activeViva = state.viva_sessions.find((v) => v.submission_id === activeSub?.id);
  const activeUnd = state.understanding_scores.find((u) => u.submission_id === activeSub?.id);
  const activeSim = state.similarity_reports.find((r) => r.submission_id === activeSub?.id);

  async function handleSaveTeacherOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!activeUnd) return;
    setSavingOverride(true);
    try {
      const res = await fetch("/api/grading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit_understanding",
          teacher_id: user.id,
          understanding_id: activeUnd.id,
          assignment_score_pct: overrideAssignment ?? activeUnd.assignment_score_pct,
          viva_score_pct: overrideViva ?? activeUnd.viva_score_pct,
          viva_weight: overrideWeight,
          reason: overrideReason,
        }),
      });
      if (res.ok) {
        notify("Updated Understanding Score & logged immutable audit entry!", "success");
        setOverrideAssignment(null);
        setOverrideViva(null);
        await refreshState();
      }
    } finally {
      setSavingOverride(false);
    }
  }

  async function handleSubmitLiveViva(session: VivaSession) {
    // Include displayed defaults for any untouched question so untouched fields never accidentally submit as 0
    const completeScores: Record<string, number> = {};
    session.questions.forEach((q) => {
      completeScores[q.id] = liveScores[q.id] ?? Math.round(q.max_marks * 0.8);
    });
    const res = await fetch("/api/viva", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "live_score",
        session_id: session.id,
        scores: completeScores,
        notes: liveNotes,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(
        `Live Viva saved! Combined Understanding Score: ${data.understanding.combined_score_pct}%`,
        "success"
      );
      await refreshState();
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header + Assignment Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              ProofLearn Signature Pipeline
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Similarity + Personalized Viva + Understanding Score
            </h1>
          </div>
          <select
            value={selectedMaterialId}
            onChange={(e) => {
              setSelectedMaterialId(e.target.value);
              const first = state.submissions.find((s) => s.material_id === e.target.value);
              if (first) setSelectedSubmissionId(first.id);
            }}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold"
          >
            {assignments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>
        </div>

        {/* Two-Column Split: Left Student Roster Matrix, Right Deep Inspection */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Student Submissions List with Gap & Similarity Badges */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 max-h-[78vh] overflow-y-auto">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-1">
              Submissions ({materialSubmissions.length}) — Click to Inspect
            </h2>
            {materialSubmissions.map((sub) => {
              const stu = profileMap.get(sub.student_id);
              const und = state.understanding_scores.find((u) => u.submission_id === sub.id);
              const sim = state.similarity_reports.find((r) => r.submission_id === sub.id);
              const selected = activeSub?.id === sub.id;

              return (
                <button
                  key={sub.id}
                  onClick={() => {
                    setSelectedSubmissionId(sub.id);
                    setOverrideAssignment(null);
                    setOverrideViva(null);
                    setOverrideWeight(und?.viva_weight ?? 50);
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    selected
                      ? "border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 shadow-xs"
                      : "border-slate-200 dark:border-slate-800 hover:border-blue-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm truncate">{stu?.full_name}</span>
                    {und ? (
                      <span
                        className={`text-xs font-extrabold px-2 py-0.5 rounded-lg ${
                          und.gap_flagged
                            ? "bg-rose-600 text-white"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        }`}
                      >
                        {und.combined_score_pct}%
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                        Viva Pending
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span>{stu?.roll_number}</span>
                    <span>· Written {Math.round((sub.assignment_marks / sub.max_marks) * 100)}%</span>
                    {und && <span>· Viva {und.viva_score_pct}%</span>}
                    {und?.gap_flagged && (
                      <span className="font-bold text-rose-600">· GAP FLAG ({Math.round(und.gap_points)}pt)</span>
                    )}
                    {sim && sim.max_similarity >= 55 && (
                      <span className="font-bold text-amber-700 dark:text-amber-400">
                        · {sim.max_similarity}% Match
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Deep Inspection Panel */}
          <div className="lg:col-span-7 space-y-4">
            {activeSub && activeStudent && (
              <>
                {/* Sub-tabs */}
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "understanding", label: "Understanding & Viva", icon: ShieldCheck },
                    {
                      id: "similarity",
                      label: `Similarity Diff (${activeSim?.max_similarity ?? 0}%)`,
                      icon: FileWarning,
                    },
                    { id: "live_queue", label: "Live Viva Queue", icon: UserCheck },
                  ].map((tb) => {
                    const Icon = tb.icon;
                    return (
                      <button
                        key={tb.id}
                        onClick={() => setTeacherSubTab(tb.id as typeof teacherSubTab)}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                          teacherSubTab === tb.id
                            ? "bg-blue-900 text-white"
                            : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" /> {tb.label}
                      </button>
                    );
                  })}
                </div>

                {/* SUB-TAB 1: UNDERSTANDING SCORE + VIVA TRANSCRIPT */}
                {teacherSubTab === "understanding" && (
                  <div className="space-y-4">
                    <div
                      className={`rounded-3xl border-2 p-5 space-y-4 ${
                        activeUnd?.gap_flagged
                          ? "border-rose-400 bg-rose-50/60 dark:bg-rose-950/25"
                          : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            {activeStudent.roll_number} · {activeSub.file_name} (v{activeSub.version})
                          </p>
                          <h2 className="text-xl font-extrabold">{activeStudent.full_name}</h2>
                        </div>
                        {activeUnd && (
                          <div className="text-right">
                            <p className="text-3xl font-extrabold text-blue-950 dark:text-white">
                              {activeUnd.combined_score_pct}%
                            </p>
                            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              {t.understandingScore}
                            </p>
                          </div>
                        )}
                      </div>

                      {activeUnd ? (
                        <>
                          <div className="grid grid-cols-3 gap-3 text-xs">
                            <div className="rounded-xl bg-white/80 dark:bg-slate-800/80 p-3">
                              <span className="text-slate-500 block">Assignment ({activeUnd.assignment_weight}%)</span>
                              <span className="text-lg font-extrabold">{activeUnd.assignment_score_pct}%</span>
                            </div>
                            <div className="rounded-xl bg-white/80 dark:bg-slate-800/80 p-3">
                              <span className="text-slate-500 block">Viva ({activeUnd.viva_weight}%)</span>
                              <span className={`text-lg font-extrabold ${activeUnd.viva_score_pct < 50 ? "text-rose-600" : "text-emerald-600"}`}>
                                {activeUnd.viva_score_pct}%
                              </span>
                            </div>
                            <div className="rounded-xl bg-white/80 dark:bg-slate-800/80 p-3">
                              <span className="text-slate-500 block">Gap</span>
                              <span className={`text-lg font-extrabold ${activeUnd.gap_flagged ? "text-rose-600" : ""}`}>
                                {Math.round(activeUnd.gap_points)} pts
                              </span>
                            </div>
                          </div>

                          {activeUnd.gap_flagged && (
                            <div className="rounded-xl bg-rose-100/90 dark:bg-rose-900/40 p-3.5 text-xs text-rose-950 dark:text-rose-200 flex items-start gap-2">
                              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                              <div>
                                <p className="font-bold">{t.gapFlagTitle}</p>
                                <p className="mt-0.5">{activeUnd.gap_explanation}</p>
                              </div>
                            </div>
                          )}

                          {/* Teacher Human-in-the-loop Weight & Mark Override */}
                          <form
                            onSubmit={handleSaveTeacherOverride}
                            className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3"
                          >
                            <p className="text-xs font-bold flex items-center gap-1.5">
                              <Sliders className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                              Teacher Override & Weighting (Audit Logged)
                            </p>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div>
                                <label className="block text-[11px] text-slate-500 mb-1">Written %</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={overrideAssignment ?? activeUnd.assignment_score_pct}
                                  onChange={(e) => setOverrideAssignment(Number(e.target.value))}
                                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-500 mb-1">Viva %</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={overrideViva ?? activeUnd.viva_score_pct}
                                  onChange={(e) => setOverrideViva(Number(e.target.value))}
                                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] text-slate-500 mb-1">Viva Weight %</label>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={overrideWeight}
                                  onChange={(e) => setOverrideWeight(Number(e.target.value))}
                                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 font-bold"
                                />
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <input
                                value={overrideReason}
                                onChange={(e) => setOverrideReason(e.target.value)}
                                placeholder="Reason for audit log..."
                                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5 text-xs"
                              />
                              <button
                                type="submit"
                                disabled={savingOverride}
                                className="px-4 py-1.5 rounded-lg bg-blue-900 text-white text-xs font-bold cursor-pointer"
                              >
                                {savingOverride ? "Saving..." : "Save Override"}
                              </button>
                            </div>
                          </form>
                        </>
                      ) : (
                        <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                          Viva has not been taken yet by {activeStudent.full_name}. Switch to Student (Hamza) to demo it live, or score now in &ldquo;Live Viva Queue&rdquo;!
                        </p>
                      )}
                    </div>

                    {/* Viva Questions & Evidence Quotes */}
                    {activeViva && (
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                        <h3 className="font-bold text-sm flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-emerald-600" />
                          Personalized Viva Questions & Evidence Quotes ({activeViva.questions.length})
                        </h3>
                        {activeViva.questions.map((q, idx) => {
                          const ans = activeViva.answers.find((a) => a.question_id === q.id);
                          return (
                            <div
                              key={q.id}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-bold text-blue-800 dark:text-sky-400">
                                  Q{idx + 1} · Tests: {q.tests_section}
                                </span>
                                {ans && (
                                  <span className="font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                    {ans.final_score}/{q.max_marks} · {ans.consistency_rating.toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <p className="font-semibold text-slate-900 dark:text-slate-100">{q.question_text}</p>
                              {ans && (
                                <div className="bg-slate-50 dark:bg-slate-800/70 rounded-lg p-2.5 space-y-1">
                                  <p>
                                    <strong>Student Answer:</strong> &ldquo;{ans.answer_text}&rdquo;
                                  </p>
                                  <p className="text-slate-500">
                                    <strong>AI Evaluation ({Math.round(ans.confidence * 100)}% conf):</strong>{" "}
                                    {ans.justification}
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* SUB-TAB 2: IN-HOUSE SIMILARITY & HIGHLIGHT DIFF VIEWER (TEACHER-ONLY) */}
                {teacherSubTab === "similarity" && activeSim && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-base">
                          In-House Similarity Report ({activeSub.is_code ? "Code AST Normalized" : "Shingling + TF-IDF Cosine"})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Teacher-only view · Compared against classmates and course materials server-side.
                        </p>
                      </div>
                      <span
                        className={`text-xl font-extrabold px-3 py-1 rounded-xl ${
                          activeSim.max_similarity >= 55
                            ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                            : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        }`}
                      >
                        {activeSim.max_similarity}% Max
                      </span>
                    </div>

                    {/* Transparent Soft AI-Likelihood Notice */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 text-xs space-y-1">
                      <p className="font-bold flex items-center gap-1.5">
                        <Info className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                        Soft AI-Likelihood Stylistic Indicator:{" "}
                        <span
                          className={`uppercase px-2 py-0.5 rounded ${
                            activeSim.ai_likelihood_signal === "elevated"
                              ? "bg-amber-200 text-amber-900"
                              : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          {activeSim.ai_likelihood_signal}
                        </span>
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">{activeSim.ai_likelihood_note}</p>
                    </div>

                    {activeSim.matches.length === 0 ? (
                      <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1.5 py-4">
                        <CheckCircle2 className="h-4 w-4" /> No significant textual/structural overlap found.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {activeSim.matches.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/15 p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span>Matched Source: {m.matched_source_label}</span>
                              <span className="text-rose-600">{m.similarity_score}% Overlap</span>
                            </div>
                            {m.matched_snippets.length > 0 && (
                              <div className="space-y-2">
                                {m.matched_snippets.slice(0, 3).map((snip, si) => (
                                  <div key={si} className="grid sm:grid-cols-2 gap-2 text-[11px]">
                                    <div className="p-2.5 rounded-lg bg-rose-100/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900">
                                      <span className="font-bold block mb-1">{activeStudent.full_name}:</span>
                                      <mark className="bg-amber-200/80 dark:bg-amber-700/50 text-inherit px-0.5 rounded">
                                        {snip.sourceText}
                                      </mark>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-amber-100/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900">
                                      <span className="font-bold block mb-1">
                                        {m.matched_student_name || "Matched Source"} ({snip.similarity}%):
                                      </span>
                                      <mark className="bg-amber-200/80 dark:bg-amber-700/50 text-inherit px-0.5 rounded">
                                        {snip.targetText}
                                      </mark>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* SUB-TAB 3: LIVE VIVA QUEUE (IN-CLASS ORAL RUBRIC SCORING) */}
                {teacherSubTab === "live_queue" && activeViva && (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div>
                      <h3 className="font-bold text-base">
                        Live In-Class Viva Queue — {activeStudent.full_name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Ask these submission-specific questions live in class and enter marks directly against the AI-prepared rubric.
                      </p>
                    </div>
                    {activeViva.questions.map((q, idx) => (
                      <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 space-y-2 text-xs">
                        <p className="font-bold">Q{idx + 1}. {q.question_text}</p>
                        <p className="text-slate-500"><strong>Rubric:</strong> {q.rubric}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <label className="font-semibold">Score (/{q.max_marks}):</label>
                          <input
                            type="number"
                            min={0}
                            max={q.max_marks}
                            value={liveScores[q.id] ?? Math.round(q.max_marks * 0.8)}
                            onChange={(e) =>
                              setLiveScores((prev) => ({ ...prev, [q.id]: Number(e.target.value) }))
                            }
                            className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-1 font-bold text-center"
                          />
                          <input
                            value={liveNotes[q.id] || ""}
                            onChange={(e) =>
                              setLiveNotes((prev) => ({ ...prev, [q.id]: e.target.value }))
                            }
                            placeholder="Optional oral note..."
                            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1"
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      onClick={() => handleSubmitLiveViva(activeViva)}
                      className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
                    >
                      Save Live Viva Scores & Compute Understanding Score
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
