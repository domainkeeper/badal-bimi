import type { Metadata } from "next";
import Link from "next/link";
import { ApiEndpointCard } from "@/components/ApiEndpointCard";
import { CodeBlock } from "@/components/CodeBlock";
import {
  apiEndpoints,
  apiErrorDocs,
  docsBaseUrl,
  estimateResultFields,
  serverErrorMessages,
} from "@/lib/apiDocs";
import { workloadLimits } from "@/config/rates";
import { formatNumber } from "@/lib/format";

export const metadata: Metadata = {
  title: "API reference",
};

const primaryLink =
  "inline-flex items-center justify-center rounded-xl bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const secondaryLink =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

const conventions = [
  {
    title: "Base URL and format",
    body: "Use your deployment's origin, or http://localhost:3000 locally. Request and response bodies are JSON (application/json).",
  },
  {
    title: "No authentication",
    body: "There are no API keys, accounts or cookies. Do not send secrets. Saved scenarios are readable by anyone with the id.",
  },
  {
    title: "Never cached",
    body: "Every API response sends Cache-Control: no-store. /health sends Cache-Control: no-store, max-age=0.",
  },
  {
    title: "Database use",
    body: "POST /api/estimate and GET /health need no database. Scenario endpoints need DATABASE_URL and the table from schema.sql.",
  },
];

export default function ApiDocsPage() {
  return (
    <div className="space-y-10">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Developers</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">REST API reference</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Every endpoint is a Next.js route handler over the same pure engine the website uses. Requests and responses
          are JSON, costs are simulated, and nothing is kept in server memory between requests.
        </p>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Examples use {docsBaseUrl}. Replace it with your deployment origin. The sample workload is the fixture from
          the project brief, so you can compare responses with the documented numbers.
        </p>
      </div>

      <section aria-labelledby="quick-reference-heading">
        <h2 id="quick-reference-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Endpoints at a glance
        </h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {apiEndpoints.map((endpoint) => (
            <li key={endpoint.id}>
              <Link
                href={`#${endpoint.id}`}
                className="flex h-full flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm hover:border-sky-300 hover:bg-sky-50/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
              >
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-semibold ${
                    endpoint.method === "POST" ? "bg-sky-700 text-white" : "bg-slate-900 text-white"
                  }`}
                >
                  {endpoint.method}
                </span>
                <code className="font-semibold text-slate-900">{endpoint.path}</code>
                <span className="w-full text-xs leading-5 text-slate-600 sm:w-auto">{endpoint.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="conventions-heading">
        <h2 id="conventions-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Conventions
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {conventions.map((item) => (
            <li key={item.title} className="rounded-2xl border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">{item.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="errors-heading">
        <h2 id="errors-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Errors
        </h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
          Error responses are JSON with an <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-800">error</code>{" "}
          string. Validation errors add a{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-800">details</code> array of{" "}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-800">{"{ path, message }"}</code> entries.
          Database and server internals are never sent to the client; they are logged on the server instead.
        </p>
        <div className="mt-4 space-y-3">
          {apiErrorDocs.map((item) => (
            <article key={item.key} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex justify-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset ${
                    item.status < 500
                      ? "bg-amber-50 text-amber-900 ring-amber-200"
                      : "bg-red-50 text-red-800 ring-red-200"
                  }`}
                >
                  {item.status}
                </span>
                <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600">{item.when}</p>
              {item.key === "server-error" && (
                <ul className="mt-2.5 space-y-1 text-xs leading-5 text-slate-600">
                  {serverErrorMessages.map((entry) => (
                    <li key={entry.route} className="flex flex-wrap gap-x-2">
                      <code className="font-semibold text-slate-800">{entry.route}</code>
                      <span>{entry.message}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3">
                <CodeBlock label={`${item.status} error example: ${item.title}`}>
                  {JSON.stringify(item.example, null, 2)}
                </CodeBlock>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="endpoints-heading" className="space-y-4">
        <div>
          <h2 id="endpoints-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Endpoint details
          </h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
            Success examples are real output from the engine for the example workload; JSON examples can be expanded
            and scrolled horizontally on small screens.
          </p>
        </div>
        {apiEndpoints.map((endpoint) => (
          <ApiEndpointCard key={endpoint.id} endpoint={endpoint} />
        ))}
      </section>

      <section aria-labelledby="result-fields-heading">
        <h2 id="result-fields-heading" className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          EstimateResult fields
        </h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
          Shape of the <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-800">result</code> object
          returned by POST /api/estimate and stored inside each scenario. Money is unrounded in the API; the website
          rounds only for display. Formulas and rules are on{" "}
          <Link
            href="/how-we-decide"
            className="rounded font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            How we decide
          </Link>
          .
        </p>
        <ul className="mt-3 space-y-2">
          {estimateResultFields.map((field) => (
            <li key={field.name} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <code className="text-sm font-semibold text-slate-900">{field.name}</code>
                <span className="text-xs text-slate-500">{field.type}</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-slate-600">{field.notes}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="limits-heading" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 id="limits-heading" className="text-lg font-semibold text-slate-900">
          Input limits
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Limits come from <code className="rounded bg-slate-100 px-1 py-0.5 text-xs text-slate-800">config/rates.ts</code>{" "}
          and are enforced by the same Zod schema in the API and the form.
        </p>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <dt className="text-xs text-slate-500">Name length</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">1 to {workloadLimits.nameMaxLength} chars</dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <dt className="text-xs text-slate-500">Users</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              {formatNumber(workloadLimits.usersMin)} to {formatNumber(workloadLimits.usersMax)}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <dt className="text-xs text-slate-500">Traffic per hour</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              0 to {formatNumber(workloadLimits.trafficMax)} req/s
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <dt className="text-xs text-slate-500">Storage and data out</dt>
            <dd className="mt-0.5 font-semibold text-slate-900">
              0 to {formatNumber(workloadLimits.storageGBMax)} GB
            </dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/" className={primaryLink}>
          Plan a workload
        </Link>
        <Link href="/how-we-decide" className={secondaryLink}>
          How we decide
        </Link>
        <Link href="/scenarios" className={secondaryLink}>
          Saved scenarios
        </Link>
      </div>
    </div>
  );
}
