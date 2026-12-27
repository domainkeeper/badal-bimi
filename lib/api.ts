import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import type { ApiErrorBody, ApiErrorDetail } from "@/lib/scenarioTypes";
import { workloadSchema, type Workload } from "@/lib/schema";

/**
 * Small helpers shared by the API route handlers: JSON responses with
 * no-store caching, one error shape, and body validation with field details.
 */

const NO_STORE = { "Cache-Control": "no-store" } as const;

export function jsonResponse<T>(body: T, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export function errorResponse(status: number, error: string, details?: ApiErrorDetail[]): NextResponse {
  const body: ApiErrorBody = details && details.length > 0 ? { error, details } : { error };
  return jsonResponse(body, status);
}

/** Convert Zod issues into { path, message } pairs, e.g. "users", "traffic.3", "body". */
export function zodDetails(error: ZodError): ApiErrorDetail[] {
  return error.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.join(".") : "body",
    message: issue.message,
  }));
}

export type WorkloadRequest =
  | { ok: true; workload: Workload }
  | { ok: false; response: NextResponse };

/** Parse the request body and validate it with the shared workload schema. */
export async function readWorkload(request: Request): Promise<WorkloadRequest> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return {
      ok: false,
      response: errorResponse(400, "Invalid JSON body", [
        { path: "body", message: "Request body must be valid JSON." },
      ]),
    };
  }

  const parsed = workloadSchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, response: errorResponse(400, "Invalid workload", zodDetails(parsed.error)) };
  }
  return { ok: true, workload: parsed.data };
}

/** Log the real error server-side and return a generic 500 message to the client. */
export function serverErrorResponse(context: string, message: string, error: unknown): NextResponse {
  console.error(`${context}:`, error);
  return errorResponse(500, message);
}

/**
 * 405 for HTTP methods a route does not support. The Allow header lists the
 * methods that are supported, and the response keeps the JSON error shape.
 */
export function methodNotAllowed(allowed: readonly string[]): NextResponse {
  const response = errorResponse(405, "Method not allowed");
  response.headers.set("Allow", allowed.join(", "));
  return response;
}
