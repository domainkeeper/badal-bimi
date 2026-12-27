import { daysPerMonth, monthHours, reservedDiscountPercent } from "@/config/rates";
import type { EstimateResult } from "@/lib/engine";
import { formatINR, formatNumber } from "@/lib/format";
import { compareMixedPlan, mixedPlanLabel } from "@/lib/planSummary";

function MoneyTile({
  label,
  value,
  note,
  highlight,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-xl border px-4 py-3 ${highlight ? "border-sky-200 bg-sky-50" : "border-slate-200 bg-white"}`}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</dd>
      <dd className="mt-1 text-xs leading-5 text-slate-600">{note}</dd>
    </div>
  );
}

function savingsNote(label: string, baseTotal: number, saved: number): string {
  const base = `${label} is ${formatINR(baseTotal)}/month`;
  return saved > 0 ? `${base}; this plan saves ${formatINR(saved)}/month.` : `${base}; same total as this plan.`;
}

/**
 * Bonus "mixed plan" section: cheapest blend of reserved instances (billed
 * all month at a discount) and on-demand burst instances above the reserve.
 */
export function MixedPlanSection({ result }: { result: EstimateResult }) {
  const { mixedPlan } = result;
  const comparison = compareMixedPlan(result);
  const reservedPercentOff = reservedDiscountPercent;
  const reservedBilledPercent = 100 - reservedDiscountPercent;
  const onDemandCount = mixedPlan.peakNeeded - mixedPlan.reservedCount;

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="mixed-plan-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Bonus &middot; Mixed plan</p>
          <h2 id="mixed-plan-heading" className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Reserve {mixedPlan.reservedCount}, burst on-demand
          </h2>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
          {mixedPlanLabel(mixedPlan)}
        </span>
      </div>

      <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
        Reserve instances for the whole month at {reservedPercentOff}% off, then pay the normal on-demand rate only
        for instances needed above the reserve. The engine checks every size and every reserve count from 0 up to the
        peak needed, and this is the cheapest simulated mix.
      </p>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MoneyTile
          label="Compute / month"
          value={formatINR(mixedPlan.compute)}
          note={`${mixedPlan.reservedCount} reserved x ${formatINR(mixedPlan.pricePerHour)}/h x ${reservedBilledPercent}% x ${monthHours} h, plus ${formatNumber(daysPerMonth)} days of on-demand overflow.`}
        />
        <MoneyTile
          label="Storage / month"
          value={formatINR(mixedPlan.storage)}
          note="Same storage add-on as the other IaaS options."
        />
        <MoneyTile
          label="Transfer / month"
          value={formatINR(mixedPlan.transfer)}
          note="Same data-transfer add-on as the other IaaS options."
        />
        <MoneyTile
          label="Mixed plan total / month"
          value={formatINR(mixedPlan.total)}
          note={`IaaS ${mixedPlan.size}, ${mixedPlan.capacityRps} req/s per instance, peak need of ${mixedPlan.peakNeeded} instance(s).`}
          highlight
        />
      </dl>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Compared with cheapest on-demand IaaS</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {formatINR(comparison.onDemandTotal)} <span className="font-normal text-slate-500">/ month</span>
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {savingsNote(`Cheapest on-demand (IaaS ${result.cheapest.onDemandIaas.size})`, comparison.onDemandTotal, comparison.savedVsOnDemand)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Compared with cheapest all-reserved IaaS</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">
            {formatINR(comparison.reservedTotal)} <span className="font-normal text-slate-500">/ month</span>
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            {savingsNote(`Cheapest all-reserved (IaaS ${result.cheapest.reservedIaas.size})`, comparison.reservedTotal, comparison.savedVsReserved)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <p className="text-xs font-medium text-slate-500">How the mixed compute is calculated</p>
        <code className="mt-1.5 block overflow-x-auto whitespace-nowrap rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-800">
          r x price x {reservedBilledPercent}% x {monthHours} + {daysPerMonth} x price x sum(max(0, needed[h] - r))
        </code>
        <p className="mt-1.5 text-xs leading-5 text-slate-600">
          Here r = {mixedPlan.reservedCount} reserved instance(s) and the remaining peak of {onDemandCount} instance(s)
          is paid on-demand only in hours it is needed.
        </p>
      </div>
    </section>
  );
}
