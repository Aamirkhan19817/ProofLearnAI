import { resetAndSeedDb } from "../lib/db/store";

const db = resetAndSeedDb();
console.log("ProofLearn NUTECH Demo Database seeded successfully!");
console.log(`- Profiles: ${db.profiles.length} (1 Teacher, 1 Admin, 12 Students)`);
console.log(`- Classrooms: ${db.classrooms.length} (${db.classrooms[0].course_code}: ${db.classrooms[0].name})`);
console.log(`- Materials: ${db.materials.length} (${db.material_chunks.length} indexed page chunks)`);
console.log(`- Submissions: ${db.submissions.length} | Similarity Reports: ${db.similarity_reports.length}`);
console.log(`- Quizzes: ${db.quizzes.length} | Attempts: ${db.quiz_attempts.length}`);
console.log(`- Viva Sessions: ${db.viva_sessions.length} | Understanding Scores: ${db.understanding_scores.length}`);
console.log(`- Gap Flagged Students: ${db.understanding_scores.filter((u) => u.gap_flagged).length}`);
