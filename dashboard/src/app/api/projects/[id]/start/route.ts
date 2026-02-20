import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { startPipeline } from "@/lib/server/pipeline";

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

    await startPipeline(
      found.project.id,
      found.project.databaseUrlEncrypted,
      found.project.slotName,
      found.project.publicationName
    );

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    console.error("[projects] start error:", err);
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: `Failed to start pipeline: ${message}` }, { status: 500 });
  }
}
