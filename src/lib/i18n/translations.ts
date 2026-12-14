import type { LanguageCode } from "@/types/database";

export interface TranslationStrings {
  appName: string;
  tagline: string;
  pitchHeadline: string;
  pitchSub: string;
  tryTeacher: string;
  tryStudent: string;
  navDashboard: string;
  navClassrooms: string;
  navQuizzes: string;
  navViva: string;
  navGrading: string;
  navAnalytics: string;
  navPrivacy: string;
  humanInLoopNotice: string;
  understandingScore: string;
  gapFlagTitle: string;
  startViva: string;
  takeQuiz: string;
  generateQuiz: string;
  uploadMaterial: string;
  practiceMode: string;
  exitTicket: string;
  exportGradebook: string;
  projectorMode: string;
  paperMode: string;
  languageLabel: string;
}

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: {
    appName: "ProofLearn",
    tagline: "Proof of Learning for the AI Era",
    pitchHeadline: "AI can write the assignment. ProofLearn checks if the student understood it.",
    pitchSub:
      "A mobile-first classroom & assessment layer for Pakistani universities, colleges, and academies — combining grounded AI quizzes, honest tab-switch deterrence, personalized Viva checks, and an Understanding Score.",
    tryTeacher: "Try Demo as Teacher",
    tryStudent: "Try Demo as Student",
    navDashboard: "Overview",
    navClassrooms: "Classroom",
    navQuizzes: "Quizzes",
    navViva: "Viva & Proof",
    navGrading: "Grading",
    navAnalytics: "Analytics",
    navPrivacy: "Privacy",
    humanInLoopNotice:
      "Human-in-the-loop: AI proposes grades and flags — the teacher always has the final say.",
    understandingScore: "Understanding Score",
    gapFlagTitle: "Strong submission, weak understanding of own work",
    startViva: "Start Personalized Viva",
    takeQuiz: "Take Quiz",
    generateQuiz: "AI Quiz Generator",
    uploadMaterial: "Upload Material",
    practiceMode: "Practice Mode",
    exitTicket: "1-Click Exit Ticket",
    exportGradebook: "Export Moodle CSV",
    projectorMode: "Projector Mode",
    paperMode: "Print / DOCX Paper",
    languageLabel: "Language",
  },
  ur: {
    appName: "پروف لرن",
    tagline: "مصنوعی ذہانت کے دور میں حقیقی سیکھنے کا ثبوت",
    pitchHeadline: "اے آئی اسائنمنٹ لکھ سکتا ہے۔ پروف لرن جانچتا ہے کہ آیا طالب علم نے اسے سمجھا بھی ہے۔",
    pitchSub:
      "پاکستانی یونیورسٹیوں، کالجوں اور اکیڈمیوں کے لیے موبائل فرسٹ کلاس روم پلیٹ فارم — لیکچر پر مبنی کوئز، ذاتی وائیوا چیک اور انڈرسٹینڈنگ اسکور کے ساتھ۔",
    tryTeacher: "استاد کے طور پر ڈیمو دیکھیں",
    tryStudent: "طالب علم کے طور پر ڈیمو دیکھیں",
    navDashboard: "جائزہ",
    navClassrooms: "کلاس روم",
    navQuizzes: "کوئزز",
    navViva: "وائیوا اور ثبوت",
    navGrading: "گریڈنگ",
    navAnalytics: "تجزیات",
    navPrivacy: "پرائیویسی",
    humanInLoopNotice:
      "استاد کا حتمی اختیار: اے آئی صرف تجویز دیتا ہے — آخری فیصلہ ہمیشہ استاد کا ہوتا ہے۔",
    understandingScore: "انڈرسٹینڈنگ اسکور",
    gapFlagTitle: "مضبوط اسائنمنٹ، لیکن اپنے کام کی کمزور سمجھ",
    startViva: "ذاتی وائیوا شروع کریں",
    takeQuiz: "کوئز دیں",
    generateQuiz: "اے آئی کوئز بنائیں",
    uploadMaterial: "مواد اپ لوڈ کریں",
    practiceMode: "پریکٹس موڈ",
    exitTicket: "ایگزٹ ٹکٹ بنائیں",
    exportGradebook: "موڈل سی ایس وی ایکسپورٹ",
    projectorMode: "پروجیکٹر موڈ",
    paperMode: "پیپر / ورڈ ڈاؤن لوڈ",
    languageLabel: "زبان",
  },
  roman_ur: {
    appName: "ProofLearn",
    tagline: "AI ke Daur mein Asal Seekhne ka Saboot",
    pitchHeadline: "AI assignment likh sakta hai. ProofLearn check karta hai ke student ne samjha bhi ya nahi.",
    pitchSub:
      "Pakistani universities, colleges aur academies ke liye mobile-first classroom platform — grounded AI quizzes, personalized Viva checks aur Understanding Score ke sath.",
    tryTeacher: "Teacher Demo Dekhein",
    tryStudent: "Student Demo Dekhein",
    navDashboard: "Dashboard",
    navClassrooms: "Classroom",
    navQuizzes: "Quizzes",
    navViva: "Viva & Proof",
    navGrading: "Grading",
    navAnalytics: "Analytics",
    navPrivacy: "Privacy",
    humanInLoopNotice:
      "Human-in-the-loop: AI sirf suggest karta hai — final faisla hamesha teacher ka hota hai.",
    understandingScore: "Understanding Score",
    gapFlagTitle: "Strong submission, lekin apne kaam ki weak understanding",
    startViva: "Apna Viva Shuru Karein",
    takeQuiz: "Quiz Shuru Karein",
    generateQuiz: "AI Quiz Banain",
    uploadMaterial: "Material Upload Karein",
    practiceMode: "Practice Mode",
    exitTicket: "1-Click Exit Ticket",
    exportGradebook: "Moodle CSV Export",
    projectorMode: "Projector Mode",
    paperMode: "Paper / DOCX Export",
    languageLabel: "Zaban",
  },
};

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === "ur";
}
