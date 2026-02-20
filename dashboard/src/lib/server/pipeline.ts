const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL || "http://127.0.0.1:3003";
const ADMIN_SECRET = process.env.ADMIN_SECRET || "";

export type PipelineUsage = {
  active: boolean;
  outbound_deliveries_mtd: number;
  egress_bytes_mtd: number;
  egress_gb_mtd: number;
  peak_concurrent_subscriptions_mtd: number;
  current_concurrent_subscriptions: number;
  window_start_utc: string | null;
  window_label: "month_to_date";
  updated_at: string | null;
};

function adminHeaders(json = false): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Admin-Secret": ADMIN_SECRET,
  };
  if (json) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

export async function startPipeline(
  projectId: string,
  databaseUrlEncrypted: string,
  slotName: string,
  publicationName: string
): Promise<void> {
  const res = await fetch(`${ORCHESTRATOR_URL}/admin/pipelines/${projectId}/start`, {
    method: "POST",
    headers: adminHeaders(true),
    body: JSON.stringify({
      database_url_encrypted: databaseUrlEncrypted,
      slot_name: slotName,
      publication_name: publicationName,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to start pipeline: ${res.status} ${body}`);
  }
}

export async function stopPipeline(projectId: string): Promise<void> {
  const res = await fetch(`${ORCHESTRATOR_URL}/admin/pipelines/${projectId}/stop`, {
    method: "POST",
    headers: adminHeaders(),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Failed to stop pipeline: ${res.status} ${body}`);
  }
}

export async function isPipelineRunning(projectId: string): Promise<boolean> {
  try {
    const res = await fetch(`${ORCHESTRATOR_URL}/admin/pipelines/${projectId}/status`, {
      headers: adminHeaders(),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { active: boolean };
    return data.active;
  } catch {
    return false;
  }
}

const EMPTY_USAGE: PipelineUsage = {
  active: false,
  outbound_deliveries_mtd: 0,
  egress_bytes_mtd: 0,
  egress_gb_mtd: 0,
  peak_concurrent_subscriptions_mtd: 0,
  current_concurrent_subscriptions: 0,
  window_start_utc: null,
  window_label: "month_to_date",
  updated_at: null,
};

export async function getPipelineUsage(projectId: string): Promise<PipelineUsage> {
  try {
    const res = await fetch(`${ORCHESTRATOR_URL}/admin/pipelines/${projectId}/usage`, {
      headers: adminHeaders(),
      cache: "no-store",
    });
    if (!res.ok) return EMPTY_USAGE;

    const data = (await res.json()) as Partial<PipelineUsage>;
    return {
      active: data.active ?? false,
      outbound_deliveries_mtd: data.outbound_deliveries_mtd ?? 0,
      egress_bytes_mtd: data.egress_bytes_mtd ?? 0,
      egress_gb_mtd: data.egress_gb_mtd ?? 0,
      peak_concurrent_subscriptions_mtd: data.peak_concurrent_subscriptions_mtd ?? 0,
      current_concurrent_subscriptions: data.current_concurrent_subscriptions ?? 0,
      window_start_utc: data.window_start_utc ?? null,
      window_label: "month_to_date",
      updated_at: data.updated_at ?? null,
    };
  } catch {
    return EMPTY_USAGE;
  }
}
