# ProofLearn — Proof of Learning Classroom & Assessment Platform

> **"AI can write the assignment. ProofLearn checks if the student understood it."**

Built for **AWS × IEEE HACKDAY (NUTECH Islamabad, 15th December 2026)** — Organized by AWS SBG NUTECH × IEEE Student Branch NUTECH.  
**Tracks:** Track 1 (AI & Intelligent Applications) · Track 3 (Education & Accessibility)  
**License:** [MIT License](./LICENSE)

---

## 1. Problem Statement

Across universities, colleges, and tuition academies in Pakistan (and globally), a broken AI loop has emerged:
1. Teachers use AI to create assignments, labs, and quizzes.
2. Students use AI to generate polished submissions.
3. Unreliable "AI detectors" produce false accusations and fail on paraphrased or translated text.
4. **Nobody learns, and instructors cannot verify whether a student genuinely understood what they submitted.**

## 2. Solution Overview

**ProofLearn** is a mobile-first, open-source classroom and assessment layer designed to **sit beside Moodle and Google Classroom** (not force a painful rip-and-replace). Its signature innovation is the **Proof-of-Learning Pipeline**:

- **Personalized Viva Checks (Written, Voice via Web Speech API + Adaptive Follow-Up, and Live In-Class Queue):** Every submitted assignment or code lab automatically generates 3–7 unique questions directly referencing *that student's own paragraphs or code functions*. Sharing answers across classmates becomes useless.
- **Understanding Score & Gap Flags:** Combines written assignment marks and verified Viva performance (configurable 50/50 weighting). When a student submits polished work (e.g., 92%) but cannot explain it in their Viva (e.g., 28%), ProofLearn surfaces a **Gap Flag** (*"Strong submission, weak understanding of own work"*) framed as a supportive conversation prompt — never an automatic accusation.
- **Lecture-Grounded AI Quiz Studio:** Upload PDF/DOCX/TXT/code materials -> automatic page/slide chunking -> generate MCQs, Short, Long, and True/False questions in **English, اردو (with full RTL layout), and Roman Urdu**, complete with verbatim page citations and a **mandatory Teacher Review Screen** before publishing.
- **Online Mobile Quiz + Honest Anti-Cheat:** One-handed phone UI, local autosave/resume on unstable networks, countdown timer, roll-number watermark, 3-second grace period for mobile notifications/calls, Standard/Strict tab-switch auto-submit with partial marking, and full integrity event logs — **with zero webcam or screen surveillance**.
- **Paper & Projector Modes:** 1-click export of formatted **DOCX Exam Papers** + separate **Answer Keys**, full-screen **Projector Mode** (light/dark, per-question timer, answer toggle), and a fast **Paper Marks Grid**.
- **In-House Similarity Engine (Zero Paid APIs):** Server-side text shingling + TF-IDF cosine similarity with side-by-side highlighted matching snippets, PLUS **code identifier/AST normalization** for coding labs that catches variable-renaming plagiarism.
- **Human-in-the-Loop Grading & Analytics:** AI grades open-ended answers with confidence scores and flags borderline responses; teachers override any mark with an **immutable Grade Audit Trail**, inspect the **Class Weakness Map**, and export **Moodle-compatible Gradebook CSVs**.

---

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript (strict) |
| **Styling & PWA** | Tailwind CSS v4, Lucide Icons, Installable PWA (`manifest.json`), Light/Dark mode, EN / اردو RTL / Roman Urdu |
| **Database & Security** | Zero-config persisted local DB for instant demo (`data/prooflearn.json`) + Production **Supabase PostgreSQL** SQL migrations with **Row Level Security (RLS)** on every table (`supabase/migrations/001_initial_schema.sql`) |
| **AI Wrapper** | Provider-agnostic `src/lib/ai/client.ts` defaulting to **Google Gemini API** (`gemini-2.5-flash`) with strict **Zod JSON validation**, automatic retry, **Prompt-Injection Defense**, token/cost telemetry (`ai_usage`), and a built-in grounded local NLP fallback so offline hackathon demos never fail |
| **Document Parsing & Export** | `mammoth` (DOCX extraction), pure-JS PDF extractor, code file extractor, `docx` (printable exam paper & answer key), `qrcode` (classroom join QR), Moodle CSV adapter |
| **Similarity Engine** | Custom in-house k-shingling + TF-IDF Cosine + Code Identifier Normalization (`src/lib/similarity/engine.ts`) |
| **Testing** | Vitest (`npm test`) covering schema validation, prompt-injection defense, anti-cheat state machine, similarity engine, and Understanding Score calculator |

---

## 4. Architecture

```mermaid
flowchart LR
  User["Teacher / Student (Mobile PWA or Desktop)"] --> UI["Next.js App Router UI (EN / Urdu RTL / Roman Urdu)"]
  UI --> API["Next.js Route Handlers (/api/*)"]
  API --> Guard["Prompt-Injection Guard + Rate Limit + RLS Scoping"]
  Guard --> AI["Provider-Agnostic AI Wrapper (Gemini API + Zod + Local Grounded NLP Fallback)"]
  Guard --> Sim["In-House Similarity Engine (Shingling + TF-IDF + Code AST Normalization)"]
  Guard --> Parser["Document Parser & Page Chunker (PDF / DOCX / Code)"]
  API --> DB["Persisted Store / Supabase Postgres + RLS"]
  API --> Export["DOCX Exam Paper + Answer Key + Moodle Gradebook CSV + LTI 1.3 Stub"]
```

