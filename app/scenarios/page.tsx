import type { Metadata } from "next";
import { ScenarioList } from "@/components/ScenarioList";

export const metadata: Metadata = {
  title: "Saved scenarios",
};

export default function ScenariosPage() {
  return (
    <div>
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Your plans</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Saved scenarios</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Open any saved scenario, share its link, or tick two to compare them side by side. Inputs are stored; results
          are recalculated each time.
        </p>
      </div>
      <div className="mt-8">
        <ScenarioList />
      </div>
    </div>
  );
}
