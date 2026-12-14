"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  BookOpen,
  Calendar,
  FileText,
  Upload,
  Users,
  QrCode,
  Copy,
  Sparkles,
  Code2,
  ClipboardList,
  CheckCircle2,
  Plus,
  Send,
  Mic,
  History,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useApp } from "@/components/AppProvider";
import type { LectureSummaryOutput, RubricOutput } from "@/lib/ai/schemas";
import type { Material, MaterialType, VivaMode } from "@/types/database";

export default function ClassroomPage() {
  const { state, refreshState, notify } = useApp();
  const [activeTab, setActiveTab] = useState<"stream" | "calendar" | "roster" | "upload">("stream");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [showQrModal, setShowQrModal] = useState(false);

  // Upload material form (teacher)
  const [matType, setMatType] = useState<MaterialType>("lecture");
  const [matTitle, setMatTitle] = useState("");
  const [matDesc, setMatDesc] = useState("");
  const [matText, setMatText] = useState("");
  const [matFile, setMatFile] = useState<File | null>(null);
  const [matDue, setMatDue] = useState("");
  const [matMarks, setMatMarks] = useState(100);
  const [matVivaMode, setMatVivaMode] = useState<VivaMode>("written");
  const [uploading, setUploading] = useState(false);

  // Roster CSV import / Create classroom / Join code
  const [csvText, setCsvText] = useState("Fatima Zahra,fatima.zahra@nutech.edu.pk,F23-CS-013,BS Cyber Security\nOmar Farooq,omar.farooq@nutech.edu.pk,F23-CS-014,BS Cyber Security");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [newClassName, setNewClassName] = useState("");
  const [newClassCode, setNewClassCode] = useState("CS-405");
  const [showCreateClass, setShowCreateClass] = useState(false);

  // Lecture summary & Rubric modal outputs
  const [summaryData, setSummaryData] = useState<{ title: string; data: LectureSummaryOutput } | null>(null);
  const [rubricData, setRubricData] = useState<RubricOutput | null>(null);
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);

  // Student submission modal
  const [submitTarget, setSubmitTarget] = useState<Material | null>(null);
  const [subText, setSubText] = useState("");
  const [subFile, setSubFile] = useState<File | null>(null);
  const [submittingWork, setSubmittingWork] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<string>("");

  const classroom =
    state?.classrooms.find((c) => c.id === selectedClassId) || state?.classrooms[0];

  // Auto-populate join code if student arrived via QR / invite link (?join=CODE)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const joinParam = params.get("join");
    if (joinParam) setJoinCodeInput(joinParam);
  }, []);

  useEffect(() => {
    if (!classroom) return;
    const inviteUrl = `${typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"}/classroom?join=${classroom.join_code}`;
    QRCode.toDataURL(inviteUrl, { width: 220, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [classroom]);

  if (!state || !classroom) {
    return (
      <AppShell>
        <div className="p-8 text-center text-sm text-slate-500">Loading classroom...</div>
      </AppShell>
    );
  }

  const user = state.currentUser;
  const isTeacher = user.role === "teacher" || user.role === "admin";
  const enrolledIds = new Set(
    state.enrollments.filter((e) => e.classroom_id === classroom.id).map((e) => e.student_id)
  );
  const roster = state.profiles.filter((p) => enrolledIds.has(p.id));
  const materials = state.materials.filter((m) => m.classroom_id === classroom.id);
  const deadlines = materials.filter((m) => m.due_at).sort((a, b) => (a.due_at! > b.due_at! ? 1 : -1));

  async function handleUploadMaterial(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    try {
      const form = new FormData();
      form.append("classroom_id", classroom!.id);
      form.append("type", matType);
      form.append("title", matTitle);
      form.append("description", matDesc);
      form.append("raw_text", matText);
      if (matFile) form.append("file", matFile);
      if (matDue) form.append("due_at", new Date(matDue).toISOString());
      form.append("total_marks", String(matMarks));
      form.append("viva_mode", matVivaMode);

      const res = await fetch("/api/materials", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      notify(`Uploaded "${matTitle}" and indexed ${data.chunksCount} page chunk(s)!`, "success");
      setMatTitle("");
      setMatDesc("");
      setMatText("");
      setMatFile(null);
      setActiveTab("stream");
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Upload failed", "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleLectureSummary(mat: Material) {
    setAiBusyId(mat.id);
    try {
      const res = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "lecture_summary", material_id: mat.id, teacher_id: user.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setSummaryData({ title: mat.title, data: data.summary });
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to summarize", "error");
    } finally {
      setAiBusyId(null);
    }
  }

  async function handleRubricGen(mat: Material) {
    setAiBusyId(mat.id);
    try {
      const res = await fetch("/api/quizzes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "rubric",
          title: mat.title,
          description: mat.description,
          total_marks: mat.total_marks || 100,
          teacher_id: user.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRubricData(data.rubric);
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to generate rubric", "error");
    } finally {
      setAiBusyId(null);
    }
  }

  async function handleSubmitAssignment(e: React.FormEvent) {
    e.preventDefault();
    if (!submitTarget) return;
    setSubmittingWork(true);
    try {
      const form = new FormData();
      form.append("material_id", submitTarget.id);
      form.append("student_id", user.id);
      form.append("text", subText);
      form.append("file_name", subFile?.name || `${user.roll_number || "student"}_${submitTarget.type}.${submitTarget.type === "lab" ? "py" : "txt"}`);
      if (subFile) form.append("file", subFile);

      const res = await fetch("/api/submissions", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Submission failed");

      notify(
        `Submitted v${data.submission.version}! Personalized ${data.vivaSession.questions.length}-question Viva is ready.`,
        "success"
      );
      setSubmitTarget(null);
      setSubText("");
      setSubFile(null);
      await refreshState();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Submission failed", "error");
    } finally {
      setSubmittingWork(false);
    }
  }

  async function handleImportCsv() {
    const res = await fetch("/api/classrooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "import_csv", classroom_id: classroom!.id, csv: csvText }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "CSV import failed", "error");
      return;
    }
    notify(`Imported ${data.importedCount} new student(s) from CSV!`, "success");
    await refreshState();
  }

  async function handleJoinCode(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/classrooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "join", join_code: joinCodeInput, student_id: user.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Invalid code", "error");
      return;
    }
    notify(`Joined ${data.classroom.name}!`, "success");
    setJoinCodeInput("");
    await refreshState();
  }

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/classrooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        teacher_id: user.id,
        name: newClassName,
        course_code: newClassCode,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Created classroom "${data.classroom.name}" (Code: ${data.classroom.join_code})`, "success");
      setShowCreateClass(false);
      setNewClassName("");
      await refreshState();
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Classroom Cover Banner */}
        <div
          className="rounded-3xl p-6 text-white shadow-lg relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${classroom.cover_color} 0%, #0f172a 100%)`,
          }}
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm">
                {classroom.course_code} · {classroom.semester} · Section {classroom.section}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold">{classroom.name}</h1>
              <p className="text-xs sm:text-sm text-blue-100 max-w-2xl">{classroom.description}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {state.classrooms.length > 1 && (
                <select
                  aria-label="Switch Classroom"
                  value={classroom.id}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white/15 text-white text-xs font-semibold border border-white/25 cursor-pointer"
                >
                  {state.classrooms.map((c) => (
                    <option key={c.id} value={c.id} className="text-slate-900">
                      {c.course_code}: {c.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(classroom.join_code);
                  notify(`Copied join code: ${classroom.join_code}`, "success");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold backdrop-blur-sm cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" /> Code: {classroom.join_code}
              </button>
              <button
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <QrCode className="h-4 w-4" /> Join QR
              </button>
              {isTeacher && (
                <button
                  onClick={() => setShowCreateClass(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-blue-950 text-xs font-bold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> New Class
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Classroom Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          {[
            { id: "stream", label: `Stream (${materials.length})`, icon: BookOpen },
            { id: "calendar", label: `Deadlines (${deadlines.length})`, icon: Calendar },
            ...(isTeacher
              ? [
                  { id: "upload", label: "Upload Material", icon: Upload },
                  { id: "roster", label: `Roster & CSV (${roster.length})`, icon: Users },
                ]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-blue-900 text-white shadow-sm"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-400"
                }`}
              >
                <Icon className="h-4 w-4" /> {tab.label}
              </button>
            );
          })}

          {!isTeacher && (
            <form onSubmit={handleJoinCode} className="ml-auto flex items-center gap-1.5">
              <input
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder="Join class code..."
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs w-36"
              />
              <button className="px-3 py-1.5 rounded-xl bg-blue-900 text-white text-xs font-semibold">
                Join
              </button>
            </form>
          )}
        </div>

        {/* TAB 1: STREAM */}
        {activeTab === "stream" && (
          <div className="space-y-4">
            {materials.map((mat) => {
              const chunks = state.material_chunks.filter((c) => c.material_id === mat.id);
              const mySub = state.submissions.find(
                (s) => s.material_id === mat.id && s.student_id === user.id
              );
              const subCount = state.submissions.filter((s) => s.material_id === mat.id).length;

              return (
                <div
                  key={mat.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                          mat.type === "lecture"
                            ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-sky-300"
                            : mat.type === "lab"
                            ? "bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        }`}
                      >
                        {mat.type === "lecture" ? (
                          <FileText className="h-5 w-5" />
                        ) : mat.type === "lab" ? (
                          <Code2 className="h-5 w-5" />
                        ) : (
                          <ClipboardList className="h-5 w-5" />
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {mat.type}
                          </span>
                          <span className="text-xs text-slate-500">{mat.file_name}</span>
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            {chunks.length} page chunk(s) indexed
                          </span>
                        </div>
                        <h3 className="font-bold text-base mt-1">{mat.title}</h3>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                          {mat.description}
                        </p>
                      </div>
                    </div>

                    {mat.due_at && (
                      <div className="text-xs sm:text-right shrink-0 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 rounded-xl">
                        <p className="font-bold text-slate-700 dark:text-slate-200">
                          Due {new Date(mat.due_at).toLocaleDateString()}
                        </p>
                        <p className="text-slate-500">
                          {mat.total_marks} marks · Viva {mat.viva_weight ?? 50}%
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Preview of indexed chunks */}
                  <details className="text-xs bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3">
                    <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-300">
                      Inspect Extracted Lecture/Brief Chunks ({chunks.length})
                    </summary>
                    <div className="mt-2.5 space-y-2">
                      {chunks.map((c) => (
                        <div key={c.id} className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                          <span className="font-bold text-blue-700 dark:text-sky-400">{c.page_ref}</span>
                          {c.topic_hint && <span className="ml-2 text-slate-500">· {c.topic_hint}</span>}
                          <p className="mt-1 text-slate-600 dark:text-slate-300 leading-relaxed">{c.content}</p>
                        </div>
                      ))}
                    </div>
                  </details>

                  {/* Action Bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {mat.type === "lecture" && isTeacher && (
                      <>
                        <button
                          onClick={() => handleLectureSummary(mat)}
                          disabled={aiBusyId === mat.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-sky-300 text-xs font-semibold hover:bg-blue-100 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {aiBusyId === mat.id ? "Summarizing..." : "AI Summary & Key Concepts"}
                        </button>
                        <Link
                          href="/quizzes"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-900 text-white text-xs font-semibold"
                        >
                          Generate Quiz / Exit Ticket →
                        </Link>
                      </>
                    )}

                    {mat.type !== "lecture" && isTeacher && (
                      <>
                        <Link
                          href="/viva"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                        >
                          <Mic className="h-3.5 w-3.5" /> View {subCount} Submissions & Viva
                        </Link>
                        <button
                          onClick={() => handleRubricGen(mat)}
                          disabled={aiBusyId === mat.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-blue-400 cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {aiBusyId === mat.id ? "Building Rubric..." : "AI Rubric Generator"}
                        </button>
                      </>
                    )}

                    {mat.type !== "lecture" && !isTeacher && (
                      <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                        <div className="flex items-center gap-2 text-xs">
                          {mySub ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-semibold">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Submitted v{mySub.version} ({mySub.file_name})
                            </span>
                          ) : (
                            <span className="text-slate-500">Not submitted yet</span>
                          )}
                          {mySub && mySub.versions.length > 1 && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <History className="h-3.5 w-3.5" /> {mySub.versions.length} versions
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSubmitTarget(mat);
                              setSubText(mySub?.extracted_text || "");
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-900 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            {mySub ? "Resubmit (New Version)" : "Submit Work"}
                          </button>
                          {mySub && (
                            <Link
                              href="/viva"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                            >
                              <Mic className="h-3.5 w-3.5" /> Open My Viva
                            </Link>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: DEADLINES CALENDAR */}
        {activeTab === "calendar" && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-bold text-base">Upcoming Course Deadlines & Quiz Windows</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {deadlines.map((m) => (
                <div key={m.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-blue-700 dark:text-sky-400">{m.type}</span>
                    <span className="text-xs font-semibold text-rose-600">
                      Due {new Date(m.due_at!).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-bold text-sm">{m.title}</p>
                  <p className="text-xs text-slate-500">Total Marks: {m.total_marks} · Viva Mode: {m.viva_mode}</p>
                </div>
              ))}
              {state.quizzes.map((q) => (
                <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-emerald-600">Quiz</span>
                    <span className="text-xs text-slate-500">
                      Closes {q.end_at ? new Date(q.end_at).toLocaleDateString() : "Open"}
                    </span>
                  </div>
                  <p className="font-bold text-sm">{q.title}</p>
                  <p className="text-xs text-slate-500">
                    {q.questions.length} Qs · {q.time_limit_minutes} mins · {q.anti_cheat_policy.toUpperCase()} integrity
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: UPLOAD MATERIAL */}
        {activeTab === "upload" && isTeacher && (
          <form
            onSubmit={handleUploadMaterial}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-3xl"
          >
            <h2 className="font-bold text-lg">Upload Lecture, Assignment, or Code Lab</h2>
            <p className="text-xs text-slate-500">
              Supports PDF, DOCX, TXT, MD, or Python/JS/C++ code files. Text is automatically extracted and chunked with page references to ground AI quizzes and Viva checks.
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Material Type</label>
                <select
                  value={matType}
                  onChange={(e) => setMatType(e.target.value as MaterialType)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="lecture">Lecture Notes / Slides</option>
                  <option value="assignment">Written Assignment (with Viva)</option>
                  <option value="lab">Coding Lab (with Code AST Similarity + Viva)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Title</label>
                <input
                  required
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  placeholder="e.g., Lecture 4: Public Key Infrastructure (PKI)"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description / Instructions</label>
              <input
                value={matDesc}
                onChange={(e) => setMatDesc(e.target.value)}
                placeholder="Brief summary for students..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>

            {matType !== "lecture" && (
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Due Date</label>
                  <input
                    type="datetime-local"
                    value={matDue}
                    onChange={(e) => setMatDue(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Total Marks</label>
                  <input
                    type="number"
                    value={matMarks}
                    onChange={(e) => setMatMarks(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Viva Check Mode</label>
                  <select
                    value={matVivaMode}
                    onChange={(e) => setMatVivaMode(e.target.value as VivaMode)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  >
                    <option value="written">Written Viva (Timed + Anti-Cheat)</option>
                    <option value="voice">Voice Viva (Web Speech + Follow-up)</option>
                    <option value="live">Live Viva Queue (In-Class)</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1">Attach File (PDF, DOCX, TXT, PY — max 10MB)</label>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.py,.js,.ts,.cpp,.java"
                onChange={(e) => setMatFile(e.target.files?.[0] || null)}
                className="block w-full text-xs file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-blue-50 file:text-blue-900 file:font-semibold hover:file:bg-blue-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Or Paste Lecture Notes / Brief Text (use &ldquo;--- Page 1 ---&rdquo; for slide/page markers)
              </label>
              <textarea
                rows={6}
                value={matText}
                onChange={(e) => setMatText(e.target.value)}
                placeholder="--- Page 1 ---&#10;Public Key Infrastructure (PKI) binds public keys to verified identities using X.509 digital certificates issued by trusted Certificate Authorities..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-semibold text-sm cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              {uploading ? "Extracting & Indexing Chunks..." : "Publish & Index Material"}
            </button>
          </form>
        )}

        {/* TAB 4: ROSTER & CSV IMPORT */}
        {activeTab === "roster" && isTeacher && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-bold text-base">Enrolled Students ({roster.length})</h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {roster.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-200 text-xs font-bold flex items-center justify-center">
                        {s.avatar_initials}
                      </div>
                      <div>
                        <p className="font-semibold text-xs sm:text-sm">{s.full_name}</p>
                        <p className="text-[11px] text-slate-500">{s.email}</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-slate-500">{s.roll_number}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="font-bold text-base">Import Roster CSV (Moodle / ERP)</h2>
              <p className="text-xs text-slate-500">
                Paste rows formatted as <code>full_name,email,roll_number,department</code> to enroll students in bulk alongside your existing LMS.
              </p>
              <textarea
                rows={5}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-2.5 text-xs font-mono"
              />
              <button
                onClick={handleImportCsv}
                className="w-full py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
              >
                Import Students into {classroom.course_code}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* QR Code Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="font-bold text-lg">Join {classroom.course_code}</h3>
            {qrDataUrl && <img src={qrDataUrl} alt="Classroom QR Code" className="mx-auto rounded-xl border p-2 bg-white" />}
            <p className="text-2xl font-mono font-extrabold tracking-widest text-blue-900 dark:text-sky-400">
              {classroom.join_code}
            </p>
            <p className="text-xs text-slate-500">
              Students scan this QR or enter the code from any phone to join immediately.
            </p>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Lecture Summary Modal */}
      {summaryData && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">AI Summary: {summaryData.title}</h3>
              <button onClick={() => setSummaryData(null)} className="text-xs text-slate-500 hover:underline">Close</button>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">{summaryData.data.summary}</p>
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-sky-400">Key Concepts</h4>
              {summaryData.data.key_concepts.map((c, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 text-xs">
                  <span className="font-bold">{c.term}</span>{" "}
                  <span className="text-slate-500">({c.page_ref})</span>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{c.explanation}</p>
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600">Class Discussion Prompts</h4>
              <ul className="list-disc pl-5 text-xs space-y-1 text-slate-600 dark:text-slate-300">
                {summaryData.data.suggested_discussion_questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Rubric Modal */}
      {rubricData && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-3xl w-full max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">{rubricData.title} ({rubricData.total_marks} Marks)</h3>
              <button onClick={() => setRubricData(null)} className="text-xs text-slate-500 hover:underline">Close</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-left">
                    <th className="p-2.5 border dark:border-slate-700">Criterion</th>
                    <th className="p-2.5 border dark:border-slate-700">Marks</th>
                    <th className="p-2.5 border dark:border-slate-700">Excellent</th>
                    <th className="p-2.5 border dark:border-slate-700">Satisfactory</th>
                    <th className="p-2.5 border dark:border-slate-700">Needs Work</th>
                  </tr>
                </thead>
                <tbody>
                  {rubricData.criteria.map((c, i) => (
                    <tr key={i}>
                      <td className="p-2.5 border dark:border-slate-700 font-bold">{c.name}</td>
                      <td className="p-2.5 border dark:border-slate-700 font-bold">{c.weight_marks}</td>
                      <td className="p-2.5 border dark:border-slate-700">{c.excellent}</td>
                      <td className="p-2.5 border dark:border-slate-700">{c.satisfactory}</td>
                      <td className="p-2.5 border dark:border-slate-700">{c.needs_improvement}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Student Submission Modal */}
      {submitTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitAssignment}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-2xl w-full space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Submit: {submitTarget.title}</h3>
              <button type="button" onClick={() => setSubmitTarget(null)} className="text-xs text-slate-500">Close</button>
            </div>
            <p className="text-xs text-slate-500">
              Upon submission, ProofLearn saves version history, checks similarity server-side, and generates personalized Viva questions from your own work.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Upload File (PDF, DOCX, TXT, or .py/.js/.cpp code)
              </label>
              <input
                type="file"
                onChange={(e) => setSubFile(e.target.files?.[0] || null)}
                className="text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Or Write / Paste Your Submission / Code</label>
              <textarea
                rows={7}
                required={!subFile}
                value={subText}
                onChange={(e) => setSubText(e.target.value)}
                placeholder="Paste your assignment report or code here..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={submittingWork}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {submittingWork ? "Analyzing & Generating Personalized Viva..." : "Submit & Generate My Viva"}
            </button>
          </form>
        </div>
      )}

      {/* Create Classroom Modal */}
      {showCreateClass && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClass}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full space-y-4"
          >
            <h3 className="font-bold text-lg">Create New Classroom</h3>
            <div>
              <label className="block text-xs font-semibold mb-1">Course Name</label>
              <input
                required
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="e.g., Operating Systems - Section B"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Course Code</label>
              <input
                required
                value={newClassCode}
                onChange={(e) => setNewClassCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowCreateClass(false)} className="flex-1 py-2 rounded-xl border text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2 rounded-xl bg-blue-900 text-white text-xs font-semibold">
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
