import { errorResponse, jsonResponse, methodNotAllowed, serverErrorResponse } from "@/lib/api";
import { getScenarioRow } from "@/lib/db";
import { rowToScenario } from "@/lib/scenarios";
import type { Scenario } from "@/lib/scenarioTypes";

const ALLOWED = ["GET"] as const;

/** Ids are UUIDs; anything unreasonably long cannot exist, so skip the query. */
const maxIdLength = 100;

/**
 * GET /api/scenarios/:id - one saved scenario, recomputed from its stored input.
 * 404 when the id is unknown, 500 with a generic message on database errors.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  let id: string;
  try {
    id = (await context.params).id;
  } catch {
    return errorResponse(404, "Scenario not found");
  }

  if (!id || id.length > maxIdLength) {
    return errorResponse(404, "Scenario not found");
  }

  try {
    const row = await getScenarioRow(id);
    if (!row) return errorResponse(404, "Scenario not found");
    return jsonResponse<Scenario>(rowToScenario(row));
  } catch (error) {
    return serverErrorResponse(
      "GET /api/scenarios/[id] failed",
      "Could not load this scenario. Please try again.",
      error,
    );
  }
}

export const POST = () => methodNotAllowed(ALLOWED);
export const PUT = () => methodNotAllowed(ALLOWED);
export const PATCH = () => methodNotAllowed(ALLOWED);
export const DELETE = () => methodNotAllowed(ALLOWED);
export const OPTIONS = () => methodNotAllowed(ALLOWED);
