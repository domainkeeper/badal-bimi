import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  insertScenario: vi.fn(),
  listScenarioRows: vi.fn(),
  getScenarioRow: vi.fn(),
}));

import {
  DELETE as estimateDelete,
  GET as estimateGet,
  OPTIONS as estimateOptions,
  PATCH as estimatePatch,
  POST as estimatePost,
  PUT as estimatePut,
} from "@/app/api/estimate/route";
import {
  DELETE as deleteScenarios,
  GET as listScenarios,
  OPTIONS as optionsScenarios,
  PATCH as patchScenarios,
  POST as createScenario,
  PUT as putScenarios,
} from "@/app/api/scenarios/route";
import {
  DELETE as deleteScenario,
  GET as getScenario,
  OPTIONS as optionsScenario,
  PATCH as patchScenario,
  POST as postScenario,
  PUT as putScenario,
} from "@/app/api/scenarios/[id]/route";
import { getScenarioRow, insertScenario, listScenarioRows, type ScenarioRow } from "@/lib/db";
import type { WorkloadInput } from "@/lib/schema";
import { fixtureTraffic, makeWorkload } from "./helpers";

const insertMock = vi.mocked(insertScenario);
const listMock = vi.mocked(listScenarioRows);
const getMock = vi.mocked(getScenarioRow);

