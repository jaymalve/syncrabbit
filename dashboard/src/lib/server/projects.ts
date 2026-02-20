import pg from "pg";
import { decryptDatabaseUrl, encryptDatabaseUrl, loadEncryptionKey } from "./crypto";
import { updateProjectStatus } from "./db";

export type ProjectCheck = {
  check: string;
  passed: boolean;
  message: string;
};

export function getBaseDomain(): string {
  return process.env.BASE_DOMAIN || "syncrabbit.live";
}

export function projectUrl(projectId: string): string {
  return `wss://${projectId}.${getBaseDomain()}`;
}

export function encryptProjectDatabaseUrl(databaseUrl: string): string {
  return encryptDatabaseUrl(databaseUrl, loadEncryptionKey());
}

export function decryptProjectDatabaseUrl(databaseUrlEncrypted: string): string {
  return decryptDatabaseUrl(databaseUrlEncrypted, loadEncryptionKey());
}

async function runChecks(client: pg.Client): Promise<ProjectCheck[]> {
  const checks: ProjectCheck[] = [];

  const walResult = await client.query("SHOW wal_level");
  const walLevel = walResult.rows[0]?.wal_level;
  checks.push({
    check: "wal_level",
    passed: walLevel === "logical",
    message:
      walLevel === "logical"
        ? `wal_level = ${walLevel}`
        : `wal_level is '${walLevel}', must be 'logical'`,
  });

  const slotsResult = await client.query("SHOW max_replication_slots");
  const maxSlots = parseInt(slotsResult.rows[0]?.max_replication_slots || "0", 10);
  checks.push({
    check: "max_replication_slots",
    passed: maxSlots > 0,
    message: `max_replication_slots = ${maxSlots}`,
  });

  const permResult = await client.query(
    "SELECT rolreplication, rolsuper FROM pg_roles WHERE rolname = current_user"
  );
  const hasRepl = permResult.rows[0]?.rolreplication || permResult.rows[0]?.rolsuper;
  checks.push({
    check: "replication_permission",
    passed: !!hasRepl,
    message: hasRepl
      ? "user has REPLICATION privilege"
      : "user lacks REPLICATION privilege",
  });

  return checks;
}

export async function checkProjectDatabase(databaseUrl: string): Promise<ProjectCheck[]> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    return await runChecks(client);
  } finally {
    await client.end();
  }
}

export async function initProjectDatabase(
  projectId: string,
  databaseUrl: string,
  slotName: string,
  publicationName: string
): Promise<{ ok: boolean; checks: ProjectCheck[] }> {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();

  try {
    const checks = await runChecks(client);
    const allPassed = checks.every((c) => c.passed);

    if (allPassed) {
      const pubExists = await client.query(
        "SELECT 1 FROM pg_publication WHERE pubname = $1",
        [publicationName]
      );

      if (pubExists.rows.length === 0) {
        await client.query(`CREATE PUBLICATION \"${publicationName}\" FOR ALL TABLES`);
      }

      const slotExists = await client.query(
        "SELECT 1 FROM pg_replication_slots WHERE slot_name = $1",
        [slotName]
      );

      if (slotExists.rows.length === 0) {
        await client.query(
          `SELECT pg_create_logical_replication_slot('${slotName}', 'pgoutput')`
        );
      }

      await updateProjectStatus(projectId, "active");
      return { ok: true, checks };
    }

    const errors = checks
      .filter((c) => !c.passed)
      .map((c) => `${c.check}: ${c.message}`)
      .join("; ");
    await updateProjectStatus(projectId, "error", errors);

    return { ok: false, checks };
  } finally {
    await client.end();
  }
}
