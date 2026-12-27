import { describe, expect, it } from "vitest";
import { estimate } from "@/lib/engine";
import { buildScenarioPdf } from "@/lib/pdf";
import { buildPdfReport } from "@/lib/pdfReport";
import type { Scenario } from "@/lib/scenarioTypes";
import { makeWorkload } from "./helpers";

function fixtureScenario(): Scenario {
  const result = estimate(makeWorkload());
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: "Example workload",
    createdAt: "2026-12-27T10:30:00.000Z",
    result,
  };
}

describe("PDF renderer", () => {
  it("renders the fixture report as a multi-page PDF with no rupee glyph", () => {
    const report = buildPdfReport(fixtureScenario(), {
      shareUrl: "http://localhost:3000/scenario/11111111-1111-4111-8111-111111111111",
    });
    const doc = buildScenarioPdf(report);
    const output = doc.output();

    expect(output.startsWith("%PDF-")).toBe(true);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    expect(output.length).toBeGreaterThan(5000);
    expect(output).not.toContain("₹");
  });

  it("renders a long workload name and a break-even month without throwing", () => {
    const scenario = fixtureScenario();
    scenario.name = "A very long scenario name that needs wrapping across several lines in the PDF header and still fits safely inside the page margins";
    const result = structuredClone(scenario.result);
    result.breakEven.breakEvenMonth = 14;
    scenario.result = result;

    const doc = buildScenarioPdf(buildPdfReport(scenario));
    const output = doc.output();
    expect(output.startsWith("%PDF-")).toBe(true);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  });
});
