/**
 * Pure builder for the GET /health response.
 * Kept separate from the route file so it can be unit tested without a server.
 */
export type HealthPayload = {
  roll_no: string;
  problem: 2;
  commit: string;
};

export function healthPayload(env: Record<string, string | undefined>): HealthPayload {
  return {
    roll_no: env.ROLL_NO ?? "",
    problem: 2,
    // Vercel sets this on every deployment; short SHA is the first 7 characters.
    commit: (env.VERCEL_GIT_COMMIT_SHA ?? "").slice(0, 7),
  };
}
