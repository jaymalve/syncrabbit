import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { decryptProjectDatabaseUrl, initProjectDatabase } from "@/lib/server/projects";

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
    const result = await initProjectDatabase(
      found.project.id,
      databaseUrl,
      found.project.slotName,
      found.project.publicationName
    );

    return NextResponse.json(result);
  } catch (err: unknown) {
    console.error("[projects] init error:", err);
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: `Init failed: ${message}` }, { status: 500 });
  }
}
