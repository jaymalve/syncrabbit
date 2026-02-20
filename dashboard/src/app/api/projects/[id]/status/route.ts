import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { isPipelineRunning } from "@/lib/server/pipeline";
import { projectUrl } from "@/lib/server/projects";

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

    return NextResponse.json({
      status: found.project.status,
      pipeline_active: await isPipelineRunning(found.project.id),
      url: projectUrl(found.project.id),
    });
  } catch (err) {
    console.error("[projects] status error:", err);
    return NextResponse.json({ error: "Failed to get status" }, { status: 500 });
  }
}
