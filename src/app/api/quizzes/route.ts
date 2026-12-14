import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db/store";
import type { Quiz, QuizQuestion } from "@/types/database";

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();

  if (body.action === "save_to_bank") {
    const q = body.question;
    if (!q?.question_text) return NextResponse.json({ error: "Invalid question" }, { status: 400 });
    const item = {
      id: `qb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      classroom_id: String(body.classroom_id || db.classrooms[0]?.id),
      teacher_id: String(body.teacher_id || "user-teacher-1"),
      question_text: q.question_text,
      type: q.type,
      options: q.options,
      correct_answer: q.correct_answer,
      model_answer: q.model_answer,
      rubric: q.rubric,
      marks: Number(q.marks || 2),
      difficulty: q.difficulty || "medium",
      topic_tag: q.topic_tag || "General",
      bloom_level: q.bloom_level || "Understand",
      source_ref: q.source_ref || {
        documentTitle: "Course Lecture",
        pageRef: "Page 1",
        snippet: "Course material reference",
      },
      language: body.language || "en",
      created_at: new Date().toISOString(),
    };
    db.question_bank.unshift(item);
    saveDb(db);
    return NextResponse.json({ ok: true, item });
  }

  // Publish reviewed quiz
  const quizId = `quiz-${Date.now()}`;
  const rawQuestions: Array<Partial<QuizQuestion>> = Array.isArray(body.questions) ? body.questions : [];
  if (rawQuestions.length === 0) {
    return NextResponse.json({ error: "Quiz must contain at least one reviewed question." }, { status: 400 });
  }

  const questions: QuizQuestion[] = rawQuestions.map((q, idx) => ({
    id: `${quizId}-q${idx + 1}`,
    quiz_id: quizId,
    order_index: idx,
    question_text: String(q.question_text || ""),
    type: q.type || "mcq",
    options: q.options,
    correct_answer: String(q.correct_answer || ""),
    model_answer: String(q.model_answer || q.correct_answer || ""),
    rubric: String(q.rubric || "Grade on conceptual accuracy."),
    marks: Number(q.marks || 2),
    difficulty: q.difficulty || "medium",
    topic_tag: String(q.topic_tag || "General"),
    bloom_level: q.bloom_level || "Understand",
    source_ref: q.source_ref || {
      documentTitle: "Lecture",
      pageRef: "Page 1",
      snippet: "Grounded in lecture notes.",
    },
  }));

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  const classroomId = String(body.classroom_id || db.classrooms[0]?.id);

  const quiz: Quiz = {
    id: quizId,
    classroom_id: classroomId,
    teacher_id: String(body.teacher_id || "user-teacher-1"),
    title: String(body.title || "Untitled Quiz"),
    description: String(body.description || ""),
    material_ids: Array.isArray(body.material_ids) ? body.material_ids : [],
    time_limit_minutes: Number(body.time_limit_minutes || 15),
    start_at: new Date().toISOString(),
    end_at: body.end_at || new Date(Date.now() + 3 * 86400_000).toISOString(),
    attempts_allowed: Number(body.attempts_allowed || 1),
    shuffle_questions: body.shuffle_questions !== false,
    shuffle_options: body.shuffle_options !== false,
    show_results_mode: body.show_results_mode || "immediate",
    anti_cheat_policy: body.anti_cheat_policy === "strict" ? "strict" : "standard",
    grace_period_seconds: Number(body.grace_period_seconds ?? 3),
    display_mode: body.display_mode === "all_in_one" ? "all_in_one" : "one_by_one",
    language: body.language || "en",
    total_marks: totalMarks,
    is_exit_ticket: Boolean(body.is_exit_ticket),
    is_practice: Boolean(body.is_practice),
    published: true,
    questions,
    created_at: new Date().toISOString(),
  };

  db.quizzes.unshift(quiz);

  // Also optionally save questions to Question Bank
  if (body.save_questions_to_bank) {
    for (const q of questions) {
      db.question_bank.unshift({
        id: `qb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        classroom_id: classroomId,
        teacher_id: quiz.teacher_id,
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
        language: quiz.language,
        created_at: new Date().toISOString(),
      });
    }
  }

  saveDb(db);
  return NextResponse.json({ ok: true, quiz });
}
