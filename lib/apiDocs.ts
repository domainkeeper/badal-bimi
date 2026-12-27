import { workloadLimits } from "@/config/rates";
import { estimate, type EstimateResult } from "@/lib/engine";
import type { HealthPayload } from "@/lib/health";
import { workloadSchema, type WorkloadInput } from "@/lib/schema";
import type { CreateScenarioResponse, Scenario, ScenarioListResponse } from "@/lib/scenarioTypes";

/**
 * Single source for /api-docs: endpoint list, request field notes, live
 * examples from estimate(), and error examples. The docs page only renders
 * this data, so the API and its documentation stay in step.
 */

/** Workload used for every example: the brief's fixture workload. */
export const exampleWorkloadInput: WorkloadInput = {
  name: "Example workload",
  users: 100,
  traffic: [20, 20, 20, 20, 20, 20, 20, 20, 200, 200, 200, 200, 300, 300, 300, 300, 300, 300, 50, 50, 50, 50, 50, 50],
  storageGB: 50,
  dataOutGB: 100,
  needsOsControl: false,
  dataOnCampus: false,
  sharedCommunity: false,
};

export const exampleWorkload = workloadSchema.parse(exampleWorkloadInput);
export const exampleEstimate: EstimateResult = estimate(exampleWorkload);

export const exampleScenarioId = "5f0c7a2e-8d4b-4c6f-9a1e-2b7d3c9f4a10";
export const exampleCreatedAt = "2026-12-27T10:30:00.000Z";

export const exampleScenario: Scenario = {
  id: exampleScenarioId,
  name: exampleWorkload.name,
  createdAt: exampleCreatedAt,
  result: exampleEstimate,
};

export const exampleScenarioList: ScenarioListResponse = { scenarios: [exampleScenario] };
export const exampleScenarioCreated: CreateScenarioResponse = { id: exampleScenarioId };
export const exampleHealth: HealthPayload = { roll_no: "REPLACE_WITH_YOUR_ROLL_NUMBER", problem: 2, commit: "abc1234" };

export const docsBaseUrl = "http://localhost:3000";

export interface ApiFieldDoc {
  name: string;
  type: string;
  required: string;
  notes: string;
}

export interface ApiResponseDoc {
  status: number;
  when: string;
  /** JSON body example. Omitted when the shared error examples cover it. */
  example?: unknown;
  /** Whether the example JSON starts expanded on the docs page. */
  open?: boolean;
}

export interface ApiEndpointDoc {
  id: string;
  method: "GET" | "POST";
  path: string;
  title: string;
  summary: string;
  requestLabel: string;
  requestFields: ApiFieldDoc[];
  requestNote?: string;
  curl: string;
  responses: ApiResponseDoc[];
  notes?: string[];
}

export interface ApiErrorDoc {
  key: string;
  status: number;
  title: string;
  when: string;
  example: unknown;
  open?: boolean;
}

export const workloadFields: ApiFieldDoc[] = [
  {
    name: "name",
    type: "string",
    required: "Yes",
    notes: `Trimmed; ${workloadLimits.nameMaxLength} characters at most.`,
  },
  {
    name: "users",
    type: "integer",
    required: "Yes",
    notes: `${workloadLimits.usersMin.toLocaleString("en-IN")} to ${workloadLimits.usersMax.toLocaleString("en-IN")}.`,
  },
  {
    name: "traffic",
    type: "number[24]",
    required: "Yes",
    notes: `Exactly 24 hourly values in req/s, each ${workloadLimits.trafficMin} to ${workloadLimits.trafficMax.toLocaleString("en-IN")}.`,
  },
  {
    name: "storageGB",
    type: "number",
    required: "Yes",
    notes: `0 to ${workloadLimits.storageGBMax.toLocaleString("en-IN")} GB.`,
  },
  {
    name: "dataOutGB",
    type: "number",
    required: "Yes",
    notes: `Monthly data transfer out, 0 to ${workloadLimits.dataOutGBMax.toLocaleString("en-IN")} GB.`,
  },
  { name: "needsOsControl", type: "boolean", required: "Yes", notes: "true or false." },
  { name: "dataOnCampus", type: "boolean", required: "Yes", notes: "true or false." },
  {
    name: "sharedCommunity",
    type: "boolean",
    required: "No",
    notes: "Defaults to false when omitted.",
  },
];

