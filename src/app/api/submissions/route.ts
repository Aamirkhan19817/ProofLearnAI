import { NextRequest, NextResponse } from "next/server";
import { getDb, recordAiUsage, saveDb } from "@/lib/db/store";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  extractTextFromFile,
  isCodeFile,
  sanitizeFilename,
} from "@/lib/documents/parser";
import { runSimilarityAnalysis } from "@/lib/similarity/engine";
import { generatePersonalizedViva } from "@/lib/ai/client";
import type { Submission, VivaSession } from "@/types/database";

export async function POST(req: NextRequest) {
  const db = getDb();
  const contentType = req.headers.get("content-type") || "";

  let materialId = "";
  let studentId = "stu-02";
  let fileName = "submission.txt";
  let fileType = "text/plain";
  let extractedText = "";
  let isCode = false;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    materialId = String(form.get("material_id") || "");
    studentId = String(form.get("student_id") || "stu-02");
    const pasted = String(form.get("text") || "").trim();
    const file = form.get("file");

    if (file && file instanceof File && file.size > 0) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json({ error: "File exceeds 10 MB limit." }, { status: 400 });
      }
      const safeName = sanitizeFilename(file.name);
      const ext = safeName.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json({ error: `Unsupported file type .${ext}` }, { status: 400 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const res = await extractTextFromFile(safeName, buf);
      fileName = safeName;
      fileType = file.type || "text/plain";
      extractedText = pasted ? `${pasted}\n\n${res.text}` : res.text;
      isCode = res.isCode;
    } else {
      extractedText = pasted;
      fileName = sanitizeFilename(String(form.get("file_name") || "submission.txt"));
      isCode = isCodeFile(fileName);
    }
  } else {
    const body = await req.json();
    materialId = String(body.material_id || "");
    studentId = String(body.student_id || "stu-02");
    fileName = sanitizeFilename(String(body.file_name || "submission.txt"));
    extractedText = String(body.text || "").trim();
    isCode = Boolean(body.is_code) || isCodeFile(fileName);
  }

  const material = db.materials.find((m) => m.id === materialId);
  if (!material) {
    return NextResponse.json({ error: "Assignment or lab not found." }, { status: 404 });
  }
  if (!extractedText || extractedText.length < 20) {
    return NextResponse.json(
      { error: "Please upload a file or enter your submission text (at least 20 characters)." },
      { status: 400 }
    );
  }

  const isLate = material.due_at ? Date.now() > new Date(material.due_at).getTime() : false;
  const nowIso = new Date().toISOString();

  // Check for existing submission (resubmission keeps version history!)
  let submission = db.submissions.find(
    (s) => s.material_id === material.id && s.student_id === studentId
  );

  // Initial preliminary assignment score estimate (teacher can always edit)
  const wordCount = extractedText.split(/\s+/).filter(Boolean).length;
  const prelimPct = Math.min(94, Math.max(62, Math.round(62 + Math.min(32, wordCount / 4))));
  const prelimMarks = Math.round(((prelimPct / 100) * (material.total_marks ?? 100)) * 10) / 10;

  if (submission) {
    submission.version += 1;
    submission.file_name = fileName;
    submission.file_type = fileType;
    submission.extracted_text = extractedText;
    submission.is_code = isCode || material.type === "lab";
    submission.submitted_at = nowIso;
    submission.is_late = isLate;
    submission.status = "viva_pending";
    submission.assignment_marks = prelimMarks;
    submission.versions.unshift({
      id: `ver-${submission.id}-${submission.version}`,
      submission_id: submission.id,
      version: submission.version,
      file_name: fileName,
      extracted_text: extractedText,
      submitted_at: nowIso,
    });
  } else {
    const subId = `sub-${Date.now()}`;
    submission = {
      id: subId,
      material_id: material.id,
      classroom_id: material.classroom_id,
      student_id: studentId,
      version: 1,
      file_name: fileName,
      file_type: fileType,
      extracted_text: extractedText,
      is_code: isCode || material.type === "lab",
      submitted_at: nowIso,
      is_late: isLate,
      status: "viva_pending",
      assignment_marks: prelimMarks,
      max_marks: material.total_marks ?? 100,
      versions: [
        {
          id: `ver-${subId}-1`,
          submission_id: subId,
          version: 1,
          file_name: fileName,
          extracted_text: extractedText,
          submitted_at: nowIso,
        },
      ],
    };
    db.submissions.unshift(submission);
  }

  // 1. Run in-house Similarity Engine (server-side, no paid API, no student data sent to LLM)
  const profileMap = new Map(db.profiles.map((p) => [p.id, p]));
  const peerTargets = db.submissions
    .filter((other) => other.material_id === material.id && other.id !== submission!.id)
    .map((other) => ({
      id: other.id,
      label: `${profileMap.get(other.student_id)?.full_name ?? "Student"} (${other.file_name})`,
      studentName: profileMap.get(other.student_id)?.full_name,
      text: other.extracted_text,
      isSubmission: true,
    }));

  const lectureTargets = db.materials
    .filter((m) => m.classroom_id === material.classroom_id && m.type === "lecture")
    .map((m) => ({
      id: m.id,
      label: `Course Material: ${m.title}`,
      text: m.raw_text,
      isSubmission: false,
    }));

  const reportId = `sim-rep-${submission.id}`;
  const simResult = runSimilarityAnalysis(
    reportId,
    submission.extracted_text,
    [...peerTargets, ...lectureTargets],
    submission.is_code
  );

  db.similarity_reports = db.similarity_reports.filter((r) => r.submission_id !== submission!.id);
  db.similarity_reports.unshift({
    id: reportId,
    material_id: material.id,
    submission_id: submission.id,
    max_similarity: simResult.maxSimilarity,
    ai_likelihood_signal: simResult.aiLikelihood.signal,
    ai_likelihood_note: simResult.aiLikelihood.note,
    matches: simResult.matches,
    created_at: nowIso,
  });

  // 2. Auto-generate Personalized Viva Questions directly from THIS student's submission!
  const courseContext = db.materials
    .filter((m) => m.classroom_id === material.classroom_id && m.type === "lecture")
    .map((m) => `${m.title}: ${m.raw_text.slice(0, 700)}`)
    .join("\n\n");

  const vivaGen = await generatePersonalizedViva({
    submissionText: submission.extracted_text,
    isCode: submission.is_code,
    assignmentTitle: material.title,
    assignmentBrief: material.description,
    courseContext,
    count: 4,
    mode: material.viva_mode ?? "written",
  });

  const classroom = db.classrooms.find((c) => c.id === material.classroom_id);
  recordAiUsage({
    teacher_id: classroom?.teacher_id || "user-teacher-1",
    endpoint: "generateViva",
    model: vivaGen.meta.model,
    provider: vivaGen.meta.provider,
    prompt_tokens: vivaGen.meta.promptTokens,
    completion_tokens: vivaGen.meta.completionTokens,
    estimated_cost_usd: vivaGen.meta.estimatedCostUsd,
    latency_ms: vivaGen.meta.latencyMs,
    fallback_used: vivaGen.meta.fallbackUsed,
  });

  const sessId = `viva-${Date.now()}`;
  const vivaSession: VivaSession = {
    id: sessId,
    submission_id: submission.id,
    material_id: material.id,
    classroom_id: material.classroom_id,
    student_id: studentId,
    mode: material.viva_mode ?? "written",
    status: "ready",
    overall_score: 0,
    max_score: 100,
    confidence: 0,
    how_to_improve: "",
    anti_cheat_violations: 0,
    questions: vivaGen.data.questions.map((q, idx) => ({
      id: `${sessId}-q${idx + 1}`,
      session_id: sessId,
      order_index: idx,
      ...q,
    })),
    answers: [],
    integrity_events: [],
  };

  db.viva_sessions = db.viva_sessions.filter((v) => v.submission_id !== submission!.id);
  db.viva_sessions.unshift(vivaSession);

  saveDb(db);
  return NextResponse.json({
    ok: true,
    submission,
    vivaSession,
    similarityMax: simResult.maxSimilarity,
  });
}
