import { hoursPerDay } from "@/config/rates";
import { workloadSchema, type Workload, type WorkloadInput } from "@/lib/schema";
import { trafficTemplates, type TrafficTemplate } from "@/lib/templates";

/**
 * Form state helpers for the workload form. The form keeps every editable value
 * as a string (so inputs can be cleared while typing); these functions convert
 * it into the same WorkloadInput the API accepts and map Zod issues back to
 * fields. Pure TypeScript, no React.
 */

export interface WorkloadFormState {
  name: string;
  users: string;
  traffic: string[]; // exactly 24 strings, index = hour
  storageGB: string;
  dataOutGB: string;
  needsOsControl: boolean;
  dataOnCampus: boolean;
  sharedCommunity: boolean;
}

export type FormField = "name" | "users" | "storageGB" | "dataOutGB" | "needsOsControl" | "dataOnCampus" | "sharedCommunity";

export interface FormErrors {
  /** First message per top-level field. */
  fields: Partial<Record<FormField, string>>;
  /** First message per traffic hour (index 0..23). */
  traffic: Record<number, string>;
  /** Error about the traffic array as a whole. */
  trafficGeneral?: string;
  /** Non-field error, e.g. calculation failed unexpectedly. */
  summary?: string;
}

export const emptyErrors: FormErrors = { fields: {}, traffic: {} };

export function hasFormErrors(errors: FormErrors): boolean {
  return (
    Boolean(errors.summary) ||
    Boolean(errors.trafficGeneral) ||
    Object.keys(errors.fields).length > 0 ||
    Object.keys(errors.traffic).length > 0
  );
}

/** All fields empty. */
export function emptyFormState(): WorkloadFormState {
  return {
    name: "",
    users: "",
    traffic: Array.from({ length: hoursPerDay }, () => ""),
    storageGB: "",
    dataOutGB: "",
    needsOsControl: false,
    dataOnCampus: false,
    sharedCommunity: false,
  };
}

/** Starting point: College ERP traffic plus sample users/storage/data out; name is left blank. */
export function initialFormState(): WorkloadFormState {
  const template = trafficTemplates[0];
  return {
    ...emptyFormState(),
    users: "100",
    traffic: template.traffic.map(String),
    storageGB: "50",
    dataOutGB: "100",
  };
}

/** Replace only the traffic curve with a template's 24 values. */
export function applyTemplate(state: WorkloadFormState, template: TrafficTemplate): WorkloadFormState {
  return { ...state, traffic: template.traffic.map(String) };
}

/** True when the form's 24 values equal the template curve exactly. */
export function templateMatchesTraffic(template: TrafficTemplate, traffic: string[]): boolean {
  return (
    template.traffic.length === traffic.length &&
    template.traffic.every((value, hour) => {
      const raw = traffic[hour];
      return raw !== undefined && raw.trim() !== "" && Number(raw) === value;
    })
  );
}

/** Empty inputs become NaN so Zod reports "must be a number" instead of treating "" as 0. */
function toNumber(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === "" ? Number.NaN : Number(trimmed);
}

/** Convert form strings into the raw workload input accepted by workloadSchema and the API. */
export function buildWorkloadInput(state: WorkloadFormState): WorkloadInput {
  return {
    name: state.name,
    users: toNumber(state.users),
    traffic: state.traffic.map(toNumber),
    storageGB: toNumber(state.storageGB),
    dataOutGB: toNumber(state.dataOutGB),
    needsOsControl: state.needsOsControl,
    dataOnCampus: state.dataOnCampus,
    sharedCommunity: state.sharedCommunity,
  };
}

export type FormValidation = { ok: true; workload: Workload } | { ok: false; errors: FormErrors };

/** Validate form state with the shared schema and group issues by field / hour. */
export function validateForm(state: WorkloadFormState): FormValidation {
  const parsed = workloadSchema.safeParse(buildWorkloadInput(state));
  if (parsed.success) {
    return { ok: true, workload: parsed.data };
  }

  const errors: FormErrors = { fields: {}, traffic: {} };
  for (const issue of parsed.error.issues) {
    const [first, second] = issue.path;
    if (first === "traffic") {
      if (typeof second === "number") {
        if (!(second in errors.traffic)) errors.traffic[second] = issue.message;
      } else if (!errors.trafficGeneral) {
        errors.trafficGeneral = issue.message;
      }
      continue;
    }
    if (typeof first === "string" && !(first in errors.fields)) {
      errors.fields[first as FormField] = issue.message;
    }
  }
  return { ok: false, errors };
}
