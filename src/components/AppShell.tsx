"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  BookOpen,
  FileCheck2,
  Mic,
  ClipboardCheck,
  BarChart3,
  Bell,
  Moon,
  Sun,
  Globe,
  RotateCcw,
  Lock,
  UserCheck,
  Type,
} from "lucide-react";
import { useApp } from "./AppProvider";
import type { LanguageCode } from "@/types/database";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    state,
    loading,
    lang,
    t,
    darkMode,
    fontSizeScale,
    switchUser,
    setLang,
    toggleDarkMode,
    toggleFontSize,
    refreshState,
    notify,
  } = useApp();

  const [showNotifs, setShowNotifs] = useState(false);
  const [resetting, setResetting] = useState(false);

  const user = state?.currentUser;
  const isTeacher = user?.role === "teacher" || user?.role === "admin";
  const unreadCount = state?.notifications.filter((n) => !n.read).length ?? 0;

  const navItems = [
    { href: "/dashboard", label: t.navDashboard, icon: LayoutDashboard },
    { href: "/classroom", label: t.navClassrooms, icon: BookOpen },
    { href: "/quizzes", label: t.navQuizzes, icon: FileCheck2 },
    { href: "/viva", label: t.navViva, icon: Mic, highlight: true },
    ...(isTeacher
      ? [{ href: "/grading", label: t.navGrading, icon: ClipboardCheck }]
      : []),
    { href: "/analytics", label: t.navAnalytics, icon: BarChart3 },
    { href: "/privacy", label: t.navPrivacy, icon: Lock },
  ];

  async function handleResetDemo() {
    setResetting(true);
    try {
      await fetch("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset_demo" }),
      });
      await refreshState();
      notify("Workspace restored to initial CS-401 state.", "success");
    } finally {
      setResetting(false);
    }
  }

  async function markRead(notificationId: string) {
    await fetch("/api/state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_notification_read", notificationId }),
    });
    refreshState();
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#faf9f6] dark:bg-[#0d1117] text-stone-900 dark:text-slate-100">
      {/* Desktop Sidebar — Warm Editorial Stone */}
      <aside className="no-print hidden md:flex md:w-64 flex-col border-r border-stone-200/90 dark:border-slate-800 bg-[#f4f2ed] dark:bg-[#11161f] shrink-0 sticky top-0 h-screen">
        <div className="px-5 py-4 border-b border-stone-200/80 dark:border-slate-800">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-lg bg-slate-900 dark:bg-white flex items-center justify-center text-emerald-400 dark:text-slate-900">
              <ShieldCheck className="h-5 w-5 stroke-[2]" />
            </div>
            <div>
              <span className="font-editorial font-bold text-lg tracking-tight text-stone-950 dark:text-white block leading-none">
                {t.appName}
              </span>
              <span className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                CS-401 · Fall 2026
              </span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2 rounded-lg text-[13.5px] font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-950"
                    : "text-stone-600 dark:text-slate-300 hover:bg-stone-200/60 dark:hover:bg-slate-800/70"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0 stroke-[1.75]" />
                  {item.label}
                </span>
                {item.highlight && !active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Clean Role Switcher */}
        <div className="p-3.5 border-t border-stone-200/80 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-stone-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              <UserCheck className="h-3.5 w-3.5" /> Switch Account
            </span>
            <button
              onClick={handleResetDemo}
              disabled={resetting}
              title="Reset sample data"
              className="text-stone-400 hover:text-stone-800 dark:hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className={`h-3.5 w-3.5 ${resetting ? "animate-spin" : ""}`} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: "user-teacher-1", label: "Teacher", activeCls: "bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950" },
              { id: "stu-02", label: "Hamza", activeCls: "bg-emerald-700 text-white border-emerald-700" },
              { id: "stu-03", label: "Usman (Gap)", activeCls: "bg-rose-700 text-white border-rose-700" },
              { id: "user-admin-1", label: "Admin", activeCls: "bg-stone-700 text-white border-stone-700" },
            ].map((acct) => (
              <button
                key={acct.id}
                onClick={() => {
                  switchUser(acct.id);
                  notify(`Signed in as ${acct.label}`, "info");
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border cursor-pointer ${
                  user?.id === acct.id
                    ? acct.activeCls
                    : "bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-300 border-stone-200 dark:border-slate-700 hover:border-stone-400"
                }`}
              >
                {acct.label}
              </button>
            ))}
          </div>
          {user && (
            <div className="pt-1 flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-full bg-stone-200 dark:bg-slate-800 text-stone-800 dark:text-slate-200 font-semibold text-xs flex items-center justify-center shrink-0">
                {user.avatar_initials}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate text-stone-900 dark:text-white">{user.full_name}</p>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                  {user.roll_number ? `${user.roll_number} · Student` : user.department}
                </p>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Top Bar — Clean, Quiet, Uncluttered */}
        <header className="no-print sticky top-0 z-30 h-14 border-b border-stone-200/80 dark:border-slate-800 bg-[#faf9f6]/90 dark:bg-[#0d1117]/90 backdrop-blur-md px-4 md:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/" className="md:hidden flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-slate-900 flex items-center justify-center text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <span className="font-editorial font-bold text-base">{t.appName}</span>
            </Link>
            <span className="hidden lg:inline-block text-xs text-stone-500 dark:text-slate-400 truncate">
              {t.humanInLoopNotice}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => switchUser(isTeacher ? "stu-02" : "user-teacher-1")}
              className="md:hidden text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-900 text-white"
            >
              {isTeacher ? "Student" : "Teacher"}
            </button>

            <div className="flex items-center gap-1 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1">
              <Globe className="h-3.5 w-3.5 text-stone-400" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as LanguageCode)}
                className="bg-transparent text-xs font-medium focus:outline-none cursor-pointer"
              >
                <option value="en" className="text-slate-900">EN</option>
                <option value="ur" className="text-slate-900">اردو (RTL)</option>
                <option value="roman_ur" className="text-slate-900">Roman Urdu</option>
              </select>
            </div>

            <button
              onClick={toggleFontSize}
              title="Toggle larger text"
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                fontSizeScale === "large"
                  ? "bg-stone-900 border-stone-900 text-white"
                  : "border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800"
              }`}
            >
              <Type className="h-4 w-4" />
            </button>

            <button
              onClick={toggleDarkMode}
              title="Toggle light/dark mode"
              className="p-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-stone-600" />}
            </button>

            <div className="relative">
              <button
                onClick={() => setShowNotifs((s) => !s)}
                aria-label="Notifications"
                className="relative p-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showNotifs && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-200 dark:border-slate-800">
                    <span className="text-xs font-semibold text-stone-500">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      onClick={() => setShowNotifs(false)}
                      className="text-xs text-stone-600 dark:text-slate-300 hover:underline"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-1.5">
                    {(state?.notifications ?? []).length === 0 ? (
                      <p className="text-xs text-stone-500 py-4 text-center">No notifications yet.</p>
                    ) : (
                      (state?.notifications ?? []).slice(0, 8).map((n) => (
                        <Link
                          key={n.id}
                          href={n.link || "/dashboard"}
                          onClick={() => {
                            markRead(n.id);
                            setShowNotifs(false);
                          }}
                          className={`block p-2.5 rounded-lg border text-left transition-colors ${
                            n.read
                              ? "border-stone-100 dark:border-slate-800 opacity-70"
                              : "border-stone-200 dark:border-slate-700 bg-stone-50 dark:bg-slate-800/60"
                          }`}
                        >
                          <p className="text-xs font-semibold">{n.title}</p>
                          <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 md:p-7 lg:p-8 max-w-7xl w-full mx-auto">
          {loading && !state ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-8 w-56 rounded-lg bg-stone-200 dark:bg-slate-800" />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="h-28 rounded-xl bg-stone-200 dark:bg-slate-800" />
                <div className="h-28 rounded-xl bg-stone-200 dark:bg-slate-800" />
                <div className="h-28 rounded-xl bg-stone-200 dark:bg-slate-800" />
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#11161f]/95 backdrop-blur-md border-t border-stone-200 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-lg text-[11px] font-medium min-w-[54px] ${
                active
                  ? "text-stone-950 dark:text-white bg-stone-100 dark:bg-slate-800 font-semibold"
                  : "text-stone-500 dark:text-slate-400"
              }`}
            >
              <Icon className="h-5 w-5 stroke-[1.75]" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