const validInput: WorkloadInput = {
  name: "Fixture workload",
  users: 100,
  traffic: fixtureTraffic,
  storageGB: 50,
  dataOutGB: 100,
  needsOsControl: false,
  dataOnCampus: false,
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function postRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function rawPostRequest(path: string, body: string): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

function idContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

function fixtureRow(overrides: Partial<ScenarioRow> = {}): ScenarioRow {
  const workload = makeWorkload();
  return {
    id: "row-1",
    name: workload.name,
    input: workload,
    created_at: new Date("2026-12-27T10:30:00.000Z"),
    ...overrides,
  };
}

function quietConsoleError() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

async function expectMethodNotAllowed(response: Response, allow: string) {
  expect(response.status).toBe(405);
  expect(response.headers.get("allow")).toBe(allow);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ error: "Method not allowed" });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/estimate", () => {
  it("returns the full estimate for the fixture without saving", async () => {
    const response = await estimatePost(postRequest("/api/estimate", validInput));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json();
    expect(body.input).toMatchObject({ name: "Fixture workload", sharedCommunity: false });
    expect(body.recommendation).toMatchObject({ service: "PaaS", deployment: "Public" });
    expect(body.costs.paas.total).toBe(7800);
    expect(body.costs.iaas[0].onDemand.total).toBe(7320);
    expect(body.mixedPlan).toMatchObject({ size: "Small", reservedCount: 1, total: 6168 });
    expect(body.breakEven.breakEvenMonth).toBeNull();
    expect(body.elasticity.savedByScaling).toBe(7680);
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("trims the name and defaults sharedCommunity to false", async () => {
    const response = await estimatePost(postRequest("/api/estimate", { ...validInput, name: "  Padded  " }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.input.name).toBe("Padded");
    expect(body.input.sharedCommunity).toBe(false);
  });

  it("returns 400 with field details for an invalid workload", async () => {
    const response = await estimatePost(
      postRequest("/api/estimate", {
        ...validInput,
        name: " ",
        users: -5,
        traffic: fixtureTraffic.slice(0, 23),
        storageGB: -1,
        dataOutGB: "lots",
        needsOsControl: "yes",
      }),
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Invalid workload");
    const paths = body.details.map((detail: { path: string }) => detail.path);
    expect(paths).toEqual(expect.arrayContaining(["name", "users", "traffic", "storageGB", "dataOutGB", "needsOsControl"]));
    expect(body.details).toContainEqual({ path: "users", message: "Users must be at least 1" });
    expect(body.details).toContainEqual({ path: "traffic", message: "Traffic must have exactly 24 hourly values" });
    expect(body.details).toContainEqual({ path: "needsOsControl", message: "Choose true or false for OS control" });
  });

  it("reports the index of an invalid hourly traffic value", async () => {
    const traffic = [...fixtureTraffic];
    traffic[5] = -2;
    traffic[17] = 200000;
    const response = await estimatePost(postRequest("/api/estimate", { ...validInput, traffic }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.details).toContainEqual({ path: "traffic.5", message: "Traffic cannot be negative" });
    expect(body.details).toContainEqual({ path: "traffic.17", message: "Traffic cannot exceed 100000 req/s" });
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await estimatePost(rawPostRequest("/api/estimate", "{not json"));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body).toEqual({
      error: "Invalid JSON body",
      details: [{ path: "body", message: "Request body must be valid JSON." }],
    });
  });

  it("returns 400 with a body detail when the JSON is not an object", async () => {
    for (const value of ["null", "[]", "\"text\"", "42"]) {
      const response = await estimatePost(rawPostRequest("/api/estimate", value));
      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.error).toBe("Invalid workload");
      expect(body.details).toContainEqual({ path: "body", message: expect.any(String) });
    }
  });

  it("ignores unknown extra fields", async () => {
    const response = await estimatePost(postRequest("/api/estimate", { ...validInput, notes: "ignored" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.input).not.toHaveProperty("notes");
    expect(body.input).toMatchObject({ name: "Fixture workload", sharedCommunity: false });
  });

  it("answers unsupported methods with 405, Allow and the JSON error shape", async () => {
    await expectMethodNotAllowed(estimateGet(), "POST");
    await expectMethodNotAllowed(estimatePut(), "POST");
    await expectMethodNotAllowed(estimatePatch(), "POST");
    await expectMethodNotAllowed(estimateDelete(), "POST");
    await expectMethodNotAllowed(estimateOptions(), "POST");
  });
});

describe("POST /api/scenarios", () => {
  it("validates, saves the trimmed workload under a random UUID and returns 201", async () => {
    insertMock.mockResolvedValue(undefined);
    const response = await createScenario(
      postRequest("/api/scenarios", { ...validInput, name: "  Saved fixture  ", sharedCommunity: undefined }),
    );
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json();
    expect(body.id).toMatch(uuidPattern);
    expect(Object.keys(body)).toEqual(["id"]);
    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(insertMock).toHaveBeenCalledWith(body.id, makeWorkload({ name: "Saved fixture" }));
  });

  it("generates a different id for every save", async () => {
    insertMock.mockResolvedValue(undefined);
    const first = await (await createScenario(postRequest("/api/scenarios", validInput))).json();
    const second = await (await createScenario(postRequest("/api/scenarios", validInput))).json();
    expect(first.id).not.toBe(second.id);
    expect(insertMock).toHaveBeenCalledTimes(2);
  });

  it("does not touch the database for an invalid workload", async () => {
    const response = await createScenario(postRequest("/api/scenarios", { ...validInput, users: 0 }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("Invalid workload");
    expect(body.details).toContainEqual({ path: "users", message: "Users must be at least 1" });
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("returns a generic 500 when saving fails and logs the real error", async () => {
    const consoleError = quietConsoleError();
    insertMock.mockRejectedValueOnce(new Error("password authentication failed for user secret"));
    const response = await createScenario(postRequest("/api/scenarios", validInput));
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ error: "Could not save the scenario. Please try again." });
    expect(text).not.toContain("password");
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("answers unsupported methods with 405 and lists GET, POST", async () => {
    await expectMethodNotAllowed(putScenarios(), "GET, POST");
    await expectMethodNotAllowed(patchScenarios(), "GET, POST");
    await expectMethodNotAllowed(deleteScenarios(), "GET, POST");
    await expectMethodNotAllowed(optionsScenarios(), "GET, POST");
  });
});

describe("GET /api/scenarios", () => {
  it("recomputes each stored row and lists newest-first order as returned by the database", async () => {
    const osWorkload = makeWorkload({ name: "OS workload", needsOsControl: true });
    listMock.mockResolvedValueOnce([
      fixtureRow({ id: "newer" }),
      { id: "older", name: osWorkload.name, input: JSON.stringify(osWorkload), created_at: "2026-12-26T09:00:00.000Z" },
    ]);

    const response = await listScenarios();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.scenarios).toHaveLength(2);
    expect(body.scenarios[0]).toMatchObject({ id: "newer", name: "Fixture workload", createdAt: "2026-12-27T10:30:00.000Z" });
    expect(body.scenarios[0].result.costs.paas.total).toBe(7800);
    expect(body.scenarios[1]).toMatchObject({ id: "older", name: "OS workload", createdAt: "2026-12-26T09:00:00.000Z" });
    expect(body.scenarios[1].result.recommendation.service).toBe("IaaS");
  });

  it("returns an empty list when nothing is saved", async () => {
    listMock.mockResolvedValueOnce([]);
    const response = await listScenarios();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ scenarios: [] });
  });

  it("returns a generic 500 when the database fails", async () => {
    const consoleError = quietConsoleError();
    listMock.mockRejectedValueOnce(new Error("fetch failed: secret host"));
    const response = await listScenarios();
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ error: "Could not load saved scenarios. Please try again." });
    expect(text).not.toContain("secret host");
    consoleError.mockRestore();
  });
});

describe("GET /api/scenarios/:id", () => {
  it("returns the scenario with a recomputed result", async () => {
    getMock.mockResolvedValueOnce(fixtureRow({ id: "abc-123" }));
    const response = await getScenario(new Request("http://localhost/api/scenarios/abc-123"), idContext("abc-123"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const body = await response.json();
    expect(body).toMatchObject({ id: "abc-123", name: "Fixture workload", createdAt: "2026-12-27T10:30:00.000Z" });
    expect(body.result.recommendation).toMatchObject({ service: "PaaS", deployment: "Public" });
    expect(body.result.costs.paas.total).toBe(7800);
    expect(getMock).toHaveBeenCalledWith("abc-123");
  });

  it("returns 404 for an unknown id", async () => {
    getMock.mockResolvedValueOnce(null);
    const response = await getScenario(new Request("http://localhost/api/scenarios/missing"), idContext("missing"));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Scenario not found" });
  });

  it("returns 404 without querying for an over-long id", async () => {
    const response = await getScenario(
      new Request("http://localhost/api/scenarios/long"),
      idContext("x".repeat(101)),
    );
    expect(response.status).toBe(404);
    expect(getMock).not.toHaveBeenCalled();
  });

  it("returns a generic 500 when the lookup fails", async () => {
    const consoleError = quietConsoleError();
    getMock.mockRejectedValueOnce(new Error("connection terminated: internal detail"));
    const response = await getScenario(new Request("http://localhost/api/scenarios/abc"), idContext("abc"));
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(JSON.parse(text)).toEqual({ error: "Could not load this scenario. Please try again." });
    expect(text).not.toContain("internal detail");
    consoleError.mockRestore();
  });

  it("returns a generic 500 when a stored row is corrupt", async () => {
    const consoleError = quietConsoleError();
    getMock.mockResolvedValueOnce(fixtureRow({ input: "{bad json" }));
    const response = await getScenario(new Request("http://localhost/api/scenarios/corrupt"), idContext("corrupt"));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not load this scenario. Please try again." });
    consoleError.mockRestore();
  });

  it("answers unsupported methods with 405 and allows GET only", async () => {
    await expectMethodNotAllowed(postScenario(), "GET");
    await expectMethodNotAllowed(putScenario(), "GET");
    await expectMethodNotAllowed(patchScenario(), "GET");
    await expectMethodNotAllowed(deleteScenario(), "GET");
    await expectMethodNotAllowed(optionsScenario(), "GET");
  });
});
