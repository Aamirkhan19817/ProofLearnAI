import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getDb, recordAiUsage } from "@/lib/db/store";
import {
  generateAssignmentRubric,
  generateLectureSummary,
  generateQuizFromLectures,
} from "@/lib/ai/client";
import type { DifficultyLevel, LanguageCode, QuestionType } from "@/types/database";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const teacherId = String(body.teacher_id || "user-teacher-1");

  if (!checkRateLimit(`ai:${teacherId}`, 30, 60_000)) {
    return NextResponse.json(
      { error: "AI rate limit reached. Please wait a minute before generating again." },
      { status: 429 }
    );
  }

  const db = getDb();

  // Lecture Summary Generator
  if (body.mode === "lecture_summary") {
    const mat = db.materials.find((m) => m.id === body.material_id);
    if (!mat) return NextResponse.json({ error: "Lecture not found" }, { status: 404 });
    const chunks = db.material_chunks.filter((c) => c.material_id === mat.id);
    const res = await generateLectureSummary(mat.title, chunks);
    recordAiUsage({
      teacher_id: teacherId,
      endpoint: "lectureSummary",
      model: res.meta.model,
      provider: res.meta.provider,
      prompt_tokens: res.meta.promptTokens,
      completion_tokens: res.meta.completionTokens,
      estimated_cost_usd: res.meta.estimatedCostUsd,
      latency_ms: res.meta.latencyMs,
      fallback_used: res.meta.fallbackUsed,
    });
    return NextResponse.json({ ok: true, summary: res.data, meta: res.meta });
  }

  // Rubric Generator
  if (body.mode === "rubric") {
    const res = await generateAssignmentRubric(
      String(body.title || "Course Assignment"),
      String(body.description || "Assess conceptual mastery and practical implementation."),
      Number(body.total_marks || 100)
    );
    recordAiUsage({
      teacher_id: teacherId,
      endpoint: "rubricGenerator",
      model: res.meta.model,
      provider: res.meta.provider,
      prompt_tokens: res.meta.promptTokens,
      completion_tokens: res.meta.completionTokens,
      estimated_cost_usd: res.meta.estimatedCostUsd,
      latency_ms: res.meta.latencyMs,
      fallback_used: res.meta.fallbackUsed,
    });
    return NextResponse.json({ ok: true, rubric: res.data, meta: res.meta });
  }

  // Quiz / Exit Ticket / Practice Quiz Generator
  const materialIds: string[] = Array.isArray(body.material_ids) && body.material_ids.length > 0
    ? body.material_ids
    : db.materials.filter((m) => m.type === "lecture").map((m) => m.id);

  const selectedMaterials = db.materials.filter((m) => materialIds.includes(m.id));
  const titleMap = new Map(selectedMaterials.map((m) => [m.id, m.title]));
  const chunks = db.material_chunks
    .filter((c) => materialIds.includes(c.material_id))
    .map((c) => ({ ...c, documentTitle: titleMap.get(c.material_id) || "Lecture" }));

  const isExitTicket = Boolean(body.is_exit_ticket);
  const count = isExitTicket ? 3 : Math.min(15, Math.max(1, Number(body.count || 5)));
  const difficulty: DifficultyLevel | "mixed" = body.difficulty || "mixed";
  const types: QuestionType[] = isExitTicket
    ? ["mcq", "true_false", "short"]
    : Array.isArray(body.types) && body.types.length > 0
    ? body.types
    : ["mcq", "short"];
  const language: LanguageCode = body.language || "en";

  const result = await generateQuizFromLectures({
    chunks,
    count,
    difficulty,
    types,
    language,
    customPrompt: body.custom_prompt,
  });

  const usage = recordAiUsage({
    teacher_id: teacherId,
    endpoint: isExitTicket ? "exitTicket" : body.is_practice ? "practiceQuiz" : "generateQuiz",
    model: result.meta.model,
    provider: result.meta.provider,
    prompt_tokens: result.meta.promptTokens,
    completion_tokens: result.meta.completionTokens,
    estimated_cost_usd: result.meta.estimatedCostUsd,
    latency_ms: result.meta.latencyMs,
    fallback_used: result.meta.fallbackUsed,
  });

  return NextResponse.json({
    ok: true,
    questions: result.data.questions,
    meta: result.meta,
    usage,
  });
}
