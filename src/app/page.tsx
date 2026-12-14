"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Mic,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  Smartphone,
  Globe,
  ArrowRight,
  Lock,
  Layers,
  GraduationCap,
  UserPlus,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import type { LanguageCode, UserRole } from "@/types/database";

export default function LandingPage() {
  const router = useRouter();
  const { lang, setLang, t, switchUser, refreshState, notify } = useApp();
  const [showSignup, setShowSignup] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [submitting, setSubmitting] = useState(false);

  function enterDemo(targetUserId: string, destination = "/dashboard") {
    switchUser(targetUserId);
    router.push(destination);
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "signup", full_name: fullName, email, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Signup failed");
      switchUser(data.profile.id);
      await refreshState();
      notify(`Welcome to ProofLearn, ${data.profile.full_name}!`, "success");
      router.push("/dashboard");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not create account", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] dark:bg-[#0d1117] text-stone-900 dark:text-slate-100">
      {/* Quiet Editorial Navbar */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 dark:border-slate-800 bg-[#faf9f6]/95 dark:bg-[#0d1117]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-slate-900 dark:bg-white flex items-center justify-center text-emerald-400 dark:text-slate-900">
              <ShieldCheck className="h-5 w-5 stroke-[2]" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-editorial font-bold text-xl tracking-tight text-stone-950 dark:text-white">
                {t.appName}
              </span>
              <span className="hidden sm:inline-block text-xs text-stone-500 dark:text-slate-400">
                AWS × IEEE HACKDAY · NUTECH
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs">
              <Globe className="h-3.5 w-3.5 text-stone-400" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as LanguageCode)}
                className="bg-transparent font-medium focus:outline-none cursor-pointer"
              >
                <option value="en" className="text-slate-900">English</option>
                <option value="ur" className="text-slate-900">اردو (RTL)</option>
                <option value="roman_ur" className="text-slate-900">Roman Urdu</option>
              </select>
            </div>
            <button
              onClick={() => setShowSignup(true)}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" /> Sign Up
            </button>
            <button
              onClick={() => enterDemo("user-teacher-1")}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white transition-colors cursor-pointer"
            >
              Open Workspace <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="py-12 sm:py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800 dark:text-emerald-400">
              {t.tagline} · Built for Moodle &amp; Google Classroom
            </p>

            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.35rem] font-bold tracking-tight leading-[1.1] text-stone-950 dark:text-white">
              {t.pitchHeadline}
            </h1>

            <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {t.pitchSub}
            </p>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => enterDemo("user-teacher-1", "/dashboard")}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <GraduationCap className="h-4 w-4" />
                {t.tryTeacher}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => enterDemo("stu-02", "/viva")}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                <Mic className="h-4 w-4" />
                {t.tryStudent}
              </button>
              <button
                onClick={() => enterDemo("stu-02", "/quizzes")}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-stone-500 font-medium text-sm transition-colors cursor-pointer"
              >
                <Smartphone className="h-4 w-4 text-stone-600 dark:text-slate-300" />
                Try Anti-Cheat Quiz
              </button>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 border-t border-stone-200/80 dark:border-slate-800 text-xs text-stone-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> NUTECH CS-401 sample course
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> English, اردو RTL &amp; Roman Urdu
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" /> Teacher always decides
              </span>
            </div>
          </div>

          {/* Right Column: Understated Professor's Understanding Ledger */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-[#161b22] shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-stone-200/80 dark:border-slate-800 flex items-center justify-between bg-stone-50/70 dark:bg-slate-900/60">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    Assignment 1 · Zero-Trust Architecture
                  </p>
                  <h2 className="font-editorial font-bold text-base text-stone-950 dark:text-white">
                    Understanding Ledger
                  </h2>
                </div>
                <span className="text-[11px] font-medium px-2.5 py-1 rounded-md border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-stone-600 dark:text-slate-300">
                  50% Written · 50% Viva
                </span>
              </div>

              <div className="divide-y divide-stone-200/80 dark:divide-slate-800">
                {/* Genuine Student Row */}
                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-stone-950 dark:text-white">Ayesha Siddiqui</p>
                      <p className="text-xs text-stone-500">F23-CS-001 · Verified understanding</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">89%</span>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <div className="flex justify-between text-stone-600 dark:text-slate-400 mb-1">
                        <span>Written Report</span>
                        <span className="font-semibold tabular-nums text-stone-900 dark:text-white">90%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-slate-800 dark:bg-slate-300 rounded-full" style={{ width: "90%" }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-stone-600 dark:text-slate-400 mb-1">
                        <span>Personalized Viva</span>
                        <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">88%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-emerald-600 rounded-full" style={{ width: "88%" }} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Gap Flagged Row */}
                <div className="p-5 space-y-3 bg-rose-50/35 dark:bg-rose-950/15">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-stone-950 dark:text-white">Usman Farooq</p>
                      <p className="text-xs text-rose-700 dark:text-rose-400 font-medium inline-flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5" /> 64-pt gap · Check-in suggested
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-bold tabular-nums text-rose-700 dark:text-rose-400">60%</span>
                    </div>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <div className="flex justify-between text-stone-600 dark:text-slate-400 mb-1">
                        <span>Written Report</span>
                        <span className="font-semibold tabular-nums text-stone-900 dark:text-white">92%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-slate-800 dark:bg-slate-300 rounded-full" style={{ width: "92%" }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-stone-600 dark:text-slate-400 mb-1">
                        <span>Personalized Viva</span>
                        <span className="font-semibold tabular-nums text-rose-700 dark:text-rose-400">28%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-rose-600 rounded-full" style={{ width: "28%" }} />
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-slate-300 leading-relaxed pt-1">
                    Could not explain SPIFFE/mTLS or PDP vs. PEP referenced in Paragraph 2. Flagged for a supportive 1-on-1 review rather than an automatic penalty.
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 bg-stone-50/70 dark:bg-slate-900/60 border-t border-stone-200/80 dark:border-slate-800">
                <button
                  onClick={() => enterDemo("user-teacher-1", "/viva")}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-950 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Open Live Viva &amp; Similarity Diff →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean 4-Step Editorial Feature Index */}
      <section className="py-14 px-4 sm:px-6 bg-white dark:bg-[#11161f] border-y border-stone-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-xl mb-10">
            <h2 className="font-editorial text-2xl sm:text-3xl font-bold text-stone-950 dark:text-white">
              How ProofLearn fits your real classroom
            </h2>
            <p className="text-sm text-stone-600 dark:text-slate-400 mt-2">
              Instead of guessing with unreliable AI detectors, verify comprehension directly from each student&apos;s submitted work.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: "01",
                icon: BookOpen,
                title: "Lecture-Cited Quizzes",
                desc: "Upload PDFs or DOCX notes. Generate page-cited quizzes with mandatory teacher review, DOCX papers, and Projector Mode.",
              },
              {
                step: "02",
                icon: Smartphone,
                title: "Honest Mobile Anti-Cheat",
                desc: "One-handed quiz UI with local autosave, 3-second phone notification grace period, and partial marking on tab-switch auto-submit.",
              },
              {
                step: "03",
                icon: Mic,
                title: "Submission-Specific Viva",
                desc: "Every report or code lab triggers unique written, voice, or in-class oral questions referencing that student's own paragraphs.",
              },
              {
                step: "04",
                icon: Layers,
                title: "Works Beside Moodle",
                desc: "Weighted Understanding Scores, Class Weakness Maps, immutable grade audit trails, and Moodle-compatible CSV export.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.step}
                  className="pt-4 border-t border-stone-200 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-stone-400">
                    <Icon className="h-5 w-5 text-stone-800 dark:text-slate-200 stroke-[1.75]" />
                    <span className="text-xs font-mono">{card.step}</span>
                  </div>
                  <h3 className="font-semibold text-base text-stone-950 dark:text-white">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-400 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 text-center text-xs text-stone-500 dark:text-slate-400 space-y-2">
        <p className="font-medium text-stone-700 dark:text-slate-300">
          ProofLearn · Open-Source (MIT License) · Built for AWS × IEEE HACKDAY (NUTECH Islamabad, 15 Dec 2026)
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link href="/privacy" className="hover:underline inline-flex items-center gap-1">
            <Lock className="h-3.5 w-3.5" /> Privacy, Consent &amp; AI Safety
          </Link>
          <button onClick={() => enterDemo("user-admin-1", "/dashboard")} className="hover:underline cursor-pointer">
            Admin Overview
          </button>
        </div>
      </footer>

      {/* Signup Modal */}
      {showSignup && (
        <div className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial font-bold text-lg">Create ProofLearn Account</h3>
              <button onClick={() => setShowSignup(false)} className="text-xs text-stone-500 hover:text-stone-800">
                Close
              </button>
            </div>
            <form onSubmit={handleSignup} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Fatima Noor"
                  className="w-full rounded-lg border border-stone-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">University Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="fatima.noor@nutech.edu.pk"
                  className="w-full rounded-lg border border-stone-300 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  <option value="student">Student</option>
                  <option value="teacher">Teacher / Instructor</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm cursor-pointer"
              >
                {submitting ? "Creating..." : "Create & Enter CS-401"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
