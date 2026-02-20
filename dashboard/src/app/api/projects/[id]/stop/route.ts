import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { stopPipeline } from "@/lib/server/pipeline";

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

    await stopPipeline(found.project.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[projects] stop error:", err);
    return NextResponse.json({ error: "Failed to stop pipeline" }, { status: 500 });
  }
}
