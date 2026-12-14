import type { SimilarityMatch, SimilaritySnippet } from "@/types/database";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
  "with", "by", "from", "is", "are", "was", "were", "be", "been", "being",
  "this", "that", "these", "those", "it", "its", "as", "can", "will", "should",
  "has", "have", "had", "not", "which", "who", "whom", "their", "there", "they",
]);

const CODE_KEYWORDS = new Set([
  "def", "class", "import", "from", "return", "if", "elif", "else", "for",
  "while", "try", "except", "finally", "with", "as", "in", "not", "and", "or",
  "function", "const", "let", "var", "async", "await", "new", "public", "private",
  "int", "float", "str", "bool", "void", "print", "true", "false", "none", "null",
]);

/**
 * Normalize text for natural language comparison (preserves Urdu/Arabic Unicode & ASCII).
 */
export function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalize source code by stripping comments and renaming non-keyword identifiers to $ID
 * so variable-renaming plagiarism in coding labs is still detected structurally.
 */
export function normalizeCode(raw: string): string {
  // Remove single-line (# and //) and multi-line (/* */) comments
  const noComments = raw
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ")
    .replace(/#[^\n]*/g, " ")
    .replace(/(["'`])(?:(?=(\\?))\2.)*?\1/g, " STR ");

  const tokens = noComments
    .replace(/([{}()[\];.,:=+\-*/<>!&|]+)/g, " $1 ")
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      const lower = tok.toLowerCase();
      if (CODE_KEYWORDS.has(lower)) return lower;
      if (/^[0-9]+(\.[0-9]+)?$/.test(tok)) return "NUM";
      if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tok)) return "ID";
      return tok;
    });

  return tokens.join(" ");
}

/**
 * Create k-word shingles from normalized text.
 */
export function buildShingles(text: string, k = 4): Set<string> {
  const words = text.split(/\s+/).filter(Boolean);
  const shingles = new Set<string>();
  if (words.length === 0) return shingles;
  if (words.length <= k) {
    shingles.add(words.join(" "));
    return shingles;
  }
  for (let i = 0; i <= words.length - k; i++) {
    shingles.add(words.slice(i, i + k).join(" "));
  }
  return shingles;
}

/**
 * Jaccard similarity on shingle sets (0..1).
 */
export function jaccardShingleSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * TF-IDF / Term-Frequency Cosine similarity (0..1).
 */
export function cosineSimilarity(textA: string, textB: string, isCode = false): number {
  const normA = isCode ? normalizeCode(textA) : normalizeText(textA);
  const normB = isCode ? normalizeCode(textB) : normalizeText(textB);

  const tokensA = normA.split(/\s+/).filter((w) => w.length > 1 && (isCode || !STOP_WORDS.has(w)));
  const tokensB = normB.split(/\s+/).filter((w) => w.length > 1 && (isCode || !STOP_WORDS.has(w)));

  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  const vocab = new Set<string>();

  for (const t of tokensA) {
    freqA.set(t, (freqA.get(t) ?? 0) + 1);
    vocab.add(t);
  }
  for (const t of tokensB) {
    freqB.set(t, (freqB.get(t) ?? 0) + 1);
    vocab.add(t);
  }

  let dot = 0;
  let magA = 0;
  let magB = 0;

  for (const term of vocab) {
    const a = freqA.get(term) ?? 0;
    const b = freqB.get(term) ?? 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }

  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

/**
 * Combined similarity score (0..100) blending shingling + TF cosine similarity.
 */
export function computePairwiseSimilarity(textA: string, textB: string, isCode = false): number {
  const normA = isCode ? normalizeCode(textA) : normalizeText(textA);
  const normB = isCode ? normalizeCode(textB) : normalizeText(textB);
  const k = isCode ? 5 : 4;

  const shingleScore = jaccardShingleSimilarity(buildShingles(normA, k), buildShingles(normB, k));
  const cosScore = cosineSimilarity(textA, textB, isCode);

  // Weighted blend: cosine captures paraphrasing/reordering, shingles catch verbatim copying
  const blended = shingleScore * 0.55 + cosScore * 0.45;
  return Math.min(100, Math.round(blended * 100));
}

/**
 * Extract sentence/line-level side-by-side matching snippets for the teacher diff viewer.
 */
export function extractMatchedSnippets(
  sourceRaw: string,
  targetRaw: string,
  isCode = false
): SimilaritySnippet[] {
  const splitUnits = (txt: string) =>
    isCode
      ? txt
          .split(/\n+/)
          .map((l) => l.trim())
          .filter((l) => l.length > 15)
      : txt
          .split(/(?<=[.!?۔\n])\s+/)
          .map((s) => s.trim())
          .filter((s) => s.length > 25);

  const srcUnits = splitUnits(sourceRaw);
  const tgtUnits = splitUnits(targetRaw);
  const matches: SimilaritySnippet[] = [];

  for (const src of srcUnits) {
    let bestScore = 0;
    let bestTgt = "";
    for (const tgt of tgtUnits) {
      const score = computePairwiseSimilarity(src, tgt, isCode);
      if (score > bestScore) {
        bestScore = score;
        bestTgt = tgt;
      }
    }
    if (bestScore >= 52 && bestTgt) {
      matches.push({
        sourceText: src,
        targetText: bestTgt,
        similarity: bestScore,
      });
    }
  }

  return matches
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 6);
}

