import { NextRequest, NextResponse } from "next/server";
import { deleteProject } from "@/lib/server/db";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { stopPipeline } from "@/lib/server/pipeline";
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
      id: found.project.id,
      name: found.project.name,
      status: found.project.status,
      slot_name: found.project.slotName,
      publication_name: found.project.publicationName,
      last_error: found.project.lastError,
      url: projectUrl(found.project.id),
    });
  } catch (err) {
    console.error("[projects] get error:", err);
    return NextResponse.json({ error: "Failed to get project" }, { status: 500 });
  }
}

export async function DELETE(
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
    await deleteProject(found.project.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[projects] delete error:", err);
    return NextResponse.json({ error: "Failed to delete project" }, { status: 500 });
  }
}
