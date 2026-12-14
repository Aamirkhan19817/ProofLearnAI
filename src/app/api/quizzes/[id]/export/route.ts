import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db/store";
import { buildQuizDocxBuffer } from "@/lib/exports/paper-docx";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const quiz = db.quizzes.find((q) => q.id === id);
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found" }, { status: 404 });
  }
  const classroom = db.classrooms.find((c) => c.id === quiz.classroom_id) || db.classrooms[0];
  const includeAnswerKey = req.nextUrl.searchParams.get("key") === "1";

  const buffer = await buildQuizDocxBuffer(quiz, classroom, includeAnswerKey);
  const safeSlug = quiz.title.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);
  const fileName = includeAnswerKey
    ? `${safeSlug}_ANSWER_KEY.docx`
    : `${safeSlug}_EXAM_PAPER.docx`;

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
