import { estimate } from "@/lib/engine";
import type { ScenarioRow } from "@/lib/db";
import type { Scenario } from "@/lib/scenarioTypes";
import { workloadSchema } from "@/lib/schema";

/**
 * Turn stored rows into API scenarios. Only the workload input is stored, so
 * the recommendation, costs and elasticity are recomputed here on every read.
 */

function storedInput(input: unknown): unknown {
  if (typeof input !== "string") return input;
  try {
    return JSON.parse(input);
  } catch {
    throw new Error("Stored scenario input is not valid JSON");
  }
}

/** Validate the stored input with the shared schema and run estimate(). */
export function rowToScenario(row: ScenarioRow): Scenario {
  const workload = workloadSchema.parse(storedInput(row.input));
  const created = new Date(row.created_at);
  if (Number.isNaN(created.getTime())) {
    throw new Error("Stored scenario has an invalid created_at");
  }

  return {
    id: row.id,
    name: workload.name,
    createdAt: created.toISOString(),
    result: estimate(workload),
  };
}

export function rowsToScenarios(rows: ScenarioRow[]): Scenario[] {
  return rows.map(rowToScenario);
}
