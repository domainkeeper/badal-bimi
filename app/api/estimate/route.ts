import { jsonResponse, readWorkload, serverErrorResponse } from "@/lib/api";
import { estimate } from "@/lib/engine";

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
