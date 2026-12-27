import { describe, expect, it } from "vitest";
import { estimate } from "@/lib/engine";
import { buildPdfReport, pdfFilename, pdfText, type PdfSection } from "@/lib/pdfReport";
import type { Scenario } from "@/lib/scenarioTypes";
import { makeWorkload } from "./helpers";

const createdAt = "2026-12-27T10:30:00.000Z";

function makeScenario(overrides: Partial<Scenario> = {}): Scenario {
  const result = estimate(makeWorkload());
  return {
    id: "11111111-1111-4111-8111-111111111111",
    name: overrides.name ?? "Example workload",
    createdAt,
    result,
    ...overrides,
  };
}

function allStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

function sectionByHeading(report: ReturnType<typeof buildPdfReport>, heading: string): PdfSection {
  const section = report.sections.find((entry) => entry.heading === heading);
  if (!section) throw new Error(`Missing section: ${heading}`);
  return section;
}

function keyValue(report: ReturnType<typeof buildPdfReport>, heading: string, label: string): string | undefined {
  const section = sectionByHeading(report, heading);
  if (section.kind !== "keyValues") throw new Error(`${heading} is not a key-value section`);
  return section.rows.find((row) => row.label === label)?.value;
}

describe("PDF text and filename helpers", () => {
  it("converts the rupee sign and other unsupported symbols to safe ASCII", () => {
    expect(pdfText("SaaS costs ₹15,000 vs ₹7,800")).toBe("SaaS costs Rs. 15,000 vs Rs. 7,800");
    expect(pdfText("2 × 4 · 36 — done…")).toBe("2 x 4 - 36 - done...");
    expect(pdfText("Café")).toBe("Cafe");
    expect(pdfText("हिंदी")).toMatch(/^[?\s]+$/);
    expect(pdfText("Plain ASCII")).toBe("Plain ASCII");
  });

  it("builds a safe, limited filename from the scenario name", () => {
    expect(pdfFilename("Example workload")).toBe("cloudwise-example-workload.pdf");
    expect(pdfFilename("  Café / Q3: ₹ plan!!!  ")).toBe("cloudwise-cafe-q3-plan.pdf");
    expect(pdfFilename("!!!")).toBe("cloudwise-scenario.pdf");
    expect(pdfFilename("")).toBe("cloudwise-scenario.pdf");
    expect(pdfFilename("A".repeat(100))).toBe(`cloudwise-${"a".repeat(48)}.pdf`);
  });
});

