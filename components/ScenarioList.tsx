"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingPanel } from "@/components/LoadingPanel";
import { StateMessage } from "@/components/StateMessage";
import { recommendedCostRow } from "@/lib/costRows";
import { formatDateTime, formatINR, formatNumber } from "@/lib/format";
import { fetchScenarios } from "@/lib/scenarioClient";
import type { Scenario } from "@/lib/scenarioTypes";

type ListState =
  | { attempt: number; status: "loading" }
  | { attempt: number; status: "error"; message: string }
  | { attempt: number; status: "ready"; scenarios: Scenario[] };

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const secondaryButton =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const disabledButton =
  "inline-flex cursor-not-allowed items-center justify-center rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400";

/**
 * Saved scenarios list: fetches GET /api/scenarios, shows loading, empty and
 * error states, and lets the visitor tick two scenarios (A then B) to compare.
 */
export function ScenarioList() {
  const [attempt, setAttempt] = useState(0);
  // State records the attempt it belongs to, so a retry renders loading right
  // away without calling setState synchronously inside the effect.
  const [state, setState] = useState<ListState>({ attempt: -1, status: "loading" });
  const current: ListState = state.attempt === attempt ? state : { attempt, status: "loading" };
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const result = await fetchScenarios(controller.signal);
        if (controller.signal.aborted) return;
        if (result.ok) {
          setState({ attempt, status: "ready", scenarios: result.data });
          setSelected((previous) => previous.filter((id) => result.data.some((scenario) => scenario.id === id)));
        } else {
          setState({ attempt, status: "error", message: result.error });
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ attempt, status: "error", message: "Could not load saved scenarios. Please try again." });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [attempt]);

  if (current.status === "loading") {
    return <LoadingPanel label="Loading saved scenarios..." />;
  }

  if (current.status === "error") {
    return (
      <StateMessage
        tone="error"
        title="Could not load saved scenarios"
        actions={
          <button type="button" onClick={() => setAttempt((value) => value + 1)} className={primaryButton}>
            Try again
          </button>
        }
      >
        {current.message}
      </StateMessage>
    );
  }

  const { scenarios } = current;

  if (scenarios.length === 0) {
    return (
      <StateMessage
        title="No saved scenarios yet"
        actions={
          <Link href="/" className={primaryButton}>
            Plan a workload
          </Link>
        }
      >
        Plan a workload and select <span className="font-medium text-slate-800">Calculate simulated costs</span>. It will
        be saved here with a share link and its own comparison page.
      </StateMessage>
    );
  }

  function toggle(id: string) {
    setSelected((previous) => {
      if (previous.includes(id)) return previous.filter((entry) => entry !== id);
      if (previous.length >= 2) return previous;
      return [...previous, id];
    });
  }

  const compareHref =
    selected.length === 2
      ? `/compare?a=${encodeURIComponent(selected[0])}&b=${encodeURIComponent(selected[1])}`
      : null;

  const selectionHelp =
    selected.length === 0
      ? "Tick two scenarios to compare them side by side."
      : selected.length === 1
        ? "Scenario A is selected. Tick one more scenario as B."
        : "Scenario A and scenario B are selected, in the order you ticked them.";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {scenarios.length} saved {scenarios.length === 1 ? "scenario" : "scenarios"}
          </p>
          <p aria-live="polite" className="mt-0.5 text-xs leading-5 text-slate-600">
            {selectionHelp}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selected.length > 0 && (
            <button type="button" onClick={() => setSelected([])} className={secondaryButton}>
              Clear selection
            </button>
          )}
          {compareHref ? (
            <Link href={compareHref} className={primaryButton}>
              Compare A and B
            </Link>
          ) : (
            <span aria-disabled="true" className={disabledButton}>
              Compare selected
            </span>
          )}
        </div>
      </div>

      <ul className="space-y-4">
        {scenarios.map((scenario) => {
          const position = selected.indexOf(scenario.id);
          const isSelected = position !== -1;
          const atLimit = selected.length >= 2 && !isSelected;
          const recommended = recommendedCostRow(scenario.result);
          const { result } = scenario;
          const checkboxId = `compare-${scenario.id}`;

          return (
            <li
              key={scenario.id}
              className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${
                isSelected ? "border-sky-300 bg-sky-50/40" : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/scenario/${scenario.id}`}
                    className="break-words rounded text-lg font-semibold tracking-tight text-slate-900 underline-offset-2 hover:text-sky-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                  >
                    {scenario.name}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500">Saved {formatDateTime(scenario.createdAt)}</p>
                </div>
                <span className="shrink-0 rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800 ring-1 ring-inset ring-sky-200">
                  {result.recommendation.service} &middot; {result.recommendation.deployment}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Recommended cost / month</dt>
                  <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                    {formatINR(recommended.total)}
                  </dd>
                  <dd className="text-[11px] leading-4 text-slate-500">{recommended.label} &middot; simulated</dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Peak traffic</dt>
                  <dd className="mt-0.5 text-base font-semibold tabular-nums text-slate-900">
                    {formatNumber(result.summary.peakRps)} req/s
                  </dd>
                  <dd className="text-[11px] leading-4 text-slate-500">{formatNumber(result.input.users)} users</dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                <Link
                  href={`/scenario/${scenario.id}`}
                  className="inline-flex min-h-6 items-center rounded py-1 text-sm font-semibold text-sky-700 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
                >
                  View scenario &rarr;
                </Link>
                <label
                  htmlFor={checkboxId}
                  className={`flex min-h-6 cursor-pointer items-center gap-2 py-1 text-sm ${
                    atLimit ? "cursor-not-allowed text-slate-400" : "cursor-pointer text-slate-700"
                  }`}
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={isSelected}
                    disabled={atLimit}
                    onChange={() => toggle(scenario.id)}
                    aria-label={`Compare ${scenario.name}`}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 accent-sky-700 disabled:cursor-not-allowed"
                  />
                  <span>
                    {position === 0
                      ? "Selected as A"
                      : position === 1
                        ? "Selected as B"
                        : selected.length >= 2
                          ? "Two already selected"
                          : "Select for compare"}
                  </span>
                </label>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="text-xs leading-5 text-slate-500">
        All costs are simulated. Scenarios store only their workload inputs; results are recalculated when you open them.
      </p>
    </div>
  );
}
