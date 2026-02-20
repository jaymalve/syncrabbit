import { NextRequest, NextResponse } from "next/server";
import { requireRequestUser } from "@/lib/server/http";
import { getOwnedProjectOrResponse } from "@/lib/server/owned-project";
import { generateTypescriptSchema } from "@/lib/server/codegen";
import { decryptProjectDatabaseUrl } from "@/lib/server/projects";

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
    const typescript = await generateTypescriptSchema(databaseUrl);

    return NextResponse.json({ typescript });
  } catch (err: unknown) {
    console.error("[projects] generate error:", err);
    const message = err instanceof Error ? err.message : "unknown error";
    return NextResponse.json({ error: `Generate failed: ${message}` }, { status: 500 });
  }
}
