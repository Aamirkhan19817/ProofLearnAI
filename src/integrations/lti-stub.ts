/**
 * LTI 1.3 Advantage Integration Adapter (Documented Architecture Stub)
 *
 * Allows ProofLearn to sit beside Moodle, Canvas, or Blackboard as a Proof-of-Learning
 * Assessment & Viva layer rather than forcing universities to replace their existing LMS.
 *
 * Production Implementation Roadmap:
 *  1. OIDC Third-Party Initiated Login (/api/integrations/lti/login)
 *  2. JWT ID Token verification against Platform JWKS (/api/integrations/lti/launch)
 *  3. Assignment and Grade Services (AGS) score passback of combined Understanding Scores
 *  4. Names and Role Provisioning Services (NRPS) automatic roster sync
 */

export interface LtiPlatformConfig {
  issuer: string;
  clientId: string;
  authLoginUrl: string;
  jwksUrl: string;
  deploymentId: string;
}

export interface LtiGradePassbackPayload {
  lineItemUrl: string;
  userId: string;
  scoreGiven: number;
  scoreMaximum: number;
  comment: string;
  activityProgress: "Completed";
  gradingProgress: "FullyGraded" | "PendingManual";
}

export const LTI_ADAPTER_STATUS = {
  protocol: "IMS LTI 1.3 Advantage (OIDC + AGS + NRPS)",
  mode: "documented_stub" as const,
  compatiblePlatforms: ["Moodle 4.x", "Canvas LMS", "Blackboard Learn", "Open edX"],
  supportedEndpoints: [
    "POST /api/integrations/lti/login (OIDC initiation - planned)",
    "POST /api/integrations/lti/launch (JWT launch - planned)",
    "POST /api/integrations/lti/passback (Understanding Score AGS sync - planned)",
  ],
};

export async function pushUnderstandingScoreViaLti(
  _config: LtiPlatformConfig,
  payload: LtiGradePassbackPayload
): Promise<{ status: "stub_ready"; message: string; payload: LtiGradePassbackPayload }> {
  return {
    status: "stub_ready",
    message:
      "LTI 1.3 AGS grade passback stub ready. Configure LMS Issuer, Client ID, and RSA private key in environment variables to enable live Moodle/Canvas sync. Use the working Moodle CSV Export today.",
    payload,
  };
}
