import { NextRequest, NextResponse } from "next/server";
import { createProject, listProjects } from "@/lib/server/db";
import { encryptProjectDatabaseUrl, projectUrl } from "@/lib/server/projects";
import { requireRequestUser } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireRequestUser(req);
  if (!auth.ok) return auth.response;

  try {
    const projects = await listProjects(auth.userId);
    return NextResponse.json(
      projects.map((p) => ({
        id: p.id,
        name: p.name,
        status: p.status,
        url: projectUrl(p.id),
      }))
    );
  } catch (err) {
    console.error("[projects] list error:", err);
    return NextResponse.json({ error: "Failed to list projects" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireRequestUser(req);
  if (!auth.ok) return auth.response;

  const body = (await req.json().catch(() => null)) as
    | { name?: string; database_url?: string }
    | null;

  const name = body?.name?.trim();
  const databaseUrl = body?.database_url?.trim();

  if (!name || !databaseUrl) {
    return NextResponse.json(
      { error: "name and database_url are required" },
      { status: 400 }
    );
  }

  try {
    const encrypted = encryptProjectDatabaseUrl(databaseUrl);
    const project = await createProject(name, auth.userId, encrypted);

    return NextResponse.json({
      project_id: project.id,
      url: projectUrl(project.id),
    });
  } catch (err) {
    console.error("[projects] create error:", err);
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 });
  }
}
