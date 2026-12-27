"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ComparisonRow } from "@/components/ComparisonRow";
import { LoadingPanel } from "@/components/LoadingPanel";
import { StateMessage } from "@/components/StateMessage";
import { buildCostRows, recommendedCostRow } from "@/lib/costRows";
import {
  formatHourList,
  hourListDifference,
  moneyAmountDifference,
  moneyDifference,
  numberDifference,
  percentPointDifference,
  ratioDifference,
  textDifference,
} from "@/lib/compare";
import { formatDateTime, formatINR, formatNumber, formatPercent } from "@/lib/format";
import { breakEvenResultLabel, mixedPlanLabel } from "@/lib/planSummary";
import { fetchScenario } from "@/lib/scenarioClient";
import type { Scenario } from "@/lib/scenarioTypes";

type FetchState =
  | { key: string; status: "loading" }
  | { key: string; status: "error"; title: string; message: string; canRetry: boolean }
  | { key: string; status: "ready"; a: Scenario; b: Scenario };

const primaryLink =
  "inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const secondaryLink =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

function yesNo(value: boolean): string {
  return value ? "Yes" : "No";
}

function invalidReason(a: string, b: string): { title: string; message: string } | null {
  if (!a && !b) {
    return {
      title: "Two scenarios are needed",
      message: "This page compares two saved scenarios with ?a=ID&b=ID in the address. Pick two from your saved scenarios instead.",
    };
  }
  if (!a || !b) {
    return {
      title: "One more scenario is needed",
      message: `This comparison link includes scenario ${a ? "A" : "B"} only. Pick both scenarios from your saved list to compare them.`,
    };
  }
  if (a === b) {
    return {
      title: "Choose two different scenarios",
      message: "Both sides of this comparison point to the same saved scenario. Pick a different scenario for one side.",
    };
  }
  return null;
}

function CompareSection({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">{title}</h2>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{intro}</p>
      <ul className="mt-3 space-y-2.5">{children}</ul>
    </section>
  );
}

function ScenarioHeaderCard({ side, scenario }: { side: "A" | "B"; scenario: Scenario }) {
  const href = `/scenario/${scenario.id}`;
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-700 text-xs font-semibold text-white"
        >
          {side}
        </span>
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Scenario {side}</span>
      </div>
      <Link
        href={href}
        className="mt-2.5 break-words rounded text-base font-semibold leading-6 text-slate-900 underline-offset-2 hover:text-sky-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
      >
        {scenario.name}
      </Link>
      <p className="mt-1 text-xs leading-5 text-slate-500">Saved {formatDateTime(scenario.createdAt)}</p>
      <p className="mt-2 text-sm font-medium text-slate-800">
        {scenario.result.recommendation.service} &middot; {scenario.result.recommendation.deployment}
      </p>
      <Link
        href={href}
        aria-label={`Open scenario ${side}: ${scenario.name}`}
        className="mt-2 inline-flex min-h-6 items-center self-start rounded py-1 text-xs font-semibold text-sky-700 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
      >
        Open scenario &rarr;
      </Link>
    </article>
  );
}

/**
 * Side-by-side comparison for /compare?a=ID&b=ID. Fetches both scenarios from
 * the API (each recomputed on read) and shows every metric as A, B and how B
 * differs from A. Missing/identical ids, 404s and server errors get clear states.
 */