describe("PDF report content", () => {
  const scenario = makeScenario();
  const report = buildPdfReport(scenario, { shareUrl: "http://localhost:3000/scenario/test" });

  it("has the expected title, filename and subtitle and never contains the rupee glyph", () => {
    expect(report.filename).toBe("cloudwise-example-workload.pdf");
    expect(report.title).toBe("CloudWise - Simulated cost report");
    expect(report.subtitleLines[0]).toBe("Example workload");
    expect(report.subtitleLines.some((line) => line.includes("Share link: http://localhost:3000/scenario/test"))).toBe(true);
    expect(report.subtitleLines).toContain("All costs are simulated. ABES Cloud is a fictional provider.");
    for (const text of allStrings(report)) {
      expect(text).not.toContain("₹");
      expect(text).toMatch(/^[\x20-\x7E]*$/);
    }
  });

  it("lists the six sections in order with the fixture numbers", () => {
    expect(report.sections.map((section) => section.heading)).toEqual([
      "Recommendation",
      "Workload summary",
      "Monthly simulated costs",
      "Elasticity simulator",
      "Bonus: Mixed plan",
      "Bonus: Break-even against on-premise",
    ]);

    const recommendation = sectionByHeading(report, "Recommendation");
    expect(recommendation.kind).toBe("paragraphs");
    if (recommendation.kind === "paragraphs") {
      expect(recommendation.paragraphs[0]).toContain("Service: PaaS");
      expect(recommendation.paragraphs[1]).toContain("Deployment: Public");
      expect(recommendation.paragraphs.some((line) => line.includes("Rs. "))).toBe(true);
    }

    expect(keyValue(report, "Workload summary", "Users")).toBe("100");
    expect(keyValue(report, "Workload summary", "Peak traffic")).toBe("300 req/s");
    expect(keyValue(report, "Workload summary", "Peak-to-average ratio")).toBe("2.35x (bursty)");
    expect(keyValue(report, "Workload summary", "Shared community")).toBe("No");

    const costs = sectionByHeading(report, "Monthly simulated costs");
    expect(costs.kind).toBe("costTable");
    if (costs.kind === "costTable") {
      expect(costs.columns).toEqual(["Option", "Compute", "Storage", "Transfer", "Total / month"]);
      expect(costs.rows).toHaveLength(9);
      expect(costs.rows[0].cells).toEqual([
        "IaaS Small - on-demand",
        "Rs. 6,720",
        "Rs. 100",
        "Rs. 500",
        "Rs. 7,320",
      ]);
      const recommended = costs.rows.filter((row) => row.highlight);
      expect(recommended).toHaveLength(1);
      expect(recommended[0].cells[0]).toBe("PaaS (recommended)");
      expect(recommended[0].cells[4]).toBe("Rs. 7,800");
    }

    expect(keyValue(report, "Elasticity simulator", "Waste vs fixed peak")).toBe("53.33%");
    expect(keyValue(report, "Elasticity simulator", "Saved by scaling / month")).toBe("Rs. 7,680");
    expect(keyValue(report, "Elasticity simulator", "SLA breach hours")).toBe("8, 12");
    expect(keyValue(report, "Elasticity simulator", "Overloaded hours")).toBe("8");

    expect(keyValue(report, "Bonus: Mixed plan", "Cheapest mix")).toBe(
      "IaaS Small, 1 reserved + burst on-demand",
    );
    expect(keyValue(report, "Bonus: Mixed plan", "Mixed plan total / month")).toBe("Rs. 6,168");
    expect(keyValue(report, "Bonus: Mixed plan", "vs cheapest on-demand IaaS")).toBe(
      "Rs. 7,320/month (saves Rs. 1,152/month)",
    );
    expect(keyValue(report, "Bonus: Mixed plan", "vs cheapest all-reserved IaaS")).toBe(
      "Rs. 9,240/month (saves Rs. 3,072/month)",
    );

    expect(keyValue(report, "Bonus: Break-even against on-premise", "Break-even")).toBe("Not within 36 months");
    expect(keyValue(report, "Bonus: Break-even against on-premise", "Cheapest cloud option")).toBe(
      "IaaS Small (on-demand)",
    );
    expect(keyValue(report, "Bonus: Break-even against on-premise", "Cheapest cloud / month")).toBe("Rs. 7,320");
  });

  it("sanitises the scenario name and share URL and supports a break-even month", () => {
    const scenarioWithRupee = makeScenario({ name: "Café ₹ Q3" });
    const modified = {
      ...scenarioWithRupee,
      result: structuredClone(scenarioWithRupee.result),
    };
    modified.result.breakEven.breakEvenMonth = 14;

    const custom = buildPdfReport(modified, { shareUrl: "http://localhost:3000/scenario/x?name=₹" });
    expect(custom.filename).toBe("cloudwise-cafe-q3.pdf");
    expect(custom.subtitleLines[0]).toBe("Cafe Rs. Q3");
    expect(custom.subtitleLines.some((line) => line.includes("name=Rs."))).toBe(true);
    for (const text of allStrings(custom)) expect(text).not.toContain("₹");
    expect(keyValue(custom, "Bonus: Break-even against on-premise", "Break-even")).toBe("Month 14");
    expect(keyValue(custom, "Bonus: Break-even against on-premise", "Break-even")).not.toBe("Not within 36 months");
    expect(
      sectionByHeading(custom, "Bonus: Break-even against on-premise").kind === "keyValues"
        ? (sectionByHeading(custom, "Bonus: Break-even against on-premise") as Extract<PdfSection, { kind: "keyValues" }>).note
        : "",
    ).toContain("first lower in month 14");
  });

  it("handles zero traffic wording in the workload summary", () => {
    const zero = makeScenario();
    zero.result = estimate(makeWorkload({ traffic: Array.from({ length: 24 }, () => 0), storageGB: 0, dataOutGB: 0 }));
    const zeroReport = buildPdfReport(zero);
    expect(keyValue(zeroReport, "Workload summary", "Peak-to-average ratio")).toBe("No traffic");
    expect(keyValue(zeroReport, "Elasticity simulator", "SLA breach hours")).toBe("None");
    expect(keyValue(zeroReport, "Elasticity simulator", "Overloaded hours")).toBe("None");
    expect(keyValue(zeroReport, "Bonus: Break-even against on-premise", "Break-even")).toBe("Not within 36 months");
  });
});