export const estimateResultFields: ApiFieldDoc[] = [
  {
    name: "input",
    type: "object",
    required: "Always",
    notes: "The validated workload after trimming and defaults (sharedCommunity is always present).",
  },
  {
    name: "summary",
    type: "object",
    required: "Always",
    notes: "peakRps, averageRps, totalRps, peakToAverage (null when traffic is all zero), isBursty.",
  },
  {
    name: "recommendation",
    type: "object",
    required: "Always",
    notes: "service, deployment, serviceRuleId, deploymentRuleId, serviceReason, deploymentReason, assumptions[].",
  },
  {
    name: "costs",
    type: "object",
    required: "Always",
    notes:
      "iaas[] (Small, Medium, Large; each has onDemand {compute, storage, transfer, total, simulation[], breachHours[], overloadedHours[]} and reserved {compute, storage, transfer, total, reservedInstances}), paas, saas, onPrem. Money is unrounded.",
  },
  {
    name: "cheapest",
    type: "object",
    required: "Always",
    notes: "onDemandIaas and reservedIaas, each { size, total }.",
  },
  {
    name: "elasticity",
    type: "object",
    required: "Always",
    notes:
      "size, pricePerHour, capacityRps, peakNeeded, simulation[], needed[], breachHours[], overloadedHours[], fixedCompute, scaledCompute, wastePercent, savedByScaling.",
  },
  {
    name: "mixedPlan",
    type: "object",
    required: "Always",
    notes: "size, reservedCount, pricePerHour, capacityRps, peakNeeded, compute, storage, transfer, total.",
  },
  {
    name: "breakEven",
    type: "object",
    required: "Always",
    notes:
      "onPremServers, onPremUpfront, onPremMonthlyRunning, cloudLabel, cloudMonthly, months[] (36 points), breakEvenMonth (null when not within 36 months).",
  },
];

const exampleBody = JSON.stringify(exampleWorkloadInput);

export const apiEndpoints: ApiEndpointDoc[] = [
  {
    id: "post-estimate",
    method: "POST",
    path: "/api/estimate",
    title: "Calculate simulated costs without saving",
    summary:
      "Validates the workload, runs the shared estimate(workload) engine and returns the complete breakdown. Nothing is stored and no database is needed.",
    requestLabel: "JSON request body",
    requestFields: workloadFields,
    requestNote: "Send every required field. Unknown extra fields are ignored; sharedCommunity defaults to false.",
    curl: `curl -s -X POST ${docsBaseUrl}/api/estimate \\\n  -H "Content-Type: application/json" \\\n  -d '${exampleBody}'`,
    responses: [
      {
        status: 200,
        when: "Valid workload: the full EstimateResult for the fixture example.",
        example: exampleEstimate,
        open: false,
      },
      { status: 400, when: "Malformed JSON, or validation failed with field details." },
      { status: 405, when: "Any method other than POST; the Allow header lists POST." },
      { status: 500, when: "Unexpected error while calculating; generic message." },
    ],
    notes: ["Response header: Cache-Control: no-store."],
  },
  {
    id: "post-scenarios",
    method: "POST",
    path: "/api/scenarios",
    title: "Save a scenario",
    summary:
      "Validates the workload, stores only its input and name in Neon under a random UUID, and returns the new id. Results are recalculated by estimate() whenever the scenario is read.",
    requestLabel: "JSON request body",
    requestFields: [],
    requestNote: "Same workload JSON as POST /api/estimate (see the field table above).",
    curl: `curl -s -X POST ${docsBaseUrl}/api/scenarios \\\n  -H "Content-Type: application/json" \\\n  -d '${exampleBody}'`,
    responses: [
      { status: 201, when: "Saved. The body contains only the new random id.", example: exampleScenarioCreated, open: true },
      { status: 400, when: "Malformed JSON, or validation failed; invalid requests never touch the database." },
      { status: 405, when: "Any method other than GET or POST; the Allow header lists GET, POST." },
      {
        status: 500,
        when: "Database not configured or unavailable, or another server error: { \"error\": \"Could not save the scenario. Please try again.\" }",
      },
    ],
    notes: ["Requires DATABASE_URL and the scenarios table from schema.sql."],
  },
  {
    id: "get-scenarios",
    method: "GET",
    path: "/api/scenarios",
    title: "List saved scenarios",
    summary:
      "Returns every saved scenario newest first (created_at DESC, id DESC). Each stored input is validated again and recomputed with estimate(), so the response is always fresh.",
    requestLabel: "Request",
    requestFields: [],
    requestNote: "No parameters or body.",
    curl: `curl -s ${docsBaseUrl}/api/scenarios`,
    responses: [
      {
        status: 200,
        when: "A scenarios array (empty when nothing is saved), each item { id, name, createdAt, result }.",
        example: exampleScenarioList,
        open: false,
      },
      { status: 405, when: "Any method other than GET or POST; the Allow header lists GET, POST." },
      {
        status: 500,
        when: "Database not configured or unavailable, or a stored row is corrupt: { \"error\": \"Could not load saved scenarios. Please try again.\" }",
      },
    ],
    notes: ["Requires DATABASE_URL and the scenarios table from schema.sql."],
  },
  {
    id: "get-scenario",
    method: "GET",
    path: "/api/scenarios/:id",
    title: "Get one saved scenario",
    summary:
      "Returns one scenario { id, name, createdAt, result }. The result is recomputed from the stored input each time the scenario is read.",
    requestLabel: "Path parameter",
    requestFields: [
      {
        name: "id",
        type: "string (path)",
        required: "Yes",
        notes: "The UUID returned by POST /api/scenarios. Ids longer than 100 characters are rejected as not found without a database query.",
      },
    ],
    curl: `curl -s ${docsBaseUrl}/api/scenarios/${exampleScenarioId}`,
    responses: [
      { status: 200, when: "Scenario found.", example: exampleScenario, open: false },
      { status: 404, when: "Unknown id or over-long id: { \"error\": \"Scenario not found\" }." },
      { status: 405, when: "Any method other than GET; the Allow header lists GET." },
      {
        status: 500,
        when: "Database not configured or unavailable, or a stored row is corrupt: { \"error\": \"Could not load this scenario. Please try again.\" }",
      },
    ],
    notes: ["Requires DATABASE_URL and the scenarios table from schema.sql."],
  },
  {
    id: "get-health",
    method: "GET",
    path: "/health",
    title: "Health and identity check",
    summary:
      "Returns the deployment's roll number, problem number and short git commit. ROLL_NO is read from the environment; commit is the first 7 characters of VERCEL_GIT_COMMIT_SHA. The route is never cached and works without a database.",
    requestLabel: "Request",
    requestFields: [],
    requestNote: "No parameters or body.",
    curl: `curl -s ${docsBaseUrl}/health`,
    responses: [
      {
        status: 200,
        when: "Always: exactly { roll_no, problem, commit }. The example shows placeholder values; a deployment returns its own ROLL_NO and commit.",
        example: exampleHealth,
        open: true,
      },
      { status: 405, when: "Any method other than GET; the Allow header lists GET." },
    ],
    notes: ["Response header: Cache-Control: no-store, max-age=0."],
  },
];

