import type { AntiCheatPolicy } from "@/types/database";

export interface UnderstandingCalculationInput {
  assignmentScorePct: number;
  vivaScorePct: number;
  assignmentWeight?: number; // default 50
  vivaWeight?: number; // default 50
  gapThreshold?: number; // default 40 percentage points
}

export interface UnderstandingCalculationResult {
  combinedScorePct: number;
  gapPoints: number;
  gapFlagged: boolean;
  gapExplanation?: string;
}

/**
 * Computes the ProofLearn Understanding Score and Gap Flag.
 * Gap Flag triggers when assignment performance significantly exceeds
 * verified understanding in the personalized Viva check.
 */
export function calculateUnderstandingScore(
  input: UnderstandingCalculationInput
): UnderstandingCalculationResult {
  const aWeight = input.assignmentWeight ?? 50;
  const vWeight = input.vivaWeight ?? 50;
  const totalWeight = aWeight + vWeight || 100;
  const threshold = input.gapThreshold ?? 40;

  const combined =
    (input.assignmentScorePct * aWeight + input.vivaScorePct * vWeight) /
    totalWeight;
  const combinedScorePct = Math.round(combined * 10) / 10;
  const gapPoints = Math.round((input.assignmentScorePct - input.vivaScorePct) * 10) / 10;
  const gapFlagged = gapPoints >= threshold && input.assignmentScorePct >= 65;

  const gapExplanation = gapFlagged
    ? `Strong submission (${Math.round(input.assignmentScorePct)}%), weak understanding of own work in personalized Viva (${Math.round(input.vivaScorePct)}%) — ${Math.round(gapPoints)} percentage-point gap (threshold: ${threshold} pts). Recommended: schedule a brief 1-on-1 conversation with the student to review concepts.`
    : undefined;

  return {
    combinedScorePct,
    gapPoints,
    gapFlagged,
    gapExplanation,
  };
}

export interface TabSwitchEvaluationInput {
  policy: AntiCheatPolicy;
  gracePeriodSeconds: number;
  awayDurationMs: number;
  priorConfirmedViolations: number;
}

export interface TabSwitchEvaluationResult {
  possibleFalsePositive: boolean;
  countsAsViolation: boolean;
  newViolationCount: number;
  action: "logged" | "warning" | "auto_submit";
  message: string;
}

/**
 * Evaluates a tab-switch / app-blur integrity event according to the teacher's configured policy.
 * - Very brief switches within the grace period (default ~3s) are logged as possible false positives
 *   (e.g., phone notification or incoming call overlay) and do NOT auto-submit.
 * - Strict mode: 1st confirmed violation auto-submits immediately with partial marking.
 * - Standard mode: 1st confirmed violation shows a full-screen warning; 2nd confirmed violation auto-submits.
 */
export function evaluateTabSwitchPolicy(
  input: TabSwitchEvaluationInput
): TabSwitchEvaluationResult {
  const graceMs = Math.max(0, input.gracePeriodSeconds) * 1000;

  if (input.awayDurationMs > 0 && input.awayDurationMs < graceMs) {
    return {
      possibleFalsePositive: true,
      countsAsViolation: false,
      newViolationCount: input.priorConfirmedViolations,
      action: "logged",
      message: `Brief focus loss (${(input.awayDurationMs / 1000).toFixed(1)}s) within ${input.gracePeriodSeconds}s grace period — logged as possible false positive.`,
    };
  }

  const newCount = input.priorConfirmedViolations + 1;

  if (input.policy === "strict") {
    return {
      possibleFalsePositive: false,
      countsAsViolation: true,
      newViolationCount: newCount,
      action: "auto_submit",
      message: "Strict integrity policy: tab/window switch detected. Quiz auto-submitted with partial marking for answers saved so far.",
    };
  }

  // Standard policy
  if (newCount >= 2) {
    return {
      possibleFalsePositive: false,
      countsAsViolation: true,
      newViolationCount: newCount,
      action: "auto_submit",
      message: "Second integrity violation detected under Standard policy. Quiz auto-submitted with partial marking.",
    };
  }

  return {
    possibleFalsePositive: false,
    countsAsViolation: true,
    newViolationCount: newCount,
    action: "warning",
    message: "Warning (1/2): Leaving the quiz tab/app is logged. A second switch will automatically submit your quiz.",
  };
}
