import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db/store";
import {
  ALLOWED_EXTENSIONS,
  MAX_FILE_SIZE_BYTES,
  chunkMaterialText,
  extractTextFromFile,
  sanitizeFilename,
} from "@/lib/documents/parser";
import type { MaterialType, VivaMode } from "@/types/database";

export async function POST(req: NextRequest) {
  const db = getDb();
  const contentType = req.headers.get("content-type") || "";

  let classroomId = db.classrooms[0]?.id || "class-cs401-a";
  let type: MaterialType = "lecture";
  let title = "";
  let description = "";
  let fileName = "notes.txt";
  let fileType = "text/plain";
  let rawText = "";
  let dueAt: string | undefined;
  let totalMarks: number | undefined;
  let vivaMode: VivaMode = "written";
  let vivaWeight = 50;
  let gapThreshold = 40;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    classroomId = String(form.get("classroom_id") || classroomId);
    type = (String(form.get("type") || "lecture") as MaterialType);
    title = String(form.get("title") || "").trim();
    description = String(form.get("description") || "").trim();
    dueAt = form.get("due_at") ? String(form.get("due_at")) : undefined;
    totalMarks = form.get("total_marks") ? Number(form.get("total_marks")) : undefined;
    vivaMode = (String(form.get("viva_mode") || "written") as VivaMode);
    vivaWeight = form.get("viva_weight") ? Number(form.get("viva_weight")) : 50;
    gapThreshold = form.get("gap_threshold") ? Number(form.get("gap_threshold")) : 40;

    const pastedText = String(form.get("raw_text") || "").trim();
    const file = form.get("file");

    if (file && file instanceof File && file.size > 0) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json({ error: "File exceeds 10 MB server limit." }, { status: 400 });
      }
      const safeName = sanitizeFilename(file.name);
      const ext = safeName.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        return NextResponse.json({ error: `Unsupported file type .${ext}` }, { status: 400 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const extracted = await extractTextFromFile(safeName, buf);
      fileName = safeName;
      fileType = file.type || "application/octet-stream";
      rawText = pastedText ? `${pastedText}\n\n${extracted.text}` : extracted.text;
    } else {
      rawText = pastedText;
      fileName = sanitizeFilename(`${title || "material"}.txt`);
    }
  } else {
    const body = await req.json();
    classroomId = String(body.classroom_id || classroomId);
    type = (body.type as MaterialType) || "lecture";
    title = String(body.title || "").trim();
    description = String(body.description || "").trim();
    fileName = sanitizeFilename(String(body.file_name || `${title || "material"}.txt`));
    fileType = String(body.file_type || "text/plain");
    rawText = String(body.raw_text || "").trim();
    dueAt = body.due_at || undefined;
    totalMarks = body.total_marks ? Number(body.total_marks) : undefined;
    vivaMode = (body.viva_mode as VivaMode) || "written";
    vivaWeight = body.viva_weight ?? 50;
    gapThreshold = body.gap_threshold ?? 40;
  }

  if (!title || !rawText) {
    return NextResponse.json(
      { error: "Title and lecture/assignment content (file or text) are required." },
      { status: 400 }
    );
  }

  const materialId = `mat-${Date.now()}`;
  const material = {
    id: materialId,
    classroom_id: classroomId,
    type,
    title,
    description,
    file_name: fileName,
    file_type: fileType,
    raw_text: rawText,
    due_at: dueAt,
    total_marks: type === "lecture" ? undefined : totalMarks || 100,
    late_policy: type === "lecture" ? undefined : ("allow_flagged" as const),
    viva_mode: type === "lecture" ? undefined : vivaMode,
    viva_weight: type === "lecture" ? undefined : vivaWeight,
    gap_threshold: type === "lecture" ? undefined : gapThreshold,
    created_at: new Date().toISOString(),
  };

  const chunks = chunkMaterialText(materialId, rawText);
  db.materials.unshift(material);
  db.material_chunks.push(...chunks);

  // Notify enrolled students
  const enrolled = db.enrollments.filter((e) => e.classroom_id === classroomId);
  for (const enr of enrolled) {
    db.notifications.unshift({
      id: `notif-${Date.now()}-${enr.student_id}`,
      user_id: enr.student_id,
      classroom_id: classroomId,
      type: "material",
      title: `New ${type.toUpperCase()}: ${title}`,
      message: `${chunks.length} section(s) indexed and ready in your classroom stream.`,
      link: "/classroom",
      read: false,
      created_at: new Date().toISOString(),
    });
  }

  saveDb(db);
  return NextResponse.json({ ok: true, material, chunksCount: chunks.length });
}
