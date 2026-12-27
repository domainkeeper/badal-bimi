import { daysPerMonth, monthHours, onPrem, reservedDiscountPercent, targetUtilisationPercent } from "@/config/rates";
import { buildCostRows } from "@/lib/costRows";
import type { EstimateResult } from "@/lib/engine";
import { formatDateTime, formatNumber, formatPercent, formatRs } from "@/lib/format";
import {
  breakEvenResultLabel,
  breakEvenSentence,
  compareMixedPlan,
  mixedPlanLabel,
} from "@/lib/planSummary";
import type { Scenario } from "@/lib/scenarioTypes";

/**
 * Pure report model for the PDF export. It contains the same numbers as the
 * screen, but money uses "Rs." because jsPDF's built-in fonts lack the rupee
 * glyph. lib/pdf.ts only lays this structure out; tests check the content here.
 */

export interface PdfKeyValueRow {
  label: string;
  value: string;
}

export interface PdfCostTableRow {
  cells: string[];
  highlight?: boolean;
}

export type PdfSection =
  | { kind: "paragraphs"; heading: string; paragraphs: string[] }
  | { kind: "keyValues"; heading: string; rows: PdfKeyValueRow[]; note?: string }
  | { kind: "costTable"; heading: string; columns: string[]; rows: PdfCostTableRow[]; note?: string };

export interface PdfReport {
  filename: string;
  title: string;
  subtitleLines: string[];
  sections: PdfSection[];
  footerNote: string;
}

/**
 * Make text safe for jsPDF's built-in Helvetica (WinAnsi): rupee -> "Rs.",
 * symbols -> ASCII words, accents decomposed, anything else -> "?".
 */
export function pdfText(text: string): string {
  const replacements: Array<[RegExp, string]> = [
    [/₹\s*/g, "Rs. "],
    [/[×✕]/g, "x"],
    [/[·•]/g, "-"],
    [/[–—−]/g, "-"],
    [/[’‘]/g, "'"],
    [/[“”]/g, '"'],
    [/…/g, "..."],
    [/\u00a0/g, " "],
    [/Σ/g, "sum"],
    [/≤/g, "<="],
    [/≥/g, ">="],
    [/→/g, "->"],
  ];

  let result = text;
  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }
  return result
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E]/g, "?");
}

/** Lowercase ASCII filename stem from the scenario name, at most 48 characters. */
export function pdfFilename(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return `cloudwise-${slug || "scenario"}.pdf`;
}

function listHours(hours: number[]): string {
  return hours.length === 0 ? "None" : hours.join(", ");
}

function yesNo(value: boolean): string {
  return value ? "Yes" : "No";
}

function savingsText(baseTotal: number, saved: number): string {
  return saved > 0
    ? `${formatRs(baseTotal)}/month (saves ${formatRs(saved)}/month)`
    : `${formatRs(baseTotal)}/month (same total)`;
}

