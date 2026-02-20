import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { resolveRequestUserWithReason } from "./auth";

export const nodeRuntime = "nodejs";

export function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function internalError(message: string, error?: unknown) {
  console.error(message, error);
  return NextResponse.json({ error: message }, { status: 500 });
}

export async function requireRequestUser(req: NextRequest): Promise<
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse }
> {
  void req;
  const auth = await resolveRequestUserWithReason();
  if (!auth.ok) {
    const payload: { error: string; detail?: string } = {
      error: "Missing or invalid authentication",
    };
    if (process.env.NODE_ENV !== "production") {
      payload.detail = auth.reason;
    }

    return {
      ok: false,
      response: NextResponse.json(payload, { status: 401 }),
    };
  }

  return { ok: true, userId: auth.auth.userId };
}
