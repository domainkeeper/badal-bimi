import { CodeBlock } from "@/components/CodeBlock";
import type { ApiEndpointDoc } from "@/lib/apiDocs";

function StatusBadge({ status }: { status: number }) {
  const tone =
    status < 300
      ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
      : status < 500
        ? "bg-amber-50 text-amber-900 ring-amber-200"
        : "bg-red-50 text-red-800 ring-red-200";
  return (
    <span className={`inline-flex w-11 shrink-0 justify-center rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset ${tone}`}>
      {status}
    </span>
  );
}

/** One documented endpoint on /api-docs: request fields, responses, examples, curl. */
export function ApiEndpointCard({ endpoint }: { endpoint: ApiEndpointDoc }) {
  const methodTone =
    endpoint.method === "POST"
      ? "bg-sky-700 text-white"
      : "bg-slate-900 text-white";
  const examples = endpoint.responses.filter((response) => response.example !== undefined);

  return (
    <article
      id={endpoint.id}
      className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-lg px-2.5 py-1 text-xs font-semibold tracking-wide ${methodTone}`}>{endpoint.method}</span>
        <code className="break-all text-sm font-semibold text-slate-900 sm:text-base">{endpoint.path}</code>
      </div>
      <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">{endpoint.title}</h2>
      <p className="mt-1.5 max-w-3xl text-sm leading-6 text-slate-600">{endpoint.summary}</p>

      <div className="mt-6 space-y-6">
        <section>
          <h3 className="text-sm font-semibold text-slate-900">{endpoint.requestLabel}</h3>
          {endpoint.requestNote && <p className="mt-1 text-sm leading-6 text-slate-600">{endpoint.requestNote}</p>}
          {endpoint.requestFields.length > 0 && (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {endpoint.requestFields.map((field) => (
                <li key={field.name} className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <code className="text-sm font-semibold text-slate-900">{field.name}</code>
                    <span className="text-xs text-slate-500">{field.type}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        field.required === "Yes"
                          ? "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {field.required === "Yes" ? "Required" : "Optional"}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-5 text-slate-600">{field.notes}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="text-sm font-semibold text-slate-900">Responses</h3>
          <ul className="mt-2.5 space-y-2">
            {endpoint.responses.map((response) => (
              <li key={response.status} className="flex items-start gap-2.5 text-sm leading-6 text-slate-600">
                <StatusBadge status={response.status} />
                <span className="min-w-0">{response.when}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h3 className="text-sm font-semibold text-slate-900">Example request</h3>
          <div className="mt-2">
            <CodeBlock label={`Example curl request for ${endpoint.method} ${endpoint.path}`}>{endpoint.curl}</CodeBlock>
          </div>
        </section>

        {examples.map((response) => (
          <details
            key={response.status}
            open={response.open ? true : undefined}
            className="group rounded-xl border border-slate-200 bg-white"
          >
            <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">
              {response.status} JSON example
              {response.status === 200 && endpoint.id === "post-estimate" && (
                <span className="ml-2 text-xs font-normal text-slate-500">(full EstimateResult for the example workload)</span>
              )}
            </summary>
            <div className="border-t border-slate-200 p-3 sm:p-4">
              <CodeBlock label={`Example ${response.status} response for ${endpoint.method} ${endpoint.path}`}>
                {JSON.stringify(response.example, null, 2)}
              </CodeBlock>
            </div>
          </details>
        ))}

        {endpoint.notes && endpoint.notes.length > 0 && (
          <ul className="space-y-1.5 text-xs leading-5 text-slate-500">
            {endpoint.notes.map((note) => (
              <li key={note} className="flex gap-2">
                <span aria-hidden="true" className="mt-2 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
                <span>{note}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
