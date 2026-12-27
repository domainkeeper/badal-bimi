export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium text-sky-700">
        ABES Cloud &middot; Cloud Hackathon 2026 &middot; Problem 2
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">CloudWise</h1>
      <p className="mt-4 max-w-xl text-lg leading-8 text-slate-600">
        Decide how to run your startup&apos;s workload on ABES Cloud. Compare a service and
        deployment model, simulated monthly costs and scaling through a 24-hour day.
      </p>
      <p className="mt-8 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
        All costs are simulated. The workload form is coming in the next build.
      </p>
    </main>
  );
}
