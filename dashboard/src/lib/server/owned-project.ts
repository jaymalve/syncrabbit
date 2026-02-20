import { NextResponse } from "next/server";
import { getProject } from "./db";

export async function getOwnedProjectOrResponse(projectId: string, userId: string) {
  const project = await getProject(projectId);
  if (!project) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Project not found" }, { status: 404 }),
    };
  }

  if (project.ownerId !== userId) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Not your project" }, { status: 403 }),
    };
  }

  return { ok: true as const, project };
}
