import fs from "fs";
import path from "path";
import type { ProofLearnDatabase, AIUsageLog } from "@/types/database";
import { buildSeedDatabase } from "./seed-data";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "prooflearn.json");

let memoryCache: ProofLearnDatabase | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Loads the persisted database from disk, auto-seeding realistic NUTECH data on first run.
 */
export function getDb(): ProofLearnDatabase {
  if (memoryCache) return memoryCache;
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      memoryCache = JSON.parse(raw) as ProofLearnDatabase;
      return memoryCache;
    } catch {
      // Fall through to reseed if corrupted
    }
  }
  const seeded = buildSeedDatabase();
  saveDb(seeded);
  return seeded;
}

/**
 * Atomically writes the updated database state to disk.
 */
export function saveDb(db: ProofLearnDatabase): void {
  ensureDir();
  memoryCache = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

/**
 * Resets the database back to the clean NUTECH hackathon demo state.
 */
export function resetAndSeedDb(): ProofLearnDatabase {
  const seeded = buildSeedDatabase();
  saveDb(seeded);
  return seeded;
}

/**
 * Simple in-memory rate limiter + teacher AI daily usage counter.
 */
const rateWindow = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const hits = (rateWindow.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= maxRequests) return false;
  hits.push(now);
  rateWindow.set(key, hits);
  return true;
}

export function recordAiUsage(entry: Omit<AIUsageLog, "id" | "created_at">): {
  allowed: boolean;
  dailyCount: number;
  dailyLimit: number;
} {
  const db = getDb();
  const limit = Number(process.env.AI_DAILY_LIMIT_PER_TEACHER || 100);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = db.ai_usage.filter(
    (u) => u.teacher_id === entry.teacher_id && u.created_at.slice(0, 10) === todayStr
  ).length;

  db.ai_usage.unshift({
    ...entry,
    id: `aiu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  });
  saveDb(db);

  return {
    allowed: todayCount < limit,
    dailyCount: todayCount + 1,
    dailyLimit: limit,
  };
}
