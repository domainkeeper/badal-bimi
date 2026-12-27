import { describe, expect, it } from "vitest";
import { trafficTemplates } from "@/lib/templates";
import {
  applyTemplate,
  buildWorkloadInput,
  emptyFormState,
  hasFormErrors,
  initialFormState,
  templateMatchesTraffic,
  validateForm,
} from "@/lib/workloadForm";

describe("workload form helpers", () => {
  it("starts with the College ERP curve and valid sample numbers, but no name", () => {
    const state = initialFormState();
    expect(state.name).toBe("");
    expect(state.traffic).toEqual(trafficTemplates[0].traffic.map(String));
    expect(state.users).toBe("100");

    const result = validateForm(state);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.fields.name).toBe("Name is required");
      expect(result.errors.traffic).toEqual({});
    }
  });

  it("becomes valid once the name is filled in", () => {
    const result = validateForm({ ...initialFormState(), name: "College ERP" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.workload.name).toBe("College ERP");
      expect(result.workload.traffic).toHaveLength(24);
      expect(result.workload.sharedCommunity).toBe(false);
    }
  });

  it("applies a template to the curve only and detects the selected template", () => {
    const delivery = trafficTemplates[1];
    const state = applyTemplate({ ...initialFormState(), name: "Orders", users: "250" }, delivery);

    expect(state.name).toBe("Orders");
    expect(state.users).toBe("250");
    expect(templateMatchesTraffic(delivery, state.traffic)).toBe(true);
    expect(templateMatchesTraffic(trafficTemplates[0], state.traffic)).toBe(false);
  });

  it("does not treat an empty or half-typed curve as matching a template", () => {
    const empty = emptyFormState();
    expect(templateMatchesTraffic(trafficTemplates[0], empty.traffic)).toBe(false);

    const partlyTyped = [...trafficTemplates[0].traffic.map(String)];
    partlyTyped[0] = "";
    expect(templateMatchesTraffic(trafficTemplates[0], partlyTyped)).toBe(false);
  });

  it("maps empty, non-numeric and negative values to field-level errors", () => {
    const base = { ...initialFormState(), name: "Test" };

    const blankUsers = validateForm({ ...base, users: "" });
    expect(blankUsers.ok).toBe(false);
    if (!blankUsers.ok) expect(blankUsers.errors.fields.users).toBe("Users must be a number");

    const negativeStorage = validateForm({ ...base, storageGB: "-5" });
    expect(negativeStorage.ok).toBe(false);
    if (!negativeStorage.ok) expect(negativeStorage.errors.fields.storageGB).toBe("Storage cannot be negative");

    const badTraffic = base.traffic.map(String);
    badTraffic[3] = "";
    badTraffic[14] = "-2";
    const trafficResult = validateForm({ ...base, traffic: badTraffic });
    expect(trafficResult.ok).toBe(false);
    if (!trafficResult.ok) {
      expect(trafficResult.errors.traffic[3]).toBe("Traffic must be a number");
      expect(trafficResult.errors.traffic[14]).toBe("Traffic cannot be negative");
      expect(Object.keys(trafficResult.errors.traffic)).toHaveLength(2);
      expect(hasFormErrors(trafficResult.errors)).toBe(true);
    }
  });

  it("treats a blank name as required and trims the saved name", () => {
    const blank = validateForm({ ...initialFormState(), name: "   " });
    expect(blank.ok).toBe(false);
    if (!blank.ok) expect(blank.errors.fields.name).toBe("Name is required");

    const padded = validateForm({ ...initialFormState(), name: "  College ERP  " });
    expect(padded.ok).toBe(true);
    if (padded.ok) expect(padded.workload.name).toBe("College ERP");
  });

  it("converts empty numeric strings to NaN in the raw input, never to 0", () => {
    const input = buildWorkloadInput({ ...emptyFormState(), traffic: Array.from({ length: 24 }, () => "") });
    expect(Number.isNaN(input.users)).toBe(true);
    expect(Number.isNaN(input.storageGB)).toBe(true);
    expect(Number.isNaN(input.dataOutGB)).toBe(true);
    expect((input.traffic as number[]).every((value) => Number.isNaN(value))).toBe(true);
  });

  it("accepts an all-zero curve when the other fields are valid", () => {
    const state = { ...initialFormState(), name: "Idle", traffic: Array.from({ length: 24 }, () => "0") };
    expect(validateForm(state).ok).toBe(true);
  });
});
