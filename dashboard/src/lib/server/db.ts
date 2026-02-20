import { PrismaClient } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export async function createProject(
  name: string,
  ownerId: string,
  databaseUrlEncrypted: string
) {
  const id = uuidv4().replace(/-/g, "").slice(0, 10);

  return prisma.project.create({
    data: { id, name, ownerId, databaseUrlEncrypted },
  });
}

export async function getProject(projectId: string) {
  return prisma.project.findUnique({ where: { id: projectId } });
}

export async function listProjects(ownerId: string) {
  return prisma.project.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
  });
}

export async function updateProjectStatus(
  projectId: string,
  status: string,
  lastError: string | null = null
) {
  await prisma.project.update({
    where: { id: projectId },
    data: { status, lastError },
  });
}

export async function deleteProject(projectId: string): Promise<boolean> {
  try {
    await prisma.project.delete({ where: { id: projectId } });
    return true;
  } catch {
    return false;
  }
}

export async function ensureUserForClerk(clerkUserId: string, email: string) {
  const existing = await prisma.user.findFirst({
    where: {
      OR: [{ clerkUserId }, { email }],
    },
  });

  if (existing) {
    if (!existing.clerkUserId) {
      return prisma.user.update({
        where: { id: existing.id },
        data: { clerkUserId },
      });
    }
    return existing;
  }

  return prisma.user.create({
    data: {
      clerkUserId,
      email,
    },
  });
}