/**
 * Soft, transparent AI-likelihood stylistic indicator.
 * Explicitly labeled as UNRELIABLE and NOT PROOF. Never auto-penalizes.
 */
export function computeSoftAiLikelihood(text: string): {
  signal: "low" | "moderate" | "elevated";
  note: string;
} {
  const aiMarkers = [
    "in conclusion",
    "furthermore",
    "moreover",
    "it is important to note",
    "delve into",
    "comprehensive framework",
    "multifaceted",
    "robust architecture",
    "paramount importance",
    "in today's digital landscape",
    "seamlessly integrates",
    "holistic approach",
  ];
  const lower = text.toLowerCase();
  const hits = aiMarkers.filter((m) => lower.includes(m)).length;

  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter((s) => s.length > 10);
  const lengths = sentences.map((s) => s.split(/\s+/).length);
  const avgLen = lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0;
  const variance =
    lengths.length > 2
      ? lengths.reduce((sum, l) => sum + (l - avgLen) ** 2, 0) / lengths.length
      : 40;

  if (hits >= 3 || (hits >= 2 && variance < 18 && sentences.length >= 6)) {
    return {
      signal: "elevated",
      note: "Soft stylistic signal only (uniform cadence & formulaic phrasing). Unreliable and NOT proof of AI use — always verify with the student's personalized Viva check.",
    };
  }
  if (hits >= 1) {
    return {
      signal: "moderate",
      note: "Minor formal phrasing markers detected. Unreliable and NOT proof — rely on Viva understanding verification.",
    };
  }
  return {
    signal: "low",
    note: "Natural sentence variance observed. Soft stylistic heuristic only — not proof either way.",
  };
}

export interface ComparisonTarget {
  id: string;
  label: string;
  studentName?: string;
  text: string;
  isSubmission?: boolean;
}

/**
 * Run complete similarity analysis for one submission against peers + lecture corpus.
 */
export function runSimilarityAnalysis(
  reportId: string,
  submissionText: string,
  targets: ComparisonTarget[],
  isCode = false
): {
  maxSimilarity: number;
  matches: SimilarityMatch[];
  aiLikelihood: { signal: "low" | "moderate" | "elevated"; note: string };
} {
  const matches: SimilarityMatch[] = [];

  for (const target of targets) {
    const score = computePairwiseSimilarity(submissionText, target.text, isCode);
    if (score >= 18) {
      const snippets = extractMatchedSnippets(submissionText, target.text, isCode);
      matches.push({
        id: `sim-match-${reportId}-${target.id}`,
        report_id: reportId,
        matched_submission_id: target.isSubmission ? target.id : undefined,
        matched_source_label: target.label,
        matched_student_name: target.studentName,
        similarity_score: score,
        matched_snippets: snippets,
      });
    }
  }

  matches.sort((a, b) => b.similarity_score - a.similarity_score);
  const maxSimilarity = matches.length > 0 ? matches[0].similarity_score : 0;
  const aiLikelihood = computeSoftAiLikelihood(submissionText);

  return {
    maxSimilarity,
    matches: matches.slice(0, 5),
    aiLikelihood,
  };
}
