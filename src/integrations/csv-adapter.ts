import type { ProofLearnDatabase } from "@/types/database";

export interface ImportedStudentRow {
  full_name: string;
  email: string;
  roll_number: string;
  department?: string;
}

/**
 * Parse a student roster CSV (columns: name/full_name, email, roll_number, department).
 * Works alongside Moodle, Google Classroom, or Pakistani university ERP spreadsheets.
 */
export function parseRosterCsv(csvContent: string): ImportedStudentRow[] {
  const lines = csvContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const headerCells = lines[0].split(",").map((c) => c.trim().toLowerCase().replace(/^"|"$/g, ""));
  const hasHeader = headerCells.some((h) => h.includes("email") || h.includes("name") || h.includes("roll"));
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const nameIdx = hasHeader ? Math.max(0, headerCells.findIndex((h) => h.includes("name"))) : 0;
  const emailIdx = hasHeader ? Math.max(1, headerCells.findIndex((h) => h.includes("email"))) : 1;
  const rollIdx = hasHeader ? headerCells.findIndex((h) => h.includes("roll") || h.includes("id")) : 2;
  const deptIdx = hasHeader ? headerCells.findIndex((h) => h.includes("dept") || h.includes("department")) : 3;

  const rows: ImportedStudentRow[] = [];
  for (const line of dataLines) {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const fullName = cols[nameIdx] || "";
    const email = cols[emailIdx] || "";
    if (!fullName || !email.includes("@")) continue;
    rows.push({
      full_name: fullName,
      email: email.toLowerCase(),
      roll_number: (rollIdx >= 0 ? cols[rollIdx] : "") || `STU-${Math.floor(1000 + Math.random() * 9000)}`,
      department: (deptIdx >= 0 ? cols[deptIdx] : "") || "Computer Science",
    });
  }
  return rows;
}

function escapeCsvCell(val: string | number | undefined): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates a Moodle-compatible Gradebook CSV export containing Quiz marks,
 * Assignment marks, Viva Understanding Score, Combined Score, and Gap Flag status.
 */
export function exportMoodleGradebookCsv(db: ProofLearnDatabase, classroomId: string): string {
  const enrolledIds = new Set(
    db.enrollments.filter((e) => e.classroom_id === classroomId).map((e) => e.student_id)
  );
  const students = db.profiles.filter((p) => enrolledIds.has(p.id));
  const classQuizzes = db.quizzes.filter((q) => q.classroom_id === classroomId && !q.is_practice);

  const headers = [
    "ID number",
    "First name",
    "Surname",
    "Email address",
    ...classQuizzes.map((q) => `Quiz: ${q.title} (Real)`),
    "Assignment 1 Written (%)",
    "Assignment 1 Viva (%)",
    "Understanding Score (%)",
    "Understanding Gap Flag",
    "Integrity Violations",
  ];

  const rows = students.map((student) => {
    const [first, ...rest] = student.full_name.split(" ");
    const surname = rest.join(" ") || "-";

    const quizCols = classQuizzes.map((q) => {
      const att = db.quiz_attempts.find((a) => a.quiz_id === q.id && a.student_id === student.id);
      return att ? `${att.score}/${att.max_score}` : "-";
    });

    const und = db.understanding_scores.find(
      (u) => u.classroom_id === classroomId && u.student_id === student.id
    );
    const violations = db.quiz_attempts
      .filter((a) => a.student_id === student.id)
      .reduce((sum, a) => sum + a.violation_count, 0);

    return [
      student.roll_number ?? student.id,
      first,
      surname,
      student.email,
      ...quizCols,
      und ? und.assignment_score_pct : "-",
      und ? und.viva_score_pct : "-",
      und ? und.combined_score_pct : "-",
      und?.gap_flagged ? "FLAGGED_FOR_REVIEW" : "OK",
      violations,
    ];
  });

  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(",")).join("\n");
}
