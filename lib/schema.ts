import { z } from "zod";
import { hoursPerDay, workloadLimits } from "@/config/rates";

/**
 * Workload input shared by the form and the API. Parse with `workloadSchema`
 * before calling `estimate`; the parsed output is the `Workload` type.
 */
const trafficValue = z
  .number({ error: "Traffic must be a number" })
  .min(workloadLimits.trafficMin, "Traffic cannot be negative")
  .max(workloadLimits.trafficMax, `Traffic cannot exceed ${workloadLimits.trafficMax} req/s`);

export const workloadSchema = z.object({
  name: z
    .string({ error: "Name is required" })
    .trim()
    .min(1, "Name is required")
    .max(workloadLimits.nameMaxLength, `Name must be at most ${workloadLimits.nameMaxLength} characters`),
  users: z
    .number({ error: "Users must be a number" })
    .int("Users must be a whole number")
    .min(workloadLimits.usersMin, "Users must be at least 1")
    .max(workloadLimits.usersMax, `Users cannot exceed ${workloadLimits.usersMax.toLocaleString("en-IN")}`),
  traffic: z
    .array(trafficValue, { error: "Traffic must be a list of 24 hourly numbers" })
    .length(hoursPerDay, `Traffic must have exactly ${hoursPerDay} hourly values`),
  storageGB: z
    .number({ error: "Storage must be a number" })
    .min(0, "Storage cannot be negative")
    .max(workloadLimits.storageGBMax, `Storage cannot exceed ${workloadLimits.storageGBMax} GB`),
  dataOutGB: z
    .number({ error: "Data out must be a number" })
    .min(0, "Data out cannot be negative")
    .max(workloadLimits.dataOutGBMax, `Data out cannot exceed ${workloadLimits.dataOutGBMax} GB`),
  needsOsControl: z.boolean({ error: "Choose true or false for OS control" }),
  dataOnCampus: z.boolean({ error: "Choose true or false for data on campus" }),
  sharedCommunity: z.boolean({ error: "Choose true or false for shared community" }).optional().default(false),
});

/** What callers may send (sharedCommunity is optional). */
export type WorkloadInput = z.input<typeof workloadSchema>;
/** What the engine receives (sharedCommunity always present). */
export type Workload = z.output<typeof workloadSchema>;
