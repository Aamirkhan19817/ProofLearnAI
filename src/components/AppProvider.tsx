"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { LanguageCode, Profile, ProofLearnDatabase } from "@/types/database";
import { TRANSLATIONS, isRtlLanguage, type TranslationStrings } from "@/lib/i18n/translations";

export interface AppStatePayload extends ProofLearnDatabase {
  currentUser: Profile;
  demoAccounts: {
    teacher?: Profile;
    student?: Profile;
    flaggedStudent?: Profile;
    admin?: Profile;
  };
  aiConfigured: boolean;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

interface AppContextValue {
  state: AppStatePayload | null;
  loading: boolean;
  userId: string;
  lang: LanguageCode;
  t: TranslationStrings;
  darkMode: boolean;
  fontSizeScale: "normal" | "large";
  switchUser: (newUserId: string) => void;
  setLang: (lang: LanguageCode) => void;
  toggleDarkMode: () => void;
  toggleFontSize: () => void;
  refreshState: () => Promise<void>;
  notify: (text: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string>("user-teacher-1");
  const [state, setState] = useState<AppStatePayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [lang, setLangState] = useState<LanguageCode>("en");
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [fontSizeScale, setFontSizeScale] = useState<"normal" | "large">("normal");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Restore saved preferences on mount
  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("pl_user_id");
      if (savedUser) setUserId(savedUser);
      const savedLang = localStorage.getItem("pl_lang") as LanguageCode | null;
      if (savedLang && ["en", "ur", "roman_ur"].includes(savedLang)) {
        setLangState(savedLang);
      }
      const savedTheme = localStorage.getItem("pl_theme");
      if (savedTheme === "dark") {
        setDarkMode(true);
        document.documentElement.classList.add("dark");
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Apply RTL & font size cleanly to document root
  useEffect(() => {
    const rtl = isRtlLanguage(lang);
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.documentElement.lang = lang === "ur" ? "ur" : "en";
  }, [lang]);

  useEffect(() => {
    document.documentElement.style.fontSize = fontSizeScale === "large" ? "112%" : "100%";
  }, [fontSizeScale]);

  const notify = useCallback((text: string, type: "success" | "error" | "info" = "info") => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const refreshState = useCallback(async (overrideUserId?: string) => {
    const targetId = overrideUserId || userId;
    try {
      const res = await fetch(`/api/state?userId=${encodeURIComponent(targetId)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to load workspace state");
      const data = (await res.json()) as AppStatePayload;
      setState(data);
    } catch (err) {
      console.error(err);
      notify("Could not sync with server. Retrying...", "error");
    } finally {
      setLoading(false);
    }
  }, [userId, notify]);

  useEffect(() => {
    setLoading(true);
    refreshState(userId);
  }, [userId, refreshState]);

  const switchUser = useCallback((newUserId: string) => {
    setUserId(newUserId);
    try {
      localStorage.setItem("pl_user_id", newUserId);
    } catch {
      // ignore
    }
  }, []);

  const setLang = useCallback((nextLang: LanguageCode) => {
    setLangState(nextLang);
    try {
      localStorage.setItem("pl_lang", nextLang);
    } catch {
      // ignore
    }
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("pl_theme", next ? "dark" : "light");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const toggleFontSize = useCallback(() => {
    setFontSizeScale((prev) => (prev === "normal" ? "large" : "normal"));
  }, []);

  return (
    <AppContext.Provider
      value={{
        state,
        loading,
        userId,
        lang,
        t: TRANSLATIONS[lang],
        darkMode,
        fontSizeScale,
        switchUser,
        setLang,
        toggleDarkMode,
        toggleFontSize,
        refreshState,
        notify,
      }}
    >
      {children}

      {/* Floating Toast Container */}
      <div className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`rounded-xl px-4 py-3 text-sm font-medium shadow-lg border backdrop-blur-md transition-all ${
              toast.type === "success"
                ? "bg-emerald-950/90 text-emerald-100 border-emerald-500/40"
                : toast.type === "error"
                ? "bg-rose-950/90 text-rose-100 border-rose-500/40"
                : "bg-slate-900/90 text-slate-100 border-slate-700"
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
