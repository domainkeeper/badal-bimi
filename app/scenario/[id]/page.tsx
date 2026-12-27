import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingPanel } from "@/components/LoadingPanel";
import { ScenarioView } from "@/components/ScenarioView";

export const metadata: Metadata = {
  title: "Saved scenario",
};

async function ScenarioContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ScenarioView id={id} />;
}

export default function ScenarioPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingPanel label="Loading saved scenario..." />}>
      <ScenarioContent params={params} />
    </Suspense>
  );
}
