import { connection, NextResponse } from "next/server";
import { healthPayload } from "@/lib/health";

// GET /health - never cached. `connection()` opts the handler into
// request-time rendering even though it reads no request data.
export async function GET() {
  await connection();

  return NextResponse.json(healthPayload(process.env), {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}
