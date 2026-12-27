import { randomUUID } from "node:crypto";
import { jsonResponse, methodNotAllowed, readWorkload, serverErrorResponse } from "@/lib/api";
import { insertScenario, listScenarioRows } from "@/lib/db";
import { rowsToScenarios } from "@/lib/scenarios";
import type { CreateScenarioResponse, ScenarioListResponse } from "@/lib/scenarioTypes";

const ALLOWED = ["GET", "POST"] as const;

/**
 * POST /api/scenarios - validate the workload, save only its input under a
 * random UUID, and return { id }.
 */
export async function POST(request: Request) {
  const parsed = await readWorkload(request);
  if (!parsed.ok) return parsed.response;

  const id = randomUUID();
  try {
    await insertScenario(id, parsed.workload);
    return jsonResponse<CreateScenarioResponse>({ id }, 201);
  } catch (error) {
    return serverErrorResponse("POST /api/scenarios failed", "Could not save the scenario. Please try again.", error);
  }
}

/**
 * GET /api/scenarios - every saved scenario, newest first. Results are
 * recomputed from the stored inputs on each read.
 */
export async function GET() {
  try {
    const rows = await listScenarioRows();
    return jsonResponse<ScenarioListResponse>({ scenarios: rowsToScenarios(rows) });
  } catch (error) {
    return serverErrorResponse(
      "GET /api/scenarios failed",
      "Could not load saved scenarios. Please try again.",
      error,
    );
  }
}

export const PUT = () => methodNotAllowed(ALLOWED);
export const PATCH = () => methodNotAllowed(ALLOWED);
export const DELETE = () => methodNotAllowed(ALLOWED);
export const OPTIONS = () => methodNotAllowed(ALLOWED);