---

## 5. Setup Instructions (Run in Under 60 Seconds)

### Prerequisites
- Node.js 20+ and npm

### Quick Start (Zero External Keys Required!)
```bash
# 1. Install dependencies
npm install

# 2. (Optional) Copy environment template and add your GEMINI_API_KEY
cp .env.example .env.local

# 3. Seed realistic NUTECH Cyber Security (CS-401) demo data
npm run seed

# 4. Run automated verification tests
npm test

# 5. Start the development server
npm run dev
```
Open **http://localhost:3000** and click **"Try Demo as Teacher"** or **"Try Demo as Student"**!

### Optional Production Supabase Setup
1. Create a Supabase project and run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) in the Supabase SQL Editor.
2. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `GEMINI_API_KEY` to `.env.local`.

---

## 6. Scripted 2-Minute Hackathon Live Demo Path

1. **Landing Page (15s):** Show the pitch (*"AI can write the assignment. ProofLearn checks if the student understood it."*), toggle **اردو (RTL)** briefly to prove native Pakistani localization, then click **Try Demo as Teacher**.
2. **Teacher Dashboard & AI Quiz Studio (30s):** Point out the live Gap Flag (Usman Farooq) and Tab-Switch Auto-Submit (Saadullah Shah). Go to **Quizzes → AI Quiz Studio**, select Lectures 1–2, generate grounded questions in seconds with exact page references, show the **Teacher Review Screen**, then open **Projector Mode** and **Download Exam DOCX**.
3. **Mobile Anti-Cheat Quiz Demo (25s):** Switch to **Student (Hamza)** via the 1-click sidebar switcher → open **Quiz 2 (Strict Mode)** → accept the no-webcam consent notice → answer Q1 → click **"Simulate 1.6s Phone Call (Grace)"** (logged safely as possible false positive) → click **"Simulate 6.5s Tab Switch"** (immediate auto-submit with partial marking & integrity log!).
4. **Signature Proof-of-Learning Viva & Gap Flag (35s):** Go to **Viva & Proof** as **Hamza** → switch to **Voice Viva** → demonstrate personalized questions quoting his exact paragraphs → submit and watch his Understanding Score compute live. Then switch back to **Teacher** → open **Usman Farooq (64-pt Gap Flag)** to show 92% Written vs 28% Viva + evidence quotes, click **Similarity Diff** on **Bilal Ahmed ↔ Danish Ali (84% highlighted overlap)**, and override a mark with the **Immutable Grade Audit Trail**.
5. **Weakness Map & Moodle CSV Export (15s):** Open **Analytics** to show the Class Weakness Map (SQL Injection & Password Hashing suggested for re-teach), then click **Export Moodle CSV** in Grading.

---

## 7. Known Limitations (Honest Disclosure)

- **LTI 1.3 & Google Classroom Sync:** Implemented as documented architecture stubs (`src/integrations/lti-stub.ts`, `src/integrations/google-classroom-stub.ts`). Working LMS interoperability today is provided via **Roster CSV Import** and **Moodle-Compatible Gradebook CSV Export**.
- **Scanned Handwritten Answer OCR:** Paper Mode provides DOCX Exam Paper export, Answer Keys, Projector Mode, and a Fast Manual Marks Grid; camera OCR of handwritten answer sheets is planned for Phase 2.
- **Browser Voice Viva:** Uses the standard browser Web Speech API (`SpeechRecognition`), which works best in Chrome/Edge; unsupported browsers automatically fall back cleanly to typed Viva responses.
- **Anti-Cheat Boundaries:** Browser visibility/focus detection is honestly presented as a deterrent, not an unbreakable lock. ProofLearn's true defense against AI cheating is the **personalized Viva check**.

---

## 8. Author, Contributions & Acknowledgements

- **Author:** **Akram Latif** ([@akramlatif](https://github.com/akramlatif)) — Full-stack architecture, AI Proof-of-Learning pipeline (Personalized Viva, Understanding Score, Gap Flags), in-house similarity engine, mobile anti-cheat quiz player, Paper/Projector mode, multilingual EN/Urdu RTL UI, and Supabase RLS migrations.
- **Event:** Built for **AWS × IEEE HACKDAY** (NUTECH Islamabad, 15th December 2026).
- **Major Open-Source Acknowledgements:** Next.js (MIT), React (MIT), Tailwind CSS (MIT), Zod (MIT), Lucide Icons (ISC), unpdf / PDF.js (MIT / Apache-2.0), Mammoth.js (BSD-2-Clause), docx (MIT), node-qrcode (MIT), Vitest (MIT), Plus Jakarta Sans, Source Serif 4 & Noto Sans Arabic fonts (OFL).

---

## 9. License

Released under the [MIT License](./LICENSE). Free to use, fork, and deploy across universities, colleges, and academies.