export const apiErrorDocs: ApiErrorDoc[] = [
  {
    key: "validation",
    status: 400,
    title: "Validation failed",
    when: "The JSON parsed, but the workload failed workloadSchema in lib/schema.ts. details lists one entry per problem; path can be a field (users), an hour (traffic.5) or body.",
    example: {
      error: "Invalid workload",
      details: [
        { path: "users", message: "Users must be at least 1" },
        { path: "traffic", message: "Traffic must have exactly 24 hourly values" },
      ],
    },
    open: true,
  },
  {
    key: "malformed-json",
    status: 400,
    title: "Malformed JSON",
    when: "The request body is not valid JSON (or is empty).",
    example: {
      error: "Invalid JSON body",
      details: [{ path: "body", message: "Request body must be valid JSON." }],
    },
  },
  {
    key: "not-found",
    status: 404,
    title: "Scenario not found",
    when: "GET /api/scenarios/:id has an id that does not exist (or is longer than 100 characters).",
    example: { error: "Scenario not found" },
    open: true,
  },
  {
    key: "method-not-allowed",
    status: 405,
    title: "Method not allowed",
    when: "The route exists but does not support that HTTP method. The Allow response header lists the supported methods, for example Allow: POST or Allow: GET, POST.",
    example: { error: "Method not allowed" },
  },
  {
    key: "server-error",
    status: 500,
    title: "Server error",
    when: "Database not configured (DATABASE_URL missing) or unreachable, invalid stored data, or an unexpected server failure. The real error is logged on the server only. The message depends on the route.",
    example: { error: "Could not load saved scenarios. Please try again." },
    open: true,
  },
];

export const serverErrorMessages: Array<{ route: string; message: string }> = [
  { route: "POST /api/estimate", message: "Could not calculate simulated costs. Please try again." },
  { route: "POST /api/scenarios", message: "Could not save the scenario. Please try again." },
  { route: "GET /api/scenarios", message: "Could not load saved scenarios. Please try again." },
  { route: "GET /api/scenarios/:id", message: "Could not load this scenario. Please try again." },
];
