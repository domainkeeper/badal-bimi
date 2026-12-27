/**
 * Display helpers. Pure TypeScript (no React) so the engine can build reason
 * strings that the UI shows unchanged. Rounding happens only here, for display.
 */

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const decimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

const dateTime = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** ₹7,320 or ₹19,333.33 - Indian digit grouping, no trailing .00. */
export function formatINR(amount: number): string {
  return inr.format(amount);
}

/** "Rs. 7,320" - ASCII money label for the PDF, because jsPDF's built-in fonts lack ₹. */
export function formatRs(amount: number): string {
  return `Rs. ${decimal.format(amount)}`;
}

/** Short chart-axis money label: ₹850, ₹7.32k, ₹1.5 L, ₹2.4 Cr. */
export function formatCompactINR(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 10000000) return `₹${decimal.format(amount / 10000000)} Cr`;
  if (abs >= 100000) return `₹${decimal.format(amount / 100000)} L`;
  if (abs >= 1000) return `₹${decimal.format(amount / 1000)}k`;
  return formatINR(amount);
}

/** 127.5, 2.35, 1,00,000 - up to two decimals, Indian grouping. */
export function formatNumber(value: number): string {
  return decimal.format(value);
}

/** 53.33% - up to two decimals. */
export function formatPercent(value: number): string {
  return `${decimal.format(value)}%`;
}

/** "27 Dec 2026, 10:30 am" in the viewer's local time; falls back for bad input. */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return dateTime.format(date);
}
