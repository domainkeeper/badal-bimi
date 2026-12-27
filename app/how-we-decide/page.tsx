import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  assumptionFlags,
  daysPerMonth,
  hoursPerDay,
  iaasSizes,
  includeStorageAndTransfer,
  minInstances,
  monthHours,
  onPrem,
  paas,
  paasScaleUpStep,
  reservedDiscountPercent,
  saas,
  scaleUpDelayHours,
  storagePricePerGBMonth,
  targetUtilisationPercent,
  transferPricePerGB,
  workloadLimits,
  type CostOptionKey,
} from "@/config/rates";
import { deploymentRules, serviceRules } from "@/lib/engine/recommend";
import { formatINR, formatNumber } from "@/lib/format";

export const metadata: Metadata = {
  title: "How we decide",
};

interface DisplayRule {
  id: string;
  condition: string;
  outcome: string;
  description: string;
}

const optionLabels: Record<CostOptionKey, string> = {
  "iaas-on-demand": "IaaS on-demand",
  "iaas-reserved": "IaaS reserved",
  paas: "PaaS",
  saas: "SaaS",
  "on-prem": "On-premise",
};

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">{title}</h2>
        {intro && <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function RuleList({ rules }: { rules: readonly DisplayRule[] }) {
  return (
    <ol className="space-y-3">
      {rules.map((rule, index) => (
        <li key={rule.id} className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
              {index + 1}
            </span>
            <code className="rounded-md bg-slate-100 px-2 py-0.5 text-xs leading-5 text-slate-700">{rule.condition}</code>
            <span aria-hidden="true" className="text-slate-400">
              &rarr;
            </span>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800">{rule.outcome}</span>
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">{rule.description}</p>
        </li>
      ))}
    </ol>
  );
}

function Formulas({ items }: { items: Array<{ name: string; formula: string; note: string }> }) {
  return (
    <dl className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {items.map((item) => (
        <div key={item.name} className="px-4 py-4 sm:px-5">
          <dt className="text-sm font-semibold text-slate-900">{item.name}</dt>
          <dd className="mt-1.5">
            <code className="block overflow-x-auto whitespace-pre rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-800">
              {item.formula}
            </code>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">{item.note}</p>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const parameters: Array<{ name: string; value: string }> = [
  { name: "Target utilisation", value: `${targetUtilisationPercent}% of an instance's capacity` },
  { name: "Minimum instances", value: `${minInstances} at every hour on IaaS, PaaS and on-premise` },
  {
    name: "Scale-up delay",
    value: `${scaleUpDelayHours} hour: a new instance is billed when requested and serves from the next hour. Scale-down is immediate.`,
  },
  { name: "PaaS scale step", value: `at most +${paasScaleUpStep} instance per hour` },
  {
    name: "Month",
    value: `${daysPerMonth} days = ${monthHours} hours; the ${hoursPerDay}-hour daily traffic curve repeats`,
  },
  ...iaasSizes.map((size) => ({
    name: `IaaS ${size.name}`,
    value: `${size.vcpu} vCPU, ${size.ramGB} GB RAM, ${formatINR(size.pricePerHour)}/hour on-demand, ${size.capacityRps} req/s capacity`,
  })),
  {
    name: "Reserved IaaS",
    value: `${reservedDiscountPercent}% off on-demand, billed for all ${monthHours} hours at the peak instance count (same capacities as on-demand)`,
  },
  { name: "PaaS", value: `${formatINR(paas.pricePerHour)}/hour per instance, ${paas.capacityRps} req/s capacity per instance` },
  { name: "SaaS", value: `${formatINR(saas.pricePerUserPerMonth)}/user/month, unlimited capacity` },
  {
    name: "On-premise",
    value: `${formatINR(onPrem.hardwareCost)} one-time over ${onPrem.amortisedMonths} months + ${formatINR(onPrem.monthlyRunningCost)}/month per server, ${onPrem.capacityRps} req/s capacity (${onPrem.equivalent} equivalent)`,
  },
  { name: "Storage", value: `${formatINR(storagePricePerGBMonth)}/GB-month` },
  { name: "Data transfer out", value: `${formatINR(transferPricePerGB)}/GB` },
];

const formulas: Array<{ name: string; formula: string; note: string }> = [
  {
    name: "Needed instances",
    formula: `max(${minInstances}, ceil(rps * 100 / (capacity * ${targetUtilisationPercent})))`,
    note: `Integer arithmetic: multiply by 100 and keep the target as the whole number ${targetUtilisationPercent}, so 70 req/s on a 100 req/s instance is exactly 7000 / 7000 = 1 instance, while 71 req/s needs 2.`,
  },
  {
    name: "IaaS scaling",
    formula: "billed[h] = needed[h]\nserving[h] = min(needed[h], billed[h-1])",
    note: "A new instance is paid for in the hour it is requested and only serves from the next hour. Scale-down is immediate.",
  },
  {
    name: "PaaS scaling",
    formula: `billed[h] = min(needed[h], billed[h-1] + ${paasScaleUpStep})\nserving[h] = min(needed[h], billed[h-1])`,
    note: "PaaS can add at most one instance per hour, so a sudden spike shows up as a shortfall while the fleet ramps up.",
  },
  {
    name: "SLA breach and overload",
    formula: "breach[h] = serving[h] < needed[h]   (shortfall = needed[h] - serving[h])\noverloaded[h] = rps[h] > serving[h] * capacity",
    note: "A breach means fewer instances are serving than needed to stay within the 70% target. Overloaded means traffic is above 100% of what the serving instances can handle; it is a separate flag.",
  },
  {
    name: "IaaS on-demand cost",
    formula: `compute = ${daysPerMonth} * sum(billed[h]) * pricePerHour`,
    note: "Billed equals needed for IaaS. Storage and transfer are added for this option.",
  },
  {
    name: "Reserved IaaS cost",
    formula: `compute = peakNeeded * pricePerHour * (100 - ${reservedDiscountPercent}) / 100 * ${monthHours}`,
    note: "Charged for all 720 hours. Small, Medium and Large are evaluated as same-size fleets, all three are shown, and the cheapest is picked with ties going to the smaller size.",
  },
  {
    name: "PaaS cost",
    formula: `compute = ${daysPerMonth} * sum(billed[h]) * ${formatINR(paas.pricePerHour)}`,
    note: "billed[h] comes from the PaaS simulation above. Storage and transfer are added.",
  },
  {
    name: "SaaS cost",
    formula: `compute = users * ${formatINR(saas.pricePerUserPerMonth)}`,
    note: "Unlimited capacity, so there is no instance simulation. Storage and transfer are not added.",
  },
  {
    name: "On-premise cost",
    formula: `servers = max(${minInstances}, ceil(peakRps * 100 / (${onPrem.capacityRps} * ${targetUtilisationPercent})))\ncompute = servers * (${formatINR(onPrem.hardwareCost)} / ${onPrem.amortisedMonths} + ${formatINR(onPrem.monthlyRunningCost)})`,
    note: `${onPrem.capacityRps} req/s x ${targetUtilisationPercent}% = 280 req/s usable per server, so servers = ceil(peak / 280). Storage and transfer are not added.`,
  },
  {
    name: "Storage and transfer",
    formula: `storage = storageGB * ${formatINR(storagePricePerGBMonth)}\ntransfer = dataOutGB * ${formatINR(transferPricePerGB)}`,
    note: "Added to compute only for the options whose flag is on in the table above.",
  },
  {
    name: "Elasticity metrics",
    formula: `fixedCompute = ${daysPerMonth} * peakNeeded * ${hoursPerDay} * pricePerHour\nwaste % = (peakNeeded * ${hoursPerDay} - sum(needed)) / (peakNeeded * ${hoursPerDay}) * 100\nsavedByScaling = fixedCompute - scaledOnDemandCompute`,
    note: "Calculated for the recommended IaaS size: the cheapest on-demand IaaS size (ties: smaller). fixedCompute assumes peakNeeded instances run in every hour.",
  },
  {
    name: "Mixed plan",
    formula: `cost(r) = r * pricePerHour * (100 - ${reservedDiscountPercent}) / 100 * ${monthHours} + ${daysPerMonth} * pricePerHour * sum(max(0, needed[h] - r))`,
    note: "Costed for every IaaS size and every r from 0 to that size's peak needed instances. The cheapest (size, r) wins. Storage and transfer are added like on-demand IaaS.",
  },
  {
    name: "Break-even",
    formula: `onPremCumulative(m) = servers * ${formatINR(onPrem.hardwareCost)} + servers * ${formatINR(onPrem.monthlyRunningCost)} * m\ncloudCumulative(m) = cheapestCloudMonthlyTotal * m`,
    note: `m runs from 1 to ${onPrem.amortisedMonths}. The first month where the on-premise cumulative cost is lower is reported, otherwise "not within 36 months". Cheapest cloud is the lowest total among on-demand IaaS, reserved IaaS and PaaS; the mixed plan is not part of this comparison.`,
  },
];

const assumptions: string[] = [
  "All costs are simulated and ABES Cloud is a fictional provider.",
  "Raw values are not rounded; rounding to at most two decimals happens only for display and export.",
  "Every fleet keeps at least one instance every hour, even when traffic is zero.",
  `The 24-hour curve repeats; scaling is simulated over two days (${hoursPerDay * 2} hours) and only the second day is reported.`,
  "A peak-to-average ratio only counts as bursty when average traffic is above zero; zero traffic is never bursty.",
  "SLA breach and overload are different checks: a breach can happen even when the serving instances are not over 100% load.",
  "Storage and data transfer are added to on-demand IaaS, reserved IaaS and PaaS only. SaaS and on-premise exclude both.",
  "Elasticity metrics use the recommended IaaS size: the cheapest on-demand IaaS size (ties: smaller).",
  "The break-even comparison uses the cheapest single IaaS/PaaS option and does not include the mixed plan.",
  assumptionFlags.hybridBurstOnlyNonRestricted
    ? "Hybrid: only non-restricted traffic may burst to the public cloud."
    : "Hybrid: no burst restriction flag is set.",
  assumptionFlags.saasSuitableSoftwareExists
    ? "SaaS: suitable software is assumed to exist for the workload."
    : "SaaS: no software availability assumption is applied.",
  `Input limits: name up to ${workloadLimits.nameMaxLength} characters, users ${formatNumber(workloadLimits.usersMin)} to ${formatNumber(workloadLimits.usersMax)}, each hourly traffic value ${formatNumber(workloadLimits.trafficMin)} to ${formatNumber(workloadLimits.trafficMax)} req/s, storage and data out ${formatNumber(workloadLimits.trafficMin)} to ${formatNumber(workloadLimits.storageGBMax)} GB.`,
];

export default function HowWeDecidePage() {
  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Transparency</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">How we decide</h1>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Every recommendation and cost on CloudWise comes from the rules, parameters and formulas on this page. All
          costs are simulated.
        </p>
      </div>

      <Section
        title="Deployment rules"
        intro="Checked in order; the first match wins and decides where the workload runs."
      >
        <RuleList rules={deploymentRules} />
      </Section>

      <Section
        title="Service rules"
        intro="Checked in order; the first match wins and decides which service model to use. Service and deployment are chosen independently."
      >
        <RuleList rules={serviceRules} />
      </Section>

      <Section title="Prices and parameters" intro="All values come from config/rates.ts.">
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[560px] border-collapse text-left text-sm">
            <caption className="sr-only">Simulated ABES Cloud prices and parameters</caption>
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Parameter
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Value
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {parameters.map((row) => (
                <tr key={row.name}>
                  <th scope="row" className="w-44 px-4 py-3 align-top font-medium text-slate-900">
                    {row.name}
                  </th>
                  <td className="px-4 py-3 leading-6 text-slate-600">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Storage and transfer add-ons"
        intro="Each option has its own on/off flag in config/rates.ts. Compute is always included in the total."
      >
        <ul className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(includeStorageAndTransfer) as CostOptionKey[]).map((key) => (
            <li
              key={key}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            >
              <span className="font-medium text-slate-900">{optionLabels[key]}</span>
              <span
                className={
                  includeStorageAndTransfer[key]
                    ? "rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-800"
                    : "rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
                }
              >
                {includeStorageAndTransfer[key] ? "Storage + transfer added" : "No add-ons"}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Formulas" intro="The engine is plain TypeScript and does no rounding; values stay exact until displayed.">
        <Formulas items={formulas} />
      </Section>

      <Section title="Assumptions and limits">
        <ul className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-600 sm:p-5">
          {assumptions.map((item) => (
            <li key={item} className="flex gap-2.5">
              <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-700" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-sky-700 px-5 py-3 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
        >
          Back to the planner
        </Link>
        <Link
          href="/api-docs"
          className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
        >
          API reference
        </Link>
      </div>
    </div>
  );
}
