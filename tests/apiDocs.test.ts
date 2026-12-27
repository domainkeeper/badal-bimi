import { describe, expect, it } from "vitest";
import {
  apiEndpoints,
  apiErrorDocs,
  exampleCreatedAt,
  exampleEstimate,
  exampleHealth,
  exampleScenario,
  exampleScenarioCreated,
  exampleScenarioId,
  exampleScenarioList,
  exampleWorkload,
  exampleWorkloadInput,
  serverErrorMessages,
} from "@/lib/apiDocs";
import { estimate } from "@/lib/engine";
import { workloadSchema } from "@/lib/schema";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe("API documentation data", () => {
  it("documents every endpoint exactly once", () => {
    expect(apiEndpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "POST /api/estimate",
      "POST /api/scenarios",
      "GET /api/scenarios",
      "GET /api/scenarios/:id",
      "GET /health",
    ]);
    expect(new Set(apiEndpoints.map((endpoint) => endpoint.id)).size).toBe(5);
  });

  it("uses a valid example workload that passes the shared schema", () => {
    expect(workloadSchema.parse(exampleWorkloadInput)).toEqual(exampleWorkload);
    expect(exampleWorkload.sharedCommunity).toBe(false);
    expect(exampleWorkload.traffic).toHaveLength(24);
  });

  it("generates the estimate example from the real engine", () => {
    expect(exampleEstimate).toEqual(estimate(exampleWorkload));
    expect(exampleEstimate.recommendation).toMatchObject({ service: "PaaS", deployment: "Public" });
    expect(exampleEstimate.costs.paas.total).toBe(7800);
    expect(exampleEstimate.costs.iaas[0].onDemand.total).toBe(7320);
    expect(exampleEstimate.elasticity.savedByScaling).toBe(7680);
    expect(exampleEstimate.mixedPlan).toMatchObject({ size: "Small", reservedCount: 1, total: 6168 });
    expect(exampleEstimate.breakEven.breakEvenMonth).toBeNull();
  });

  it("builds consistent scenario examples", () => {
    expect(exampleScenarioId).toMatch(uuidPattern);
    expect(exampleCreatedAt).toBe(new Date(exampleCreatedAt).toISOString());
    expect(exampleScenario).toEqual({
      id: exampleScenarioId,
      name: "Example workload",
      createdAt: exampleCreatedAt,
      result: exampleEstimate,
    });
    expect(exampleScenarioList).toEqual({ scenarios: [exampleScenario] });
    expect(exampleScenarioCreated).toEqual({ id: exampleScenarioId });
    expect(exampleHealth).toEqual({ roll_no: "REPLACE_WITH_YOUR_ROLL_NUMBER", problem: 2, commit: "abc1234" });
  });

  it("gives every endpoint a curl example with its method and path", () => {
    for (const endpoint of apiEndpoints) {
      if (endpoint.method === "POST") expect(endpoint.curl).toContain("curl -s -X POST");
      else expect(endpoint.curl).toContain("curl -s ");
      const resolvedPath = endpoint.path.replace(":id", exampleScenarioId);
      expect(endpoint.curl).toContain(resolvedPath);
      if (endpoint.method === "POST") expect(endpoint.curl).toContain("Content-Type: application/json");
    }
    const estimateDoc = apiEndpoints.find((endpoint) => endpoint.id === "post-estimate");
    expect(estimateDoc?.curl).toContain(JSON.stringify(exampleWorkloadInput));
    expect(estimateDoc?.responses.find((response) => response.status === 200)?.example).toBe(exampleEstimate);
  });

  it("documents 405 for every endpoint and 400 only for POST endpoints", () => {
    for (const endpoint of apiEndpoints) {
      const statuses = endpoint.responses.map((response) => response.status);
      expect(statuses).toContain(405);
      expect(statuses.filter((status) => status < 300)).toHaveLength(1);
      if (endpoint.method === "POST") expect(statuses).toContain(400);
      else expect(statuses).not.toContain(400);
    }
    const needingDb = apiEndpoints.filter((endpoint) => endpoint.id.includes("scenarios"));
    for (const endpoint of needingDb) {
      expect(endpoint.responses.map((response) => response.status)).toContain(500);
    }
  });

  it("lists the shared error examples and server messages", () => {
    expect(apiErrorDocs.map((item) => `${item.status} ${item.title}`)).toEqual([
      "400 Validation failed",
      "400 Malformed JSON",
      "404 Scenario not found",
      "405 Method not allowed",
      "500 Server error",
    ]);
    for (const item of apiErrorDocs) {
      expect(item.example).toHaveProperty("error");
    }
    expect(serverErrorMessages.map((entry) => entry.route)).toEqual([
      "POST /api/estimate",
      "POST /api/scenarios",
      "GET /api/scenarios",
      "GET /api/scenarios/:id",
    ]);
  });
});
