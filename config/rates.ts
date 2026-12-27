/**
 * Every price, capacity, timing parameter and assumption flag used by CloudWise.
 * All ABES Cloud prices are fictional. Change a number here and the engine, UI
 * and tests all follow - no other file should hard-code a rate.
 */

export type IaasSizeName = "Small" | "Medium" | "Large";

export interface IaasSizeConfig {
  name: IaasSizeName;
  vcpu: number;
  ramGB: number;
  pricePerHour: number; // rupees per instance-hour, on-demand
  capacityRps: number; // requests per second one instance can handle at 100%
}

/** Time base: one day = 24 hourly points, one month = 30 days = 720 hours. */
export const hoursPerDay = 24;
export const daysPerMonth = 30;
export const monthHours = 720;

/** Plan capacity using 70% of an instance's limit: needed = max(1, ceil(rps*100 / (capacity*70))). */
export const targetUtilisationPercent = 70;
export const minInstances = 1;

/** A new instance is paid for when requested, but only serves from the next hour. */
export const scaleUpDelayHours = 1;
/** PaaS can add at most this many instances per hour. */
export const paasScaleUpStep = 1;

/** IaaS sizes: fleets are always same-size (never mixed inside one option). */
export const iaasSizes: readonly IaasSizeConfig[] = [
  { name: "Small", vcpu: 2, ramGB: 4, pricePerHour: 4, capacityRps: 100 },
  { name: "Medium", vcpu: 4, ramGB: 8, pricePerHour: 8, capacityRps: 200 },
  { name: "Large", vcpu: 8, ramGB: 16, pricePerHour: 16, capacityRps: 400 },
];

/** Reserved IaaS: this % off on-demand, but every reserved instance is billed for all 720 h. */
export const reservedDiscountPercent = 40;

export const paas = {
  pricePerHour: 6,
  capacityRps: 150,
} as const;

/** SaaS: unlimited capacity, so there is no instance simulation for it. */
export const saas = {
  pricePerUserPerMonth: 150,
} as const;

/** On-premise = VM Large capacity (400 req/s), bought once and spread over 36 months. */
export const onPrem = {
  hardwareCost: 240000,
  amortisedMonths: 36,
  monthlyRunningCost: 3000,
  capacityRps: 400,
  equivalent: "VM Large",
} as const;

export const storagePricePerGBMonth = 2;
export const transferPricePerGB = 5;

export type CostOptionKey = "iaas-on-demand" | "iaas-reserved" | "paas" | "saas" | "on-prem";

/**
 * Which options add storage (₹2/GB-month) and data transfer out (₹5/GB) on top of
 * compute. On-demand IaaS, reserved IaaS and PaaS add them; SaaS and on-prem do not.
 */
export const includeStorageAndTransfer: Record<CostOptionKey, boolean> = {
  "iaas-on-demand": true,
  "iaas-reserved": true,
  paas: true,
  saas: false,
  "on-prem": false,
};

/** Behavioural assumptions. Flip a flag to turn the matching sentence in a reason on/off. */
export const assumptionFlags = {
  /** Hybrid: only non-restricted traffic may burst to the public cloud. */
  hybridBurstOnlyNonRestricted: true,
  /** SaaS: assumes suitable software exists for this workload. */
  saasSuitableSoftwareExists: true,
} as const;

/** Input limits enforced by lib/schema.ts. */
export const workloadLimits = {
  nameMaxLength: 80,
  usersMin: 1,
  usersMax: 1_000_000,
  trafficMin: 0,
  trafficMax: 100_000, // req/s in any single hour
  storageGBMax: 1_000_000,
  dataOutGBMax: 1_000_000,
} as const;
