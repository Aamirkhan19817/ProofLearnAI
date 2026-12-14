import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from "docx";
import type { Classroom, Quiz } from "@/types/database";

/**
 * Generates a clean, printable university exam paper (.docx) or separate Answer Key (.docx).
 */
export async function buildQuizDocxBuffer(
  quiz: Quiz,
  classroom: Classroom,
  includeAnswerKey: boolean
): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      children: [
        new TextRun({
          text: `${classroom.course_code}: ${classroom.name}`,
          bold: true,
          size: 30,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: includeAnswerKey
            ? `${quiz.title} — OFFICIAL ANSWER KEY & RUBRIC`
            : `${quiz.title} — QUESTION PAPER`,
          bold: true,
          size: 24,
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 },
      children: [
        new TextRun({
          text: `Semester: ${classroom.semester} | Section: ${classroom.section} | Time Allowed: ${quiz.time_limit_minutes} mins | Total Marks: ${quiz.total_marks}`,
          size: 20,
        }),
      ],
    }),
  ];

  if (!includeAnswerKey) {
    children.push(
      new Paragraph({
        spacing: { after: 220 },
        children: [
          new TextRun({
            text: "Student Name: ______________________________   Roll No: ___________________",
            size: 20,
          }),
        ],
      }),
      new Paragraph({
        spacing: { after: 280 },
        children: [
          new TextRun({
            text: "Instructions: Attempt all questions clearly. Write concise, concept-focused answers.",
            italics: true,
            size: 20,
          }),
        ],
      })
    );
  }

  quiz.questions.forEach((q, idx) => {
    children.push(
      new Paragraph({
        spacing: { before: 200, after: 100 },
        children: [
          new TextRun({
            text: `Q${idx + 1}. [${q.marks} Marks | ${q.type.toUpperCase()} | ${q.topic_tag}] `,
            bold: true,
            size: 22,
          }),
          new TextRun({
            text: q.question_text,
            size: 22,
          }),
        ],
      })
    );

    if (q.options && q.options.length > 0) {
      q.options.forEach((opt, oIdx) => {
        const letter = String.fromCharCode(65 + oIdx);
        children.push(
          new Paragraph({
            indent: { left: 420 },
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: `${letter}) ${opt}`,
                size: 20,
              }),
            ],
          })
        );
      });
    } else if (!includeAnswerKey) {
      const blankLines = q.type === "long" ? 6 : 3;
      for (let l = 0; l < blankLines; l++) {
        children.push(
          new Paragraph({
            spacing: { after: 140 },
            children: [
              new TextRun({
                text: "________________________________________________________________________________",
                color: "94A3B8",
                size: 18,
              }),
            ],
          })
        );
      }
    }

    if (includeAnswerKey) {
      children.push(
        new Paragraph({
          indent: { left: 360 },
          spacing: { before: 60, after: 40 },
          children: [
            new TextRun({ text: "Correct / Model Answer: ", bold: true, size: 20 }),
            new TextRun({ text: q.model_answer || q.correct_answer, size: 20 }),
          ],
        }),
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 40 },
          children: [
            new TextRun({ text: "Rubric: ", bold: true, size: 19 }),
            new TextRun({ text: q.rubric, size: 19 }),
          ],
        }),
        new Paragraph({
          indent: { left: 360 },
          spacing: { after: 140 },
          children: [
            new TextRun({
              text: `Source: ${q.source_ref.documentTitle} (${q.source_ref.pageRef})`,
              italics: true,
              color: "475569",
              size: 18,
            }),
          ],
        })
      );
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Packer.toBuffer(doc);
}
