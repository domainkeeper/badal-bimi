import type { EstimateResult } from "@/lib/engine";

/**
 * Shapes shared by the API routes and the browser. Only stored inputs live in
 * the database; results are recomputed by estimate() whenever a scenario is read.
 */
export interface Scenario {
  id: string;
  name: string;
  createdAt: string; // ISO 8601
  result: EstimateResult;
}

export interface ScenarioListResponse {
  scenarios: Scenario[];
}

export interface CreateScenarioResponse {
  id: string;
}

export interface ApiErrorDetail {
  /** Field path such as "users" or "traffic.3"; "body" for the request itself. */
  path: string;
  message: string;
}

export interface ApiErrorBody {
  error: string;
  details?: ApiErrorDetail[];
}
