import type { Metadata } from "next";
import { WorkloadForm } from "@/components/WorkloadForm";

export const metadata: Metadata = {
  title: "Plan a workload",
};

export default function Home() {
  return (
    <div>
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Cloud Hackathon 2026 &middot; Problem 2</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Plan your workload on ABES Cloud
        </h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Describe your startup&apos;s workload, shape its 24-hour traffic curve and get a recommendation with simulated
          monthly costs for IaaS, PaaS, SaaS and on-premise.
        </p>
      </div>
      <div className="mt-8">
        <WorkloadForm />
      </div>
    </div>
  );
}
