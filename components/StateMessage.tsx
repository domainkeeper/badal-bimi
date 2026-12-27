import type { ReactNode } from "react";

interface StateMessageProps {
  title: string;
  tone?: "neutral" | "error";
  children: ReactNode;
  actions?: ReactNode;
}

/** Centered empty / not-found / error card used by the saved and compare pages. */
export function StateMessage({ title, tone = "neutral", children, actions }: StateMessageProps) {
  const isError = tone === "error";
  return (
    <section
      role={isError ? "alert" : undefined}
      className={`rounded-2xl border bg-white p-6 text-center sm:p-8 ${
        isError ? "border-red-200" : "border-dashed border-slate-300"
      }`}
    >
      <h2 className={`text-base font-semibold ${isError ? "text-red-900" : "text-slate-900"}`}>{title}</h2>
      <div className="mx-auto mt-1.5 max-w-lg text-sm leading-6 text-slate-600">{children}</div>
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{actions}</div>}
    </section>
  );
}
