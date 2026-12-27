"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { TrafficEditor } from "@/components/TrafficEditor";
import { hoursPerDay } from "@/config/rates";
import { formatNumber } from "@/lib/format";
import { saveScenario } from "@/lib/scenarioClient";
import { trafficTemplates } from "@/lib/templates";
import {
  applyTemplate,
  emptyErrors,
  hasFormErrors,
  initialFormState,
  templateMatchesTraffic,
  validateForm,
  type FormErrors,
  type WorkloadFormState,
} from "@/lib/workloadForm";

const inputBase =
  "w-full rounded-xl border bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:text-sm";

function inputClass(hasError: boolean): string {
  return `${inputBase} ${hasError ? "border-red-400" : "border-slate-300"}`;
}

function FieldMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 text-sm text-red-700">
      {message}
    </p>
  );
}

function CheckboxRow(props: {
  id: string;
  label: string;
  help: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={props.id}
      className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:bg-slate-50"
    >
      <input
        id={props.id}
        type="checkbox"
        checked={props.checked}
        onChange={(event) => props.onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-sky-700"
      />
      <span>
        <span className="block text-sm font-medium text-slate-900">{props.label}</span>
        <span className="mt-0.5 block text-xs leading-5 text-slate-600">{props.help}</span>
      </span>
    </label>
  );
}

/**
 * The workload form. On submit it validates with the shared schema, POSTs the
 * workload to /api/scenarios (which saves it and runs the engine) and opens the
 * shareable /scenario/[id] page. After the first submit, edits re-validate live.
 */
export function WorkloadForm() {
  const router = useRouter();
  const [form, setForm] = useState<WorkloadFormState>(initialFormState);
  const [errors, setErrors] = useState<FormErrors>(emptyErrors);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  function updateForm(next: WorkloadFormState) {
    setForm(next);
    if (submitted) {
      const validation = validateForm(next);
      setErrors(validation.ok ? emptyErrors : validation.errors);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSubmitted(true);
    const validation = validateForm(form);
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    setErrors(emptyErrors);
    setSaving(true);
    const outcome = await saveScenario(validation.workload);
    if (outcome.ok) {
      router.push(`/scenario/${outcome.id}`);
      return; // Stay disabled while the scenario page opens.
    }

    setSaving(false);
    setErrors({ fields: {}, traffic: {}, summary: outcome.error });
  }

  const showErrorBanner = submitted && hasFormErrors(errors);
  const fields = errors.fields;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Describe your workload</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            We save these inputs, calculate with the same engine the API uses, and open a shareable result page. All
            costs are simulated.
          </p>
        </div>

        <form noValidate onSubmit={handleSubmit} aria-busy={saving} className="space-y-7">
          {showErrorBanner && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errors.summary ?? "Please fix the highlighted fields, then select Calculate simulated costs again."}
            </div>
          )}

          <div>
            <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-slate-900">
              Workload name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="off"
              maxLength={80}
              placeholder="e.g. College ERP production"
              value={form.name}
              onChange={(event) => updateForm({ ...form, name: event.target.value })}
              aria-invalid={fields.name ? true : undefined}
              aria-describedby={fields.name ? "name-error" : undefined}
              className={inputClass(Boolean(fields.name))}
            />
            <FieldMessage id="name-error" message={fields.name} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="users" className="mb-1.5 block text-sm font-medium text-slate-900">
                Users
              </label>
              <input
                id="users"
                name="users"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={form.users}
                onChange={(event) => updateForm({ ...form, users: event.target.value })}
                aria-invalid={fields.users ? true : undefined}
                aria-describedby={fields.users ? "users-error" : undefined}
                className={inputClass(Boolean(fields.users))}
              />
              <FieldMessage id="users-error" message={fields.users} />
            </div>
            <div>
              <label htmlFor="storageGB" className="mb-1.5 block text-sm font-medium text-slate-900">
                Storage (GB)
              </label>
              <input
                id="storageGB"
                name="storageGB"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={form.storageGB}
                onChange={(event) => updateForm({ ...form, storageGB: event.target.value })}
                aria-invalid={fields.storageGB ? true : undefined}
                aria-describedby={fields.storageGB ? "storageGB-error" : undefined}
                className={inputClass(Boolean(fields.storageGB))}
              />
              <FieldMessage id="storageGB-error" message={fields.storageGB} />
            </div>
            <div>
              <label htmlFor="dataOutGB" className="mb-1.5 block text-sm font-medium text-slate-900">
                Data out per month (GB)
              </label>
              <input
                id="dataOutGB"
                name="dataOutGB"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={form.dataOutGB}
                onChange={(event) => updateForm({ ...form, dataOutGB: event.target.value })}
                aria-invalid={fields.dataOutGB ? true : undefined}
                aria-describedby={fields.dataOutGB ? "dataOutGB-error" : undefined}
                className={inputClass(Boolean(fields.dataOutGB))}
              />
              <FieldMessage id="dataOutGB-error" message={fields.dataOutGB} />
            </div>
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-900">Traffic template</legend>
            <p className="mt-0.5 text-sm text-slate-600">Pick a starting curve, then edit any hour below.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {trafficTemplates.map((template) => {
                const selected = templateMatchesTraffic(template, form.traffic);
                return (
                  <button
                    key={template.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateForm(applyTemplate(form, template))}
                    className={`rounded-xl border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 ${
                      selected
                        ? "border-sky-600 bg-sky-50 ring-1 ring-sky-600"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{template.name}</span>
                      {selected && (
                        <span className="rounded-full bg-sky-700 px-2 py-0.5 text-[11px] font-medium text-white">
                          Selected
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-slate-600">{template.description}</span>
                    <span className="mt-2 block text-xs font-medium text-slate-500">
                      Peak {formatNumber(Math.max(...template.traffic))} req/s
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <TrafficEditor
            values={form.traffic}
            errors={errors.traffic}
            onChange={(hour, value) => {
              const traffic = form.traffic.map((existing, index) => (index === hour ? value : existing));
              updateForm({ ...form, traffic });
            }}
            onClear={() => updateForm({ ...form, traffic: Array.from({ length: hoursPerDay }, () => "0") })}
          />
          {errors.trafficGeneral && <p className="text-sm text-red-700">{errors.trafficGeneral}</p>}

          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-slate-900">Requirements</legend>
            <CheckboxRow
              id="needsOsControl"
              label="Needs OS control"
              help="We need access to the operating system, not just the platform."
              checked={form.needsOsControl}
              onChange={(checked) => updateForm({ ...form, needsOsControl: checked })}
            />
            <CheckboxRow
              id="dataOnCampus"
              label="Data must stay on campus"
              help="Data is not allowed to leave the campus."
              checked={form.dataOnCampus}
              onChange={(checked) => updateForm({ ...form, dataOnCampus: checked })}
            />
            <CheckboxRow
              id="sharedCommunity"
              label="Shared community"
              help="The workload is shared with a community."
              checked={form.sharedCommunity}
              onChange={(checked) => updateForm({ ...form, sharedCommunity: checked })}
            />
          </fieldset>

          <div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center rounded-xl bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
            >
              {saving && (
                <span
                  aria-hidden="true"
                  className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white motion-reduce:animate-none"
                />
              )}
              {saving ? "Saving and calculating..." : "Calculate simulated costs"}
            </button>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              All costs are simulated. Your inputs are saved and you get a shareable link to the result.
            </p>
          </div>
        </form>
      </section>

      <p className="text-sm leading-6 text-slate-600">
        Looking for an earlier plan?{" "}
        <Link
          href="/scenarios"
          className="rounded font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          Open saved scenarios
        </Link>{" "}
        to view or compare them.
      </p>
    </div>
  );
}