export function CompareView() {
  const searchParams = useSearchParams();
  const a = (searchParams.get("a") ?? "").trim();
  const b = (searchParams.get("b") ?? "").trim();
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify([a, b, attempt]);
  const invalid = invalidReason(a, b);
  // State carries the request key it belongs to, so a new pair of ids or a retry
  // shows loading until the matching fetch resolves without setState in the effect body.
  const [state, setState] = useState<FetchState>({ key: "", status: "loading" });
  const current: FetchState = state.key === requestKey ? state : { key: requestKey, status: "loading" };

  useEffect(() => {
    if (invalidReason(a, b)) return;
    const controller = new AbortController();
    const key = requestKey;

    async function load() {
      try {
        const [resultA, resultB] = await Promise.all([
          fetchScenario(a, controller.signal),
          fetchScenario(b, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        if (!resultA.ok && resultA.status === 404) {
          setState({
            key,
            status: "error",
            title: "Scenario A was not found",
            message: "The first scenario in this comparison is not saved. It may have been mistyped, or the link is out of date.",
            canRetry: false,
          });
          return;
        }
        if (!resultB.ok && resultB.status === 404) {
          setState({
            key,
            status: "error",
            title: "Scenario B was not found",
            message: "The second scenario in this comparison is not saved. It may have been mistyped, or the link is out of date.",
            canRetry: false,
          });
          return;
        }
        if (!resultA.ok) {
          setState({ key, status: "error", title: "Could not load this comparison", message: resultA.error, canRetry: true });
          return;
        }
        if (!resultB.ok) {
          setState({ key, status: "error", title: "Could not load this comparison", message: resultB.error, canRetry: true });
          return;
        }
        setState({ key, status: "ready", a: resultA.data, b: resultB.data });
      } catch {
        if (!controller.signal.aborted) {
          setState({
            key,
            status: "error",
            title: "Could not load this comparison",
            message: "Could not reach the server. Check your connection and try again.",
            canRetry: true,
          });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [a, b, requestKey]);

  if (invalid) {
    return (
      <StateMessage
        title={invalid.title}
        actions={
          <>
            <Link href="/scenarios" className={primaryLink}>
              Choose saved scenarios
            </Link>
            <Link href="/" className={secondaryLink}>
              Plan a workload
            </Link>
          </>
        }
      >
        {invalid.message}
      </StateMessage>
    );
  }

  if (current.status === "loading") {
    return <LoadingPanel label="Loading comparison..." />;
  }

  if (current.status === "error") {
    return (
      <StateMessage
        tone="error"
        title={current.title}
        actions={
          <>
            {current.canRetry && (
              <button type="button" onClick={() => setAttempt((value) => value + 1)} className={primaryLink}>
                Try again
              </button>
            )}
            <Link href="/scenarios" className={current.canRetry ? secondaryLink : primaryLink}>
              Choose saved scenarios
            </Link>
          </>
        }
      >
        {current.message}
      </StateMessage>
    );
  }

  const scenarioA = current.a;
  const scenarioB = current.b;
  const resultA = scenarioA.result;
  const resultB = scenarioB.result;
  const rowsA = buildCostRows(resultA);
  const rowsB = buildCostRows(resultB);
  const recommendedA = recommendedCostRow(resultA);
  const recommendedB = recommendedCostRow(resultB);
  const costPairs = rowsA.map((rowA) => {
    const rowB = rowsB.find((row) => row.key === rowA.key);
    return { a: rowA, b: rowB ?? rowA };
  });

  const elasticityA = resultA.elasticity;
  const elasticityB = resultB.elasticity;
  const summaryA = resultA.summary;
  const summaryB = resultB.summary;
  const inputA = resultA.input;
  const inputB = resultB.input;
  const mixedLabelA = mixedPlanLabel(resultA.mixedPlan);
  const mixedLabelB = mixedPlanLabel(resultB.mixedPlan);
  const breakEvenA = breakEvenResultLabel(resultA.breakEven);
  const breakEvenB = breakEvenResultLabel(resultB.breakEven);

  return (
    <div className="space-y-8">
      <section aria-label="Compared scenarios">
        <div className="grid grid-cols-2 gap-3">
          <ScenarioHeaderCard side="A" scenario={scenarioA} />
          <ScenarioHeaderCard side="B" scenario={scenarioB} />
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Every row shows scenario A, scenario B and how B differs from A. All costs are simulated.
        </p>
      </section>

      <CompareSection
        title="At a glance"
        intro="The recommendation and the simulated monthly cost of the recommended option."
      >
        <ComparisonRow
          label="Service"
          a={resultA.recommendation.service}
          b={resultB.recommendation.service}
          difference={textDifference(resultA.recommendation.service, resultB.recommendation.service)}
        />
        <ComparisonRow
          label="Deployment"
          a={resultA.recommendation.deployment}
          b={resultB.recommendation.deployment}
          difference={textDifference(resultA.recommendation.deployment, resultB.recommendation.deployment)}
        />
        <ComparisonRow
          label="Recommended option"
          a={recommendedA.label}
          b={recommendedB.label}
          difference={textDifference(recommendedA.label, recommendedB.label)}
        />
        <ComparisonRow
          label="Recommended cost / month"
          a={formatINR(recommendedA.total)}
          b={formatINR(recommendedB.total)}
          difference={moneyDifference(recommendedA.total, recommendedB.total)}
        />
      </CompareSection>

      <CompareSection
        title="Workload and requirements"
        intro="Traffic is the 24-hour curve summary; requirements are the flags saved with each scenario."
      >
        <ComparisonRow
          label="Peak traffic"
          a={`${formatNumber(summaryA.peakRps)} req/s`}
          b={`${formatNumber(summaryB.peakRps)} req/s`}
          difference={numberDifference(summaryA.peakRps, summaryB.peakRps, "req/s")}
        />
        <ComparisonRow
          label="Average traffic"
          a={`${formatNumber(summaryA.averageRps)} req/s`}
          b={`${formatNumber(summaryB.averageRps)} req/s`}
          difference={numberDifference(summaryA.averageRps, summaryB.averageRps, "req/s")}
        />
        <ComparisonRow
          label="Users"
          a={formatNumber(inputA.users)}
          b={formatNumber(inputB.users)}
          difference={numberDifference(inputA.users, inputB.users, "users")}
        />
        <ComparisonRow
          label="Storage"
          a={`${formatNumber(inputA.storageGB)} GB`}
          b={`${formatNumber(inputB.storageGB)} GB`}
          difference={numberDifference(inputA.storageGB, inputB.storageGB, "GB")}
        />
        <ComparisonRow
          label="Data out / month"
          a={`${formatNumber(inputA.dataOutGB)} GB`}
          b={`${formatNumber(inputB.dataOutGB)} GB`}
          difference={numberDifference(inputA.dataOutGB, inputB.dataOutGB, "GB")}
        />
        <ComparisonRow
          label="Peak-to-average ratio"
          a={summaryA.peakToAverage === null ? "No traffic" : `${formatNumber(summaryA.peakToAverage)}x${summaryA.isBursty ? " (bursty)" : ""}`}
          b={summaryB.peakToAverage === null ? "No traffic" : `${formatNumber(summaryB.peakToAverage)}x${summaryB.isBursty ? " (bursty)" : ""}`}
          difference={ratioDifference(summaryA.peakToAverage, summaryB.peakToAverage)}
          hint="Bursty means peak traffic is at least 2x the average; zero traffic is never bursty."
        />
        <ComparisonRow
          label="Needs OS control"
          a={yesNo(inputA.needsOsControl)}
          b={yesNo(inputB.needsOsControl)}
          difference={textDifference(yesNo(inputA.needsOsControl), yesNo(inputB.needsOsControl))}
        />
        <ComparisonRow
          label="Data must stay on campus"
          a={yesNo(inputA.dataOnCampus)}
          b={yesNo(inputB.dataOnCampus)}
          difference={textDifference(yesNo(inputA.dataOnCampus), yesNo(inputB.dataOnCampus))}
        />
        <ComparisonRow
          label="Shared community"
          a={yesNo(inputA.sharedCommunity)}
          b={yesNo(inputB.sharedCommunity)}
          difference={textDifference(yesNo(inputA.sharedCommunity), yesNo(inputB.sharedCommunity))}
        />
      </CompareSection>

      <CompareSection
        title="Monthly simulated costs"
        intro="Totals per option for all nine choices. Storage and transfer are added only where that option's flag allows it; lower is cheaper."
      >
        {costPairs.map(({ a: rowA, b: rowB }) => (
          <ComparisonRow
            key={rowA.key}
            label={rowA.label}
            a={formatINR(rowA.total)}
            b={formatINR(rowB.total)}
            difference={moneyDifference(rowA.total, rowB.total)}
          />
        ))}
      </CompareSection>

      <CompareSection
        title="Elasticity simulator"
        intro="For the recommended IaaS size, how a fixed peak fleet compares with scaling through the day. Fixed-peak and scaled figures are compute only."
      >
        <ComparisonRow
          label="Benchmark IaaS size"
          a={`IaaS ${elasticityA.size}`}
          b={`IaaS ${elasticityB.size}`}
          difference={textDifference(elasticityA.size, elasticityB.size)}
        />
        <ComparisonRow
          label="Waste vs fixed peak"
          a={formatPercent(elasticityA.wastePercent)}
          b={formatPercent(elasticityB.wastePercent)}
          difference={percentPointDifference(elasticityA.wastePercent, elasticityB.wastePercent)}
        />
        <ComparisonRow
          label="Fixed at peak / month"
          a={formatINR(elasticityA.fixedCompute)}
          b={formatINR(elasticityB.fixedCompute)}
          difference={moneyDifference(elasticityA.fixedCompute, elasticityB.fixedCompute)}
        />
        <ComparisonRow
          label="Scaled on-demand / month"
          a={formatINR(elasticityA.scaledCompute)}
          b={formatINR(elasticityB.scaledCompute)}
          difference={moneyDifference(elasticityA.scaledCompute, elasticityB.scaledCompute)}
        />
        <ComparisonRow
          label="Saved by scaling / month"
          a={formatINR(elasticityA.savedByScaling)}
          b={formatINR(elasticityB.savedByScaling)}
          difference={moneyAmountDifference(elasticityA.savedByScaling, elasticityB.savedByScaling)}
        />
        <ComparisonRow
          label="SLA breach hours"
          a={formatHourList(elasticityA.breachHours)}
          b={formatHourList(elasticityB.breachHours)}
          difference={hourListDifference(elasticityA.breachHours, elasticityB.breachHours)}
        />
        <ComparisonRow
          label="Overloaded hours"
          a={formatHourList(elasticityA.overloadedHours)}
          b={formatHourList(elasticityB.overloadedHours)}
          difference={hourListDifference(elasticityA.overloadedHours, elasticityB.overloadedHours)}
        />
      </CompareSection>

      <CompareSection
        title="Mixed plan and break-even"
        intro="Bonus simulations: the cheapest blend of reserved and on-demand IaaS instances, and when on-premise cumulative cost first beats the cheapest single cloud option."
      >
        <ComparisonRow
          label="Cheapest mixed plan"
          a={mixedLabelA}
          b={mixedLabelB}
          difference={textDifference(mixedLabelA, mixedLabelB)}
        />
        <ComparisonRow
          label="Mixed plan / month"
          a={formatINR(resultA.mixedPlan.total)}
          b={formatINR(resultB.mixedPlan.total)}
          difference={moneyDifference(resultA.mixedPlan.total, resultB.mixedPlan.total)}
        />
        <ComparisonRow
          label="On-premise break-even"
          a={breakEvenA}
          b={breakEvenB}
          difference={textDifference(breakEvenA, breakEvenB)}
        />
      </CompareSection>

      <div className="flex flex-wrap gap-3">
        <Link href="/scenarios" className={secondaryLink}>
          All saved scenarios
        </Link>
        <Link href="/" className={primaryLink}>
          Plan a new workload
        </Link>
      </div>
    </div>
  );
}
