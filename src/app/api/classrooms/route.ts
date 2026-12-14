import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db/store";
import { parseRosterCsv } from "@/integrations/csv-adapter";

export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();

  if (body.action === "create") {
    const name = String(body.name || "").trim();
    const courseCode = String(body.course_code || "CS-101").trim().toUpperCase();
    if (!name) return NextResponse.json({ error: "Classroom name is required" }, { status: 400 });

    const joinCode = `${courseCode.replace(/[^A-Z0-9]/g, "").slice(0, 6)}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const classroom = {
      id: `class-${Date.now()}`,
      teacher_id: String(body.teacher_id || "user-teacher-1"),
      name,
      course_code: courseCode,
      semester: String(body.semester || "Fall 2026"),
      section: String(body.section || "A"),
      description: String(body.description || ""),
      cover_color: String(body.cover_color || "#1e3a8a"),
      join_code: joinCode,
      archived: false,
      practice_mode_enabled: true,
      data_retention_days: 365,
      created_at: new Date().toISOString(),
    };
    db.classrooms.unshift(classroom);
    saveDb(db);
    return NextResponse.json({ ok: true, classroom });
  }

  if (body.action === "join") {
    const code = String(body.join_code || "").trim().toUpperCase();
    const studentId = String(body.student_id || "");
    const classroom = db.classrooms.find((c) => c.join_code.toUpperCase() === code && !c.archived);
    if (!classroom) {
      return NextResponse.json({ error: `No active classroom found for code "${code}".` }, { status: 404 });
    }
    const already = db.enrollments.some(
      (e) => e.classroom_id === classroom.id && e.student_id === studentId
    );
    if (!already) {
      db.enrollments.push({
        id: `enr-${Date.now()}`,
        classroom_id: classroom.id,
        student_id: studentId,
        enrolled_at: new Date().toISOString(),
      });
      saveDb(db);
    }
    return NextResponse.json({ ok: true, classroom });
  }

  if (body.action === "import_csv") {
    const classroomId = String(body.classroom_id || db.classrooms[0]?.id);
    const csvContent = String(body.csv || "");
    const parsed = parseRosterCsv(csvContent);
    if (parsed.length === 0) {
      return NextResponse.json({ error: "No valid rows found. Format: full_name,email,roll_number" }, { status: 400 });
    }

    let added = 0;
    for (const row of parsed) {
      let profile = db.profiles.find((p) => p.email === row.email);
      if (!profile) {
        const initials = row.full_name
          .split(/\s+/)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
          .slice(0, 2);
        profile = {
          id: `stu-csv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          email: row.email,
          full_name: row.full_name,
          role: "student",
          roll_number: row.roll_number,
          department: row.department || "Computer Science",
          institution: "NUTECH Islamabad",
          approved: true,
          avatar_initials: initials || "ST",
          preferred_lang: "en",
          created_at: new Date().toISOString(),
        };
        db.profiles.push(profile);
      }
      const enrolled = db.enrollments.some(
        (e) => e.classroom_id === classroomId && e.student_id === profile!.id
      );
      if (!enrolled) {
        db.enrollments.push({
          id: `enr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          classroom_id: classroomId,
          student_id: profile.id,
          enrolled_at: new Date().toISOString(),
        });
        added++;
      }
    }
    saveDb(db);
    return NextResponse.json({ ok: true, importedCount: added, totalParsed: parsed.length });
  }

  if (body.action === "update_settings") {
    const classroom = db.classrooms.find((c) => c.id === body.classroom_id);
    if (!classroom) return NextResponse.json({ error: "Classroom not found" }, { status: 404 });
    if (typeof body.practice_mode_enabled === "boolean") {
      classroom.practice_mode_enabled = body.practice_mode_enabled;
    }
    if (typeof body.data_retention_days === "number") {
      classroom.data_retention_days = body.data_retention_days;
    }
    if (typeof body.archived === "boolean") {
      classroom.archived = body.archived;
    }
    saveDb(db);
    return NextResponse.json({ ok: true, classroom });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
