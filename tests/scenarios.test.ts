import { describe, expect, it } from "vitest";
import { estimate } from "@/lib/engine";
import { rowToScenario, rowsToScenarios } from "@/lib/scenarios";
import { makeWorkload } from "./helpers";

describe("stored rows to API scenarios", () => {
  const workload = makeWorkload();
  const createdAt = "2026-12-27T10:30:00.000Z";

  it("recomputes the result from the stored input instead of trusting stored output", () => {
    const scenario = rowToScenario({
      id: "abc-123",
      name: "ignored column value",
      input: JSON.stringify(workload),
      created_at: new Date(createdAt),
    });

    expect(scenario.id).toBe("abc-123");
    expect(scenario.name).toBe("Fixture workload");
    expect(scenario.createdAt).toBe(createdAt);
    expect(scenario.result).toEqual(estimate(workload));
    expect(scenario.result.recommendation).toMatchObject({ service: "PaaS", deployment: "Public" });
    expect(scenario.result.costs.paas.total).toBe(7800);
  });

  it("accepts JSONB already parsed into an object and a string timestamp", () => {
    const scenario = rowToScenario({
      id: "parsed-object",
      name: "Fixture workload",
      input: workload,
      created_at: createdAt,
    });
    expect(scenario.id).toBe("parsed-object");
    expect(scenario.result.elasticity.savedByScaling).toBe(7680);
    expect(scenario.createdAt).toBe(createdAt);
  });

  it("uses the trimmed name and defaults from the shared schema", () => {
    const scenario = rowToScenario({
      id: "trimmed",
      name: "  Padded name  ",
      input: { ...workload, name: "  Padded name  ", sharedCommunity: undefined },
      created_at: createdAt,
    });
    expect(scenario.name).toBe("Padded name");
    expect(scenario.result.input.sharedCommunity).toBe(false);
  });

  it("maps a list of rows in order", () => {
    const rows = [
      { id: "one", name: "Fixture workload", input: workload, created_at: createdAt },
      { id: "two", name: "OS workload", input: JSON.stringify(makeWorkload({ name: "OS workload", needsOsControl: true })), created_at: createdAt },
    ];
    const scenarios = rowsToScenarios(rows);
    expect(scenarios.map((scenario) => scenario.id)).toEqual(["one", "two"]);
    expect(scenarios[1].result.recommendation.service).toBe("IaaS");
  });

  it("throws for corrupt stored JSON, invalid inputs or invalid timestamps", () => {
    expect(() =>
      rowToScenario({ id: "bad-json", name: "Bad", input: "{not json", created_at: createdAt }),
    ).toThrow("not valid JSON");
    expect(() =>
      rowToScenario({ id: "bad-input", name: "Bad", input: { name: "Bad", users: 0 }, created_at: createdAt }),
    ).toThrow();
    expect(() =>
      rowToScenario({ id: "bad-date", name: "Fixture workload", input: workload, created_at: "not a date" }),
    ).toThrow("invalid created_at");
  });
});
