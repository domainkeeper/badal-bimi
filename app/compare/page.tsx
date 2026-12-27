import type { Metadata } from "next";
import { Suspense } from "react";
import { CompareView } from "@/components/CompareView";
import { LoadingPanel } from "@/components/LoadingPanel";

export const metadata: Metadata = {
  title: "Compare scenarios",
};

export default function ComparePage() {
  return (
    <div>
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Side by side</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Compare scenarios</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Two saved scenarios, one row per metric: recommendations, workload, simulated monthly costs and elasticity,
          with how B differs from A. All costs are simulated.
        </p>
      </div>
      <div className="mt-8">
        <Suspense fallback={<LoadingPanel label="Loading comparison..." />}>
          <CompareView />
        </Suspense>
      </div>
    </div>
  );
}
