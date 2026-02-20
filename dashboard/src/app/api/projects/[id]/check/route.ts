import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { checkProjectDatabase, decryptProjectDatabaseUrl } from "@/lib/server/projects";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRequestUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const found = await getOwnedProjectOrResponse(id, auth.userId);
    if (!found.ok) return found.response;

    const databaseUrl = decryptProjectDatabaseUrl(found.project.databaseUrlEncrypted);
    const checks = await checkProjectDatabase(databaseUrl);

    return NextResponse.json({ checks });
  } catch (err: unknown) {
    console.error("[projects] check error:", err);
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: `Check failed: ${message}` }, { status: 500 });
  }
}
