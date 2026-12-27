import { connection, NextResponse } from "next/server";
import { methodNotAllowed } from "@/lib/api";
import { healthPayload } from "@/lib/health";

const ALLOWED = ["GET"] as const;

// GET /health - never cached. `connection()` opts the handler into
// request-time rendering even though it reads no request data.
export async function GET() {
  await connection();

  return NextResponse.json(healthPayload(process.env), {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export const POST = () => methodNotAllowed(ALLOWED);
export const PUT = () => methodNotAllowed(ALLOWED);
export const PATCH = () => methodNotAllowed(ALLOWED);
export const DELETE = () => methodNotAllowed(ALLOWED);
export const OPTIONS = () => methodNotAllowed(ALLOWED);
