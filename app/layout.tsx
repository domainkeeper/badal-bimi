import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CloudWise - ABES Cloud workload planner",
  description:
    "Decide how to run your startup's workload on ABES Cloud: service model, simulated monthly costs and 24-hour scaling.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
