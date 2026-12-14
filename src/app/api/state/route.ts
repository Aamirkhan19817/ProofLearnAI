import { NextRequest, NextResponse } from "next/server";
import { getDb, resetAndSeedDb, saveDb } from "@/lib/db/store";
import type { UserRole } from "@/types/database";

/**
 * GET /api/state?userId=...
 * Enforces Row-Level-Security-equivalent data scoping on the server:
 * - Students ONLY receive their own submissions, attempts, viva sessions, and understanding scores.
 * - Students NEVER receive similarity_reports or grade_audit_log.
 */
export async function GET(req: NextRequest) {
  const db = getDb();
  const userId = req.nextUrl.searchParams.get("userId") || "user-teacher-1";
  const currentUser = db.profiles.find((p) => p.id === userId) || db.profiles[0];

  if (currentUser.role === "student") {
    const myClassroomIds = new Set(
      db.enrollments.filter((e) => e.student_id === currentUser.id).map((e) => e.classroom_id)
    );
    return NextResponse.json({
      currentUser,
      demoAccounts: {
        teacher: db.profiles.find((p) => p.role === "teacher"),
        student: db.profiles.find((p) => p.id === "stu-02") || db.profiles.find((p) => p.role === "student"),
        flaggedStudent: db.profiles.find((p) => p.id === "stu-03"),
        admin: db.profiles.find((p) => p.role === "admin"),
      },
      profiles: db.profiles.filter(
        (p) => p.id === currentUser.id || p.role === "teacher"
      ),
      classrooms: db.classrooms.filter((c) => myClassroomIds.has(c.id)),
      enrollments: db.enrollments.filter((e) => e.student_id === currentUser.id),
      materials: db.materials.filter((m) => myClassroomIds.has(m.classroom_id)),
      material_chunks: db.material_chunks,
      submissions: db.submissions.filter((s) => s.student_id === currentUser.id),
      similarity_reports: [], // RLS: Teacher-only!
      question_bank: [],
      quizzes: db.quizzes.filter(
        (q) => myClassroomIds.has(q.classroom_id) && q.published
      ),
      quiz_attempts: db.quiz_attempts.filter((a) => a.student_id === currentUser.id),
      viva_sessions: db.viva_sessions.filter((v) => v.student_id === currentUser.id),
      understanding_scores: db.understanding_scores.filter((u) => u.student_id === currentUser.id),
      grade_audit_log: [], // RLS: Teacher-only!
      notifications: db.notifications.filter((n) => n.user_id === currentUser.id),
      ai_usage: [],
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  }

  return NextResponse.json({
    currentUser,
    demoAccounts: {
      teacher: db.profiles.find((p) => p.role === "teacher"),
      student: db.profiles.find((p) => p.id === "stu-02") || db.profiles.find((p) => p.role === "student"),
      flaggedStudent: db.profiles.find((p) => p.id === "stu-03"),
      admin: db.profiles.find((p) => p.role === "admin"),
    },
    ...db,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

/**
 * POST /api/state
 * Actions: reset_demo | signup | mark_notification_read
 */
export async function POST(req: NextRequest) {
  const body = await req.json();

  if (body.action === "reset_demo") {
    const db = resetAndSeedDb();
    return NextResponse.json({ ok: true, message: "Demo database reset to clean NUTECH state.", count: db.submissions.length });
  }

  if (body.action === "signup") {
    const db = getDb();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.full_name || "").trim();
    const role: UserRole = body.role === "teacher" || body.role === "admin" ? body.role : "student";

    if (!email || !fullName) {
      return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
    }

    const existing = db.profiles.find((p) => p.email === email);
    if (existing) {
      return NextResponse.json({ ok: true, profile: existing });
    }

    const initials = fullName
      .split(/\s+/)
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

    const newProfile = {
      id: `user-${Date.now()}`,
      email,
      full_name: fullName,
      role,
      roll_number: role === "student" ? String(body.roll_number || `F26-CS-${Math.floor(100 + Math.random() * 899)}`) : undefined,
      department: String(body.department || "Computer Science"),
      institution: String(body.institution || "NUTECH Islamabad"),
      approved: true, // Auto-approved in demo mode
      avatar_initials: initials || "PL",
      preferred_lang: "en" as const,
      created_at: new Date().toISOString(),
    };

    db.profiles.push(newProfile);
    if (role === "student" && db.classrooms[0]) {
      db.enrollments.push({
        id: `enr-${Date.now()}`,
        classroom_id: db.classrooms[0].id,
        student_id: newProfile.id,
        enrolled_at: new Date().toISOString(),
      });
    }
    saveDb(db);
    return NextResponse.json({ ok: true, profile: newProfile });
  }

  if (body.action === "mark_notification_read") {
    const db = getDb();
    const n = db.notifications.find((item) => item.id === body.notificationId);
    if (n) {
      n.read = true;
      saveDb(db);
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
