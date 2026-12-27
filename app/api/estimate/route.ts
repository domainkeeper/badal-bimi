import { jsonResponse, methodNotAllowed, readWorkload, serverErrorResponse } from "@/lib/api";
import { estimate } from "@/lib/engine";

const ALLOWED = ["POST"] as const;

/**
 * POST /api/estimate - validate a workload and return the full estimate.
 * Stateless: nothing is saved.
 */
export async function POST(request: Request) {
  const parsed = await readWorkload(request);
  if (!parsed.ok) return parsed.response;

  try {
    return jsonResponse(estimate(parsed.workload));
  } catch (error) {
    return serverErrorResponse(
      "POST /api/estimate failed",
      "Could not calculate simulated costs. Please try again.",
      error,
    );
  }
}

export const GET = () => methodNotAllowed(ALLOWED);
export const PUT = () => methodNotAllowed(ALLOWED);
export const PATCH = () => methodNotAllowed(ALLOWED);
export const DELETE = () => methodNotAllowed(ALLOWED);
export const OPTIONS = () => methodNotAllowed(ALLOWED);
