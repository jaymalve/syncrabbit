import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { resolveRequestUser } from "./auth";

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
  const auth = await resolveRequestUser();
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Missing or invalid authentication" },
        { status: 401 }
      ),
    };
  }

  return { ok: true, userId: auth.userId };
}
