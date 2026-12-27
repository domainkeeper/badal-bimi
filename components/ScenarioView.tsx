"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoadingPanel } from "@/components/LoadingPanel";
import { ResultView } from "@/components/ResultView";
import { StateMessage } from "@/components/StateMessage";
import { formatDateTime } from "@/lib/format";
import { fetchScenario } from "@/lib/scenarioClient";
import type { Scenario } from "@/lib/scenarioTypes";

type ViewState =
  | { key: string; status: "loading" }
  | { key: string; status: "not-found" }
  | { key: string; status: "error"; message: string }
  | { key: string; status: "ready"; scenario: Scenario };

type CopyState = "idle" | "copied" | "failed";
type PdfState = "idle" | "working" | "downloaded" | "error";

const primaryLink =
  "inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const primaryButton = `${primaryLink} disabled:cursor-not-allowed disabled:bg-sky-600/70`;
const secondaryLink =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

/**
 * Client view for /scenario/[id]. Fetches GET /api/scenarios/:id (which
 * recomputes the result from stored inputs) and handles loading, 404, error,
 * copy-link and the ready result.
 */
export function ScenarioView({ id }: { id: string }) {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${id}:${attempt}`;
  // State carries the request it belongs to, so a new id or a retry renders the
  // loading panel immediately without calling setState synchronously in an effect.
  const [state, setState] = useState<ViewState>({ key: "", status: "loading" });
  const current: ViewState =
    state.key === requestKey ? state : { key: requestKey, status: "loading" };
  const [copy, setCopy] = useState<{ id: string; state: CopyState } | null>(null);
  const copyState: CopyState = copy && copy.id === id ? copy.state : "idle";
  const [pdf, setPdf] = useState<{ id: string; state: PdfState } | null>(null);
  const pdfState: PdfState = pdf && pdf.id === id ? pdf.state : "idle";

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const result = await fetchScenario(id, controller.signal);
        if (controller.signal.aborted) return;
        if (result.ok) {
          setState({ key: requestKey, status: "ready", scenario: result.data });
        } else if (result.status === 404) {
          setState({ key: requestKey, status: "not-found" });
        } else {
          setState({ key: requestKey, status: "error", message: result.error });
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ key: requestKey, status: "error", message: "Could not load this scenario. Please try again." });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [id, requestKey]);

  useEffect(() => {
    if (!copy || copy.state === "idle") return;
    const timer = window.setTimeout(() => setCopy(null), 3000);
    return () => window.clearTimeout(timer);
  }, [copy]);

  useEffect(() => {
    if (!pdf || pdf.state === "idle" || pdf.state === "working") return;
    const timer = window.setTimeout(() => setPdf(null), 4000);
    return () => window.clearTimeout(timer);
  }, [pdf]);

  async function copyLink() {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(window.location.href);
      setCopy({ id, state: "copied" });
    } catch {
      setCopy({ id, state: "failed" });
    }
  }

  if (current.status === "loading") {
    return <LoadingPanel label="Loading saved scenario..." />;
  }

  if (current.status === "not-found") {
    return (
      <StateMessage
        title="Scenario not found"
        actions={
          <>
            <Link href="/" className={primaryLink}>
              Plan a workload
            </Link>
            <Link href="/scenarios" className={secondaryLink}>
              Saved scenarios
            </Link>
          </>
        }
      >
        This link does not match a saved scenario. Check that the whole address was copied, or start a new plan.
      </StateMessage>
    );
  }

  if (current.status === "error") {
    return (
      <StateMessage
        tone="error"
        title="Could not load this scenario"
        actions={
          <>
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className={primaryLink}>
              Try again
            </button>
            <Link href="/scenarios" className={secondaryLink}>
              Saved scenarios
            </Link>
          </>
        }
      >
        {current.message}
      </StateMessage>
    );
  }

  const { scenario } = current;

  async function downloadPdf() {
    if (pdfState === "working") return;
    setPdf({ id, state: "working" });
    try {
      const [{ buildPdfReport }, { buildScenarioPdf }] = await Promise.all([
        import("@/lib/pdfReport"),
        import("@/lib/pdf"),
      ]);
      const report = buildPdfReport(scenario, { shareUrl: window.location.href });
      buildScenarioPdf(report).save(report.filename);
      setPdf({ id, state: "downloaded" });
    } catch {
      setPdf({ id, state: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="text-xs font-medium text-slate-500">
            <Link
              href="/scenarios"
              className="inline-flex min-h-6 items-center rounded py-1 hover:text-slate-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              Saved scenarios
            </Link>
            <span aria-hidden="true" className="mx-1.5">
              /
            </span>
            <span>Shared scenario</span>
          </nav>
          <h1 className="mt-3 break-words text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {scenario.name}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Saved {formatDateTime(scenario.createdAt)}. Costs and recommendation are recalculated from the saved inputs
            every time this page opens.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadPdf}
              disabled={pdfState === "working"}
              className={primaryButton}
            >
              {pdfState === "working" ? "Preparing PDF..." : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
            >
              {copyState === "copied" ? "Link copied" : "Copy link"}
            </button>
            <Link href="/scenarios" className={secondaryLink}>
              Compare scenarios
            </Link>
            <Link href="/" className={secondaryLink}>
              New plan
            </Link>
          </div>
          <p
            role="status"
            aria-live="polite"
            className={
              pdfState === "idle"
                ? "sr-only"
                : pdfState === "error"
                  ? "text-xs leading-5 text-amber-800"
                  : "text-xs leading-5 text-emerald-800"
            }
          >
            {pdfState === "downloaded"
              ? "PDF downloaded. It contains simulated costs in Rs."
              : pdfState === "error"
                ? "Could not prepare the PDF. Please try again."
                : ""}
          </p>
          <p
            role="status"
            aria-live="polite"
            className={
              copyState === "idle"
                ? "sr-only"
                : copyState === "failed"
                  ? "text-xs leading-5 text-amber-800"
                  : "text-xs leading-5 text-emerald-800"
            }
          >
            {copyState === "copied"
              ? "Share link copied to clipboard."
              : copyState === "failed"
                ? "Could not copy automatically. Copy the address from your browser's address bar."
                : ""}
          </p>
        </div>
      </header>

      <ResultView result={scenario.result} />
    </div>
  );
}
