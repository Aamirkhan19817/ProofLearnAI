/**
 * Google Classroom API Integration Adapter (Documented Architecture Stub)
 *
 * Enables teachers who already run courses in Google Classroom to import their
 * class roster and assignments into ProofLearn for personalized Viva checks and
 * Understanding Score verification.
 *
 * Required Google OAuth2 Scopes for Production:
 *  - https://www.googleapis.com/auth/classroom.courses.readonly
 *  - https://www.googleapis.com/auth/classroom.rosters.readonly
 *  - https://www.googleapis.com/auth/classroom.coursework.students
 */

export const GOOGLE_CLASSROOM_ADAPTER_STATUS = {
  provider: "Google Classroom REST API v1",
  mode: "documented_stub" as const,
  requiredScopes: [
    "classroom.courses.readonly",
    "classroom.rosters.readonly",
    "classroom.coursework.students",
  ],
  alternativeWorkingToday: "CSV Roster Import & Moodle-Compatible Gradebook CSV Export",
};

export async function syncGoogleClassroomCourse(courseId: string): Promise<{
  status: "stub_ready";
  courseId: string;
  message: string;
}> {
  return {
    status: "stub_ready",
    courseId,
    message:
      "Google Classroom OAuth sync stub ready. Connect a Google Cloud OAuth2 client with Classroom scopes to enable 1-click live import.",
  };
}
