import type { Workload } from "@/lib/schema";
import type {
  ApiErrorBody,
  CreateScenarioResponse,
  Scenario,
  ScenarioListResponse,
} from "@/lib/scenarioTypes";

/**
 * Browser-side API calls. Every function returns a tagged result instead of
 * throwing for expected failures (offline, 400, 404, 500), so components can
 * show loading, empty and error states without try/catch everywhere.
 */

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

const NETWORK_ERROR = "Could not reach the server. Check your connection and try again.";
const UNEXPECTED_ERROR = "The server sent an unexpected response. Please try again.";

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as Partial<ApiErrorBody>;
    if (typeof body.error === "string" && body.error.trim() !== "") return body.error;
  } catch {
    // Not JSON: use the caller's fallback message.
  }
  return fallback;
}

async function getJson<T>(url: string, fallbackError: string, signal?: AbortSignal): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
  } catch (error) {
    if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) throw error;
    return { ok: false, status: 0, error: NETWORK_ERROR };
  }

  if (!response.ok) {
    return { ok: false, status: response.status, error: await readErrorMessage(response, fallbackError) };
  }

  try {
    return { ok: true, data: (await response.json()) as T };
  } catch {
    return { ok: false, status: response.status, error: UNEXPECTED_ERROR };
  }
}

/** GET /api/scenarios - newest first. */
export async function fetchScenarios(signal?: AbortSignal): Promise<ApiResult<Scenario[]>> {
  const result = await getJson<ScenarioListResponse>(
    "/api/scenarios",
    "Could not load saved scenarios. Please try again.",
    signal,
  );
  if (!result.ok) return result;
  if (!Array.isArray(result.data.scenarios)) {
    return { ok: false, status: 200, error: UNEXPECTED_ERROR };
  }
  return { ok: true, data: result.data.scenarios };
}

/** GET /api/scenarios/:id - 404 is reported as status 404. */
export function fetchScenario(id: string, signal?: AbortSignal): Promise<ApiResult<Scenario>> {
  return getJson<Scenario>(
    `/api/scenarios/${encodeURIComponent(id)}`,
    "Could not load this scenario. Please try again.",
    signal,
  );
}

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

/** POST /api/scenarios - validate, save and return the new scenario id. */
export async function saveScenario(workload: Workload): Promise<SaveResult> {
  let response: Response;
  try {
    response = await fetch("/api/scenarios", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(workload),
    });
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }

  if (!response.ok) {
    return { ok: false, error: await readErrorMessage(response, "Could not save the scenario. Please try again.") };
  }

  try {
    const body = (await response.json()) as Partial<CreateScenarioResponse>;
    if (typeof body.id !== "string" || body.id === "") {
      return { ok: false, error: UNEXPECTED_ERROR };
    }
    return { ok: true, id: body.id };
  } catch {
    return { ok: false, error: UNEXPECTED_ERROR };
  }
}
