import { formatINR, formatNumber } from "@/lib/format";

/**
 * Pure wording helpers for /compare. B is always the second scenario, so every
 * difference reads "B is ..." compared with A.
 */

export function textDifference(a: string, b: string): string {
  return a === b ? "Same" : "Different";
}

/** Cost comparison wording where lower is better. */
export function moneyDifference(a: number, b: number): string {
  const difference = b - a;
  if (difference === 0) return "Same simulated cost";
  const amount = formatINR(Math.abs(difference));
  return difference > 0 ? `B is costlier by ${amount}` : `B is cheaper by ${amount}`;
}

/** Generic amount wording (for example money saved, where higher is better). */
export function moneyAmountDifference(a: number, b: number): string {
  const difference = b - a;
  if (difference === 0) return "Same";
  const amount = formatINR(Math.abs(difference));
  return difference > 0 ? `B is ${amount} higher` : `B is ${amount} lower`;
}

/** Numeric difference with a unit, e.g. "B is 30 req/s higher". */
export function numberDifference(a: number, b: number, unit: string): string {
  const difference = b - a;
  if (difference === 0) return "Same";
  const amount = `${formatNumber(Math.abs(difference))}${unit ? ` ${unit}` : ""}`;
  return difference > 0 ? `B is ${amount} higher` : `B is ${amount} lower`;
}

/** Difference between two percentages, stated in percentage points. */
export function percentPointDifference(a: number, b: number): string {
  const difference = b - a;
  if (difference === 0) return "Same";
  const points = `${formatNumber(Math.abs(difference))} percentage point${Math.abs(difference) === 1 ? "" : "s"}`;
  return difference > 0 ? `B is ${points} higher` : `B is ${points} lower`;
}

/** Peak-to-average ratio wording, handling zero-traffic (null) ratios. */
export function ratioDifference(a: number | null, b: number | null): string {
  if (a === null && b === null) return "Same: no traffic";
  if (a === null) return "B has traffic, A has none";
  if (b === null) return "A has traffic, B has none";
  if (a === b) return "Same";
  const difference = formatNumber(Math.abs(b - a));
  return b > a ? `B is ${difference} higher` : `B is ${difference} lower`;
}

function hourLabel(hour: number): string {
  return `${hour.toString().padStart(2, "0")}:00`;
}

/** "None" or "08:00, 12:00" for a list of hours. */
export function formatHourList(hours: readonly number[]): string {
  if (hours.length === 0) return "None";
  return hours.map(hourLabel).join(", ");
}

/** Compare two lists of hours by count and membership. */
export function hourListDifference(a: readonly number[], b: readonly number[]): string {
  const countDifference = b.length - a.length;
  if (countDifference === 0) {
    const sameHours = a.length === b.length && a.every((hour) => b.includes(hour));
    return sameHours ? "Same hours" : "Same count, different hours";
  }
  const hours = Math.abs(countDifference) === 1 ? "hour" : "hours";
  return countDifference > 0
    ? `B has ${Math.abs(countDifference)} ${hours} more`
    : `B has ${Math.abs(countDifference)} ${hours} fewer`;
}