function buildSections(result: EstimateResult): PdfSection[] {
  const { recommendation, summary, input, elasticity, mixedPlan, breakEven } = result;
  const mixedComparison = compareMixedPlan(result);
  const usablePerInstance = Math.floor((elasticity.capacityRps * targetUtilisationPercent) / 100);
  const costRows = buildCostRows(result);

  const recommendationParagraphs = [
    `Service: ${recommendation.service} - ${recommendation.serviceReason}`,
    `Deployment: ${recommendation.deployment} - ${recommendation.deploymentReason}`,
    ...recommendation.assumptions.map((assumption) => `Assumption: ${assumption}`),
  ];

  const workloadSection: PdfSection = {
    kind: "keyValues",
    heading: "Workload summary",
    rows: [
      { label: "Name", value: input.name },
      { label: "Users", value: formatNumber(input.users) },
      { label: "Peak traffic", value: `${formatNumber(summary.peakRps)} req/s` },
      { label: "Average traffic", value: `${formatNumber(summary.averageRps)} req/s` },
      { label: "Total hourly traffic", value: `${formatNumber(summary.totalRps)} req/s summed over 24 hours` },
      {
        label: "Peak-to-average ratio",
        value:
          summary.peakToAverage === null
            ? "No traffic"
            : `${formatNumber(summary.peakToAverage)}x (${summary.isBursty ? "bursty" : "not bursty"})`,
      },
      { label: "Storage", value: `${formatNumber(input.storageGB)} GB` },
      { label: "Data out / month", value: `${formatNumber(input.dataOutGB)} GB` },
      { label: "Needs OS control", value: yesNo(input.needsOsControl) },
      { label: "Data must stay on campus", value: yesNo(input.dataOnCampus) },
      { label: "Shared community", value: yesNo(input.sharedCommunity) },
    ],
  };

  const costSection: PdfSection = {
    kind: "costTable",
    heading: "Monthly simulated costs",
    columns: ["Option", "Compute", "Storage", "Transfer", "Total / month"],
    rows: costRows.map((row) => ({
      cells: [
        row.recommended ? `${row.label} (recommended)` : row.label,
        formatRs(row.compute),
        formatRs(row.storage),
        formatRs(row.transfer),
        formatRs(row.total),
      ],
      highlight: row.recommended,
    })),
    note: "IaaS, reserved IaaS and PaaS add storage and data transfer out to compute; SaaS and on-premise exclude them. All amounts are simulated monthly costs in Indian rupees.",
  };

  const elasticitySection: PdfSection = {
    kind: "keyValues",
    heading: "Elasticity simulator",
    rows: [
      { label: "Benchmark IaaS size", value: `IaaS ${elasticity.size}` },
      {
        label: "Usable load per instance",
        value: `${formatNumber(usablePerInstance)} req/s (${formatNumber(elasticity.capacityRps)} req/s capacity at ${targetUtilisationPercent}% target)`,
      },
      { label: "Waste vs fixed peak", value: formatPercent(elasticity.wastePercent) },
      { label: "Fixed at peak / month", value: formatRs(elasticity.fixedCompute) },
      { label: "Scaled on-demand / month", value: formatRs(elasticity.scaledCompute) },
      { label: "Saved by scaling / month", value: formatRs(elasticity.savedByScaling) },
      { label: "SLA breach hours", value: listHours(elasticity.breachHours) },
      { label: "Overloaded hours", value: listHours(elasticity.overloadedHours) },
    ],
    note: `Fixed-peak and scaled figures are compute only. The 24-hour curve repeats and the second simulated day is reported. Breach = serving < needed; overloaded = traffic above 100% of serving capacity.`,
  };

  const mixedSection: PdfSection = {
    kind: "keyValues",
    heading: "Bonus: Mixed plan",
    rows: [
      { label: "Cheapest mix", value: mixedPlanLabel(mixedPlan) },
      {
        label: "Instance price",
        value: `${formatRs(mixedPlan.pricePerHour)}/instance-hour; reserved instances are billed at ${100 - reservedDiscountPercent}% for all ${monthHours} hours`,
      },
      { label: "Peak needed", value: `${mixedPlan.peakNeeded} instance(s)` },
      { label: "Compute / month", value: formatRs(mixedPlan.compute) },
      { label: "Storage / month", value: formatRs(mixedPlan.storage) },
      { label: "Transfer / month", value: formatRs(mixedPlan.transfer) },
      { label: "Mixed plan total / month", value: formatRs(mixedPlan.total) },
      {
        label: "vs cheapest on-demand IaaS",
        value: savingsText(mixedComparison.onDemandTotal, mixedComparison.savedVsOnDemand),
      },
      {
        label: "vs cheapest all-reserved IaaS",
        value: savingsText(mixedComparison.reservedTotal, mixedComparison.savedVsReserved),
      },
    ],
    note: `Compute = r x price x ${100 - reservedDiscountPercent}% x ${monthHours} + ${daysPerMonth} x price x sum(max(0, needed[h] - r)). Cheapest is chosen over every size and every r from 0 to peak needed.`,
  };

  const breakEvenSection: PdfSection = {
    kind: "keyValues",
    heading: "Bonus: Break-even against on-premise",
    rows: [
      {
        label: "On-premise servers",
        value: `${breakEven.onPremServers} server(s) for ${formatNumber(summary.peakRps)} req/s peak (1 server equivalent to ${onPrem.equivalent})`,
      },
      { label: "On-premise upfront", value: formatRs(breakEven.onPremUpfront) },
      { label: "On-premise running / month", value: formatRs(breakEven.onPremMonthlyRunning) },
      { label: "Cheapest cloud option", value: breakEven.cloudLabel },
      { label: "Cheapest cloud / month", value: formatRs(breakEven.cloudMonthly) },
      { label: "Break-even", value: breakEvenResultLabel(breakEven) },
    ],
    note: `${breakEvenSentence(breakEven)} On-premise cumulative = upfront + running x month; cloud cumulative = cheapest cloud monthly total x month, for months 1 to ${breakEven.months.length}. The mixed plan is not included. All costs are simulated.`,
  };

  return [
    { kind: "paragraphs", heading: "Recommendation", paragraphs: recommendationParagraphs },
    workloadSection,
    costSection,
    elasticitySection,
    mixedSection,
    breakEvenSection,
  ];
}

function sanitiseSection(section: PdfSection): PdfSection {
  if (section.kind === "paragraphs") {
    return {
      ...section,
      heading: pdfText(section.heading),
      paragraphs: section.paragraphs.map(pdfText),
    };
  }
  if (section.kind === "keyValues") {
    return {
      ...section,
      heading: pdfText(section.heading),
      rows: section.rows.map((row) => ({ label: pdfText(row.label), value: pdfText(row.value) })),
      note: section.note ? pdfText(section.note) : undefined,
    };
  }
  return {
    ...section,
    heading: pdfText(section.heading),
    columns: section.columns.map(pdfText),
    rows: section.rows.map((row) => ({ ...row, cells: row.cells.map(pdfText) })),
    note: section.note ? pdfText(section.note) : undefined,
  };
}

export function buildPdfReport(scenario: Scenario, options?: { shareUrl?: string }): PdfReport {
  const subtitleLines = [
    scenario.name,
    `Saved ${formatDateTime(scenario.createdAt)}`,
    ...(options?.shareUrl ? [`Share link: ${options.shareUrl}`] : []),
    "All costs are simulated. ABES Cloud is a fictional provider.",
  ];

  return {
    filename: pdfFilename(scenario.name),
    title: "CloudWise - Simulated cost report",
    subtitleLines: subtitleLines.map(pdfText),
    sections: buildSections(scenario.result).map(sanitiseSection),
    footerNote: "CloudWise - Cloud Hackathon 2026, Problem 2. All costs are simulated.",
  };
}
