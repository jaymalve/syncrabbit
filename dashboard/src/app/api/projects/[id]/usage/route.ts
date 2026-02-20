import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { getPipelineUsage } from "@/lib/server/pipeline";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireRequestUser(req);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const found = await getOwnedProjectOrResponse(id, auth.userId);
    if (!found.ok) return found.response;

    const usage = await getPipelineUsage(found.project.id);
    return NextResponse.json(usage);
  } catch (err) {
    console.error("[projects] usage error:", err);
    return NextResponse.json({ error: "Failed to get usage" }, { status: 500 });
  }
}
