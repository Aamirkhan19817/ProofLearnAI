"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  FileDown,
  Presentation,
  Trash2,
  BookmarkPlus,
  CheckCircle2,
  Play,
  Printer,
  Clock,
  ShieldAlert,
  BookOpen,
  ArrowUp,
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Grid,
  Zap,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import type {
  AntiCheatPolicy,
  DifficultyLevel,
  LanguageCode,
  QuestionType,
  Quiz,
  QuizQuestion,
} from "@/types/database";

type DraftQuestion = Omit<QuizQuestion, "id" | "quiz_id" | "order_index">;

export default function QuizzesPage() {
  const { state, refreshState, notify, t } = useApp();
  const [tab, setTab] = useState<"list" | "generate" | "bank">("list");

  // AI Generator state
  const [selectedLectures, setSelectedLectures] = useState<string[]>(["mat-lec-1", "mat-lec-2"]);
  const [difficulty, setDifficulty] = useState<DifficultyLevel | "mixed">("mixed");
  const [qCount, setQCount] = useState<number>(4);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(["mcq", "short", "true_false"]);
  const [quizLang, setQuizLang] = useState<LanguageCode>("en");
  const [customPrompt, setCustomPrompt] = useState("");
  const [generating, setGenerating] = useState(false);

  // Review draft state (mandatory human review before publishing!)
  const [draftTitle, setDraftTitle] = useState("Quiz 3: Grounded Lecture Check");
  const [draftTimeLimit, setDraftTimeLimit] = useState(15);
  const [draftPolicy, setDraftPolicy] = useState<AntiCheatPolicy>("standard");
  const [draftDisplay, setDraftDisplay] = useState<"one_by_one" | "all_in_one">("one_by_one");
  const [draftQuestions, setDraftQuestions] = useState<DraftQuestion[]>([]);
  const [publishing, setPublishing] = useState(false);

  // Question Bank search
  const [bankQuery, setBankQuery] = useState("");

  // Projector Mode state
  const [projectorQuiz, setProjectorQuiz] = useState<Quiz | null>(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [projectorShowAnswer, setProjectorShowAnswer] = useState(false);
  const [projectorDark, setProjectorDark] = useState(true);
  const [slideTimer, setSlideTimer] = useState(60);
  const [timerRunning, setTimerRunning] = useState(false);

  // Paper Mode Manual Marks Grid modal
  const [paperGridQuiz, setPaperGridQuiz] = useState<Quiz | null>(null);
  const [paperScores, setPaperScores] = useState<Record<string, number>>({});
  const [savingGrid, setSavingGrid] = useState(false);

  // Student Practice Quiz state
  const [practiceQuiz, setPracticeQuiz] = useState<DraftQuestion[] | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<number, string>>({});
  const [practiceSubmitted, setPracticeSubmitted] = useState(false);

  useEffect(() => {
    if (!timerRunning || slideTimer <= 0) return;
    const id = setInterval(() => setSlideTimer((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerRunning, slideTimer]);

  if (!state) return <AppShell><div /></AppShell>;

  const user = state.currentUser;
  const isTeacher = user.role === "teacher" || user.role === "admin";
  const classroom = state.classrooms[0];
  const lectures = state.materials.filter((m) => m.type === "lecture");

  function toggleLecture(id: string) {
    setSelectedLectures((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleType(type: QuestionType) {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((x) => x !== type) : [...prev, type]
    );
  }

  async function handleGenerate(isExitTicket = false) {
    setGenerating(true);
    try {
      const res = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: user.id,
          material_ids: selectedLectures.length > 0 ? selectedLectures : lectures.map((l) => l.id),
          count: isExitTicket ? 3 : qCount,
          difficulty,
          types: selectedTypes.length > 0 ? selectedTypes : ["mcq", "short"],
          language: quizLang,
          custom_prompt: customPrompt,
          is_exit_ticket: isExitTicket,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      setDraftQuestions(data.questions);
      if (isExitTicket) {
        setDraftTitle(`Exit Ticket (${new Date().toLocaleDateString()})`);
        setDraftTimeLimit(5);
      }
      setTab("generate");
      notify(
        `Generated ${data.questions.length} grounded question(s) via ${data.meta.provider}. Review before publishing!`,
        "success"
      );
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to generate", "error");
    } finally {
      setGenerating(false);
    }
  }

  async function handlePublishQuiz() {
    if (draftQuestions.length === 0) return;
    setPublishing(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classroom_id: classroom.id,
          teacher_id: user.id,
          title: draftTitle,
          description: `Generated from ${selectedLectures.length} lecture(s) & reviewed by ${user.full_name}.`,
          material_ids: selectedLectures,
          time_limit_minutes: draftTimeLimit,
          anti_cheat_policy: draftPolicy,
          display_mode: draftDisplay,
          language: quizLang,
          questions: draftQuestions,
          save_questions_to_bank: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Publish failed");
      notify(`Published "${data.quiz.title}" (${data.quiz.total_marks} marks) to classroom!`, "success");
      setDraftQuestions([]);
      setTab("list");
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Publish failed", "error");
    } finally {
      setPublishing(false);
    }
  }

  async function regenerateSingleQuestion(idx: number, currentType: QuestionType) {
    try {
      const res = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: user.id,
          material_ids: selectedLectures.length > 0 ? selectedLectures : lectures.map((l) => l.id),
          count: 1,
          difficulty,
          types: [currentType],
          language: quizLang,
          custom_prompt: customPrompt || `Generate a fresh alternative question #${idx + 1}.`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.questions?.[0]) {
        setDraftQuestions((prev) => prev.map((item, i) => (i === idx ? data.questions[0] : item)));
        notify(`Regenerated Q${idx + 1} cleanly.`, "success");
      }
    } catch {
      notify("Could not regenerate question.", "error");
    }
  }

  async function saveSingleToBank(q: DraftQuestion) {
    const res = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_to_bank",
        classroom_id: classroom.id,
        teacher_id: user.id,
        language: quizLang,
        question: q,
      }),
    });
    if (res.ok) {
      notify("Saved question to reusable Question Bank!", "success");
      await refreshState();
    }
  }

  async function handleSavePaperGrid() {
    if (!paperGridQuiz) return;
    setSavingGrid(true);
    try {
      const entries = Object.entries(paperScores).map(([student_id, score]) => ({
        student_id,
        score: Number(score),
      }));
      const res = await fetch("/api/grading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "paper_marks_batch",
          teacher_id: user.id,
          quiz_id: paperGridQuiz.id,
          entries,
        }),
      });
      if (!res.ok) throw new Error("Failed to save marks");
      notify(`Saved paper marks for ${entries.length} student(s) with audit trail!`, "success");
      setPaperGridQuiz(null);
      await refreshState();
    } finally {
      setSavingGrid(false);
    }
  }

  async function handleStudentPractice() {
    setGenerating(true);
    setPracticeSubmitted(false);
    setPracticeAnswers({});
    try {
      const res = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teacher_id: classroom.teacher_id,
          material_ids: lectures.map((l) => l.id),
          count: 3,
          difficulty: "mixed",
          types: ["mcq", "true_false"],
          language: "en",
          is_practice: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setPracticeQuiz(data.questions);
        notify("Ungraded Practice Quiz ready! Test yourself before the real exam.", "success");
      }
    } finally {
      setGenerating(false);
    }
  }

  const filteredBank = state.question_bank.filter(
    (q) =>
      q.question_text.toLowerCase().includes(bankQuery.toLowerCase()) ||
      q.topic_tag.toLowerCase().includes(bankQuery.toLowerCase()) ||
      q.difficulty.toLowerCase().includes(bankQuery.toLowerCase())
  );

  const enrolledStudents = state.profiles.filter((p) =>
    state.enrollments.some((e) => e.classroom_id === classroom.id && e.student_id === p.id)
  );

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Quizzes, Paper Mode & AI Generator
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              {isTeacher
                ? "Generate grounded questions from your lectures, review before publishing, run online with honest anti-cheat, or export DOCX exam papers & Projector slides."
                : "Take mobile-friendly quizzes with autosave & resume, or launch an ungraded Practice Quiz."}
            </p>
          </div>
          {isTeacher ? (
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleGenerate(true)}
                disabled={generating}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Zap className="h-4 w-4" /> {t.exitTicket}
              </button>
              <button
                onClick={() => setTab("generate")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Sparkles className="h-4 w-4" /> {t.generateQuiz}
              </button>
            </div>
          ) : (
            classroom.practice_mode_enabled && (
              <button
                onClick={handleStudentPractice}
                disabled={generating}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {generating ? "Building Practice Quiz..." : "Generate Ungraded Practice Quiz"}
              </button>
            )
          )}
        </div>

        {/* Teacher Tabs */}
        {isTeacher && (
          <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            {[
              { id: "list", label: `Published Quizzes (${state.quizzes.length})` },
              { id: "generate", label: `AI Quiz Studio ${draftQuestions.length ? `(${draftQuestions.length} Draft)` : ""}` },
              { id: "bank", label: `Question Bank (${state.question_bank.length})` },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${
                  tab === item.id
                    ? "bg-blue-900 text-white"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* STUDENT UNGRADED PRACTICE QUIZ DRAWER */}
        {!isTeacher && practiceQuiz && (
          <div className="rounded-2xl border-2 border-emerald-400 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-emerald-900 dark:text-emerald-300">
                Ungraded Practice Quiz (Does not affect gradebook)
              </h2>
              <button onClick={() => setPracticeQuiz(null)} className="text-xs text-slate-500 hover:underline">
                Close
              </button>
            </div>
            {practiceQuiz.map((q, idx) => (
              <div key={idx} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <p className="font-semibold text-sm">
                  P{idx + 1}. {q.question_text}
                </p>
                <div className="space-y-1.5">
                  {(q.options || ["True", "False"]).map((opt) => (
                    <label key={opt} className="flex items-center gap-2 text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                      <input
                        type="radio"
                        name={`practice-${idx}`}
                        checked={practiceAnswers[idx] === opt}
                        onChange={() => setPracticeAnswers((p) => ({ ...p, [idx]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
                {practiceSubmitted && (
                  <p
                    className={`text-xs font-semibold pt-1 ${
                      practiceAnswers[idx] === q.correct_answer ? "text-emerald-600" : "text-rose-600"
                    }`}
                  >
                    {practiceAnswers[idx] === q.correct_answer
                      ? `Correct! (${q.source_ref.documentTitle}, ${q.source_ref.pageRef})`
                      : `Correct Answer: ${q.correct_answer} — Source: ${q.source_ref.pageRef}`}
                  </p>
                )}
              </div>
            ))}
            {!practiceSubmitted && (
              <button
                onClick={() => setPracticeSubmitted(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Check Practice Answers
              </button>
            )}
          </div>
        )}

        {/* TAB 1: PUBLISHED QUIZZES */}
        {(tab === "list" || !isTeacher) && (
          <div className="grid gap-4">
            {state.quizzes.map((quiz) => {
              const attempts = state.quiz_attempts.filter((a) => a.quiz_id === quiz.id);
              const myAttempt = attempts.find((a) => a.student_id === user.id);

              return (
                <div
                  key={quiz.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            quiz.anti_cheat_policy === "strict"
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                              : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-sky-300"
                          }`}
                        >
                          {quiz.anti_cheat_policy} anti-cheat
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {quiz.time_limit_minutes} mins
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {quiz.questions.length} Qs · {quiz.total_marks} Marks · Lang: {quiz.language.toUpperCase()}
                        </span>
                      </div>
                      <h2 className="font-bold text-lg">{quiz.title}</h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                        {quiz.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isTeacher ? (
                        <>
                          {myAttempt && (
                            <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                              Last Score: {myAttempt.score}/{myAttempt.max_score}
                            </span>
                          )}
                          <Link
                            href={`/quizzes/${quiz.id}/take`}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold shadow-sm"
                          >
                            <Play className="h-4 w-4" />
                            {myAttempt ? "Retake Quiz" : "Start Quiz"}
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            href={`/quizzes/${quiz.id}/take`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-900 text-white text-xs font-semibold"
                          >
                            <Play className="h-3.5 w-3.5" /> Preview Player
                          </Link>
                          <button
                            onClick={() => {
                              setProjectorQuiz(quiz);
                              setSlideIdx(0);
                              setProjectorShowAnswer(false);
                              setSlideTimer(60);
                              setTimerRunning(false);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Presentation className="h-3.5 w-3.5" /> {t.projectorMode}
                          </button>
                          <a
                            href={`/api/quizzes/${quiz.id}/export`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <FileDown className="h-3.5 w-3.5" /> Exam DOCX
                          </a>
                          <a
                            href={`/api/quizzes/${quiz.id}/export?key=1`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <FileDown className="h-3.5 w-3.5" /> Answer Key DOCX
                          </a>
                          <button
                            onClick={() => {
                              const init: Record<string, number> = {};
                              enrolledStudents.forEach((s) => {
                                const existing = attempts.find((a) => a.student_id === s.id);
                                init[s.id] = existing?.score ?? 0;
                              });
                              setPaperScores(init);
                              setPaperGridQuiz(quiz);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                          >
                            <Grid className="h-3.5 w-3.5" /> Paper Marks Grid
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isTeacher && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500">
                      <span>{attempts.length} submission(s) recorded</span>
                      <span>
                        {attempts.filter((a) => a.status === "auto_submitted_integrity").length} integrity auto-submit(s)
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: AI QUIZ GENERATOR + MANDATORY REVIEW SCREEN */}
        {isTeacher && tab === "generate" && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Configuration Panel */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                1. Configure Grounded Quiz Generation
              </h2>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Select Source Lectures</label>
                <div className="space-y-1.5">
                  {lectures.map((lec) => (
                    <label
                      key={lec.id}
                      className="flex items-start gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <input
                        type="checkbox"
                        checked={selectedLectures.includes(lec.id)}
                        onChange={() => toggleLecture(lec.id)}
                        className="mt-0.5"
                      />
                      <span>
                        <strong className="block">{lec.title}</strong>
                        <span className="text-slate-500">{lec.file_name}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel | "mixed")}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  >
                    <option value="mixed">Mixed</option>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Questions Count</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={qCount}
                    onChange={(e) => setQCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Question Types</label>
                <div className="flex flex-wrap gap-2">
                  {(["mcq", "short", "long", "true_false"] as QuestionType[]).map((qt) => (
                    <button
                      key={qt}
                      type="button"
                      onClick={() => toggleType(qt)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                        selectedTypes.includes(qt)
                          ? "bg-blue-900 text-white border-blue-900"
                          : "border-slate-300 dark:border-slate-700"
                      }`}
                    >
                      {qt.replace("_", " / ").toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Quiz Language</label>
                <select
                  value={quizLang}
                  onChange={(e) => setQuizLang(e.target.value as LanguageCode)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                >
                  <option value="en">English</option>
                  <option value="ur">اردو (Urdu Script — RTL)</option>
                  <option value="roman_ur">Roman Urdu</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Optional Custom Instruction</label>
                <textarea
                  rows={2}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder='e.g., "Focus on AES-GCM nonce reuse and SQL injection parameterized queries"'
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-2.5 text-xs"
                />
              </div>

              <button
                onClick={() => handleGenerate(false)}
                disabled={generating}
                className="w-full py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {generating ? "Generating Grounded Questions..." : "Generate Questions for Review"}
              </button>
            </div>

            {/* Mandatory Teacher Review Panel */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-base">2. Teacher Review & Publish</h2>
                  <p className="text-xs text-slate-500">
                    Human-in-the-loop: AI never publishes automatically. Edit questions, verify source citations, then publish.
                  </p>
                </div>
              </div>

              {draftQuestions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2 text-slate-500">
                  <BookOpen className="h-8 w-8 mx-auto opacity-50" />
                  <p className="text-sm font-medium">No draft questions yet.</p>
                  <p className="text-xs">
                    Click &ldquo;Generate Questions for Review&rdquo; on the left or add questions from the Question Bank.
                  </p>
                </div>
              ) : (
                <>
                  {/* Quiz Publish Settings */}
                  <div className="grid sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold mb-1">Quiz Title</label>
                      <input
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Anti-Cheat Policy</label>
                      <select
                        value={draftPolicy}
                        onChange={(e) => setDraftPolicy(e.target.value as AntiCheatPolicy)}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      >
                        <option value="standard">Standard (Warn 1st, Auto-Submit 2nd)</option>
                        <option value="strict">Strict (Immediate Auto-Submit on 1st)</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Time (min)</label>
                        <input
                          type="number"
                          value={draftTimeLimit}
                          onChange={(e) => setDraftTimeLimit(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Layout</label>
                        <select
                          value={draftDisplay}
                          onChange={(e) => setDraftDisplay(e.target.value as "one_by_one" | "all_in_one")}
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                        >
                          <option value="one_by_one">1 / Screen</option>
                          <option value="all_in_one">All in One</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Editable Question Cards */}
                  <div className="space-y-3">
                    {draftQuestions.map((q, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-sky-300">
                              Q{idx + 1} · {q.type.toUpperCase()}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.difficulty}</span>
                            <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                              {q.topic_tag} · {q.bloom_level}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              max={50}
                              value={q.marks}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, marks: Number(e.target.value) } : item
                                  )
                                )
                              }
                              className="w-14 rounded border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 text-xs text-center"
                              title="Marks"
                            />
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const next = [...draftQuestions];
                                [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                setDraftQuestions(next);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draftQuestions.length - 1}
                              onClick={() => {
                                const next = [...draftQuestions];
                                [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                setDraftQuestions(next);
                              }}
                              className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => regenerateSingleQuestion(idx, q.type)}
                              title="Regenerate this question"
                              className="p-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => saveSingleToBank(q)}
                              title="Save to Question Bank"
                              className="p-1 text-blue-600 hover:text-blue-800 cursor-pointer"
                            >
                              <BookmarkPlus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDraftQuestions((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <textarea
                          rows={3}
                          value={q.question_text}
                          onChange={(e) =>
                            setDraftQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, question_text: e.target.value } : item
                              )
                            )
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent p-2 text-xs sm:text-sm font-medium"
                        />

                        {q.options && (
                          <ul className="pl-4 list-disc text-xs space-y-0.5 text-slate-600 dark:text-slate-400">
                            {q.options.map((o, oi) => (
                              <li key={oi} className={o === q.correct_answer ? "font-bold text-emerald-700 dark:text-emerald-400" : ""}>
                                {o}
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="text-[11px] bg-blue-50/70 dark:bg-blue-950/30 rounded-lg p-2.5 text-slate-700 dark:text-slate-300 space-y-1">
                          <p><strong>Model Answer:</strong> {q.model_answer}</p>
                          <p><strong>Rubric:</strong> {q.rubric}</p>
                          <p className="text-blue-800 dark:text-sky-300">
                            <strong>Grounded Source:</strong> {q.source_ref.documentTitle} ({q.source_ref.pageRef}) — &ldquo;{q.source_ref.snippet}&rdquo;
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={handlePublishQuiz}
                    disabled={publishing}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {publishing
                      ? "Publishing..."
                      : `Approve & Publish Quiz (${draftQuestions.reduce((s, q) => s + q.marks, 0)} Total Marks)`}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: REUSABLE QUESTION BANK */}
        {isTeacher && tab === "bank" && (
          <div className="space-y-4">
            <input
              value={bankQuery}
              onChange={(e) => setBankQuery(e.target.value)}
              placeholder="Search question bank by topic, difficulty, or keyword..."
              className="w-full max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            <div className="grid md:grid-cols-2 gap-4">
              {filteredBank.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-blue-800 dark:text-sky-400">
                      {q.topic_tag} · {q.difficulty} · {q.marks}m
                    </span>
                    <button
                      onClick={() => {
                        setDraftQuestions((prev) => [
                          ...prev,
                          {
                            question_text: q.question_text,
                            type: q.type,
                            options: q.options,
                            correct_answer: q.correct_answer,
                            model_answer: q.model_answer,
                            rubric: q.rubric,
                            marks: q.marks,
                            difficulty: q.difficulty,
                            topic_tag: q.topic_tag,
                            bloom_level: q.bloom_level,
                            source_ref: q.source_ref,
                          },
                        ]);
                        notify("Added question to Quiz Studio draft!", "success");
                      }}
                      className="text-xs font-semibold text-emerald-600 hover:underline cursor-pointer"
                    >
                      + Add to Draft
                    </button>
                  </div>
                  <p className="text-sm font-semibold">{q.question_text}</p>
                  <p className="text-[11px] text-slate-500">
                    Source: {q.source_ref.documentTitle} ({q.source_ref.pageRef})
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* FULL-SCREEN PROJECTOR MODE */}
      {projectorQuiz && (
        <div
          className={`fixed inset-0 z-50 flex flex-col justify-between p-6 sm:p-12 transition-colors ${
            projectorDark ? "bg-slate-950 text-white" : "bg-white text-slate-950"
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-sky-500">
                Projector Mode · {projectorQuiz.title}
              </p>
              <p className="text-sm opacity-75">
                Question {slideIdx + 1} of {projectorQuiz.questions.length} ·{" "}
                {projectorQuiz.questions[slideIdx]?.marks} Marks
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTimerRunning((r) => !r)}
                className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-sm font-mono font-bold"
              >
                {timerRunning ? "Pause" : "Start"} {slideTimer}s
              </button>
              <button
                onClick={() => setProjectorShowAnswer((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-current/25 text-xs font-semibold"
              >
                {projectorShowAnswer ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                {projectorShowAnswer ? "Hide Answer" : "Show Answer"}
              </button>
              <button
                onClick={() => setProjectorDark((d) => !d)}
                className="p-2 rounded-xl border border-current/25"
              >
                {projectorDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                onClick={() => window.print()}
                className="p-2 rounded-xl border border-current/25"
                title="Print Slide"
              >
                <Printer className="h-4 w-4" />
              </button>
              <button
                onClick={() => setProjectorQuiz(null)}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Exit
              </button>
            </div>
          </div>

          <div className="max-w-5xl mx-auto w-full space-y-8 my-auto">
            <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold leading-tight">
              Q{slideIdx + 1}. {projectorQuiz.questions[slideIdx]?.question_text}
            </h2>
            {projectorQuiz.questions[slideIdx]?.options && (
              <div className="grid sm:grid-cols-2 gap-4">
                {projectorQuiz.questions[slideIdx].options!.map((opt, idx) => (
                  <div
                    key={idx}
                    className={`p-5 rounded-2xl border-2 text-lg sm:text-xl font-medium ${
                      projectorShowAnswer && opt === projectorQuiz.questions[slideIdx].correct_answer
                        ? "border-emerald-500 bg-emerald-500/20"
                        : "border-current/15"
                    }`}
                  >
                    <span className="font-extrabold mr-3">{String.fromCharCode(65 + idx)})</span>
                    {opt}
                  </div>
                ))}
              </div>
            )}
            {projectorShowAnswer && (
              <div className="p-5 rounded-2xl bg-emerald-600/20 border border-emerald-500 text-base sm:text-lg">
                <strong>Model Answer:</strong> {projectorQuiz.questions[slideIdx]?.model_answer}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <button
              disabled={slideIdx === 0}
              onClick={() => {
                setSlideIdx((i) => Math.max(0, i - 1));
                setProjectorShowAnswer(false);
                setSlideTimer(60);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-current/25 disabled:opacity-30 font-semibold"
            >
              <ChevronLeft className="h-5 w-5" /> Previous
            </button>
            <span className="text-xs opacity-60">
              Source: {projectorQuiz.questions[slideIdx]?.source_ref.documentTitle} (
              {projectorQuiz.questions[slideIdx]?.source_ref.pageRef})
            </span>
            <button
              disabled={slideIdx === projectorQuiz.questions.length - 1}
              onClick={() => {
                setSlideIdx((i) => Math.min(projectorQuiz.questions.length - 1, i + 1));
                setProjectorShowAnswer(false);
                setSlideTimer(60);
              }}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white disabled:opacity-30 font-semibold"
            >
              Next <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* PAPER MODE FAST MANUAL MARKS GRID MODAL */}
      {paperGridQuiz && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Paper Mode Manual Marks Grid</h3>
                <p className="text-xs text-slate-500">
                  {paperGridQuiz.title} (Max {paperGridQuiz.total_marks} Marks) — Every change is recorded in the Audit Trail.
                </p>
              </div>
              <button onClick={() => setPaperGridQuiz(null)} className="text-xs text-slate-500">Close</button>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrolledStudents.map((stu) => (
                <div key={stu.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="text-xs">
                    <p className="font-bold">{stu.full_name}</p>
                    <p className="text-slate-500">{stu.roll_number}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={paperGridQuiz.total_marks}
                      step={0.5}
                      value={paperScores[stu.id] ?? 0}
                      onChange={(e) =>
                        setPaperScores((prev) => ({ ...prev, [stu.id]: Number(e.target.value) }))
                      }
                      className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1 text-sm font-bold text-center"
                    />
                    <span className="text-xs text-slate-500">/ {paperGridQuiz.total_marks}</span>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={handleSavePaperGrid}
              disabled={savingGrid}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
            >
              {savingGrid ? "Saving..." : "Save Paper Marks to Gradebook"}
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
