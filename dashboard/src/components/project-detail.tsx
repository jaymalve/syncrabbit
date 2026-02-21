"use client";

import { useEffect, useState } from "react";

type ProjectDetailData = {
  id: string;
  name: string;
  status: string;
  slot_name: string;
  publication_name: string;
  last_error: string | null;
  url: string;
};

type StatusData = {
  status: string;
  pipeline_active: boolean;
  url: string;
};

type UsageData = {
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

const EMPTY_USAGE: UsageData = {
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

export function ProjectDetail({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [status, setStatus] = useState<StatusData | null>(null);
  const [usage, setUsage] = useState<UsageData>(EMPTY_USAGE);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshingUsage, setRefreshingUsage] = useState(false);

  async function loadUsage() {
    const usageRes = await fetch(`/api/projects/${projectId}/usage`, { cache: "no-store" });
    if (!usageRes.ok) {
      setUsage(EMPTY_USAGE);
      return;
    }
    setUsage((await usageRes.json()) as UsageData);
  }

  async function load() {
    const [projectRes, statusRes, usageRes] = await Promise.all([
      fetch(`/api/projects/${projectId}`, { cache: "no-store" }),
      fetch(`/api/projects/${projectId}/status`, { cache: "no-store" }),
      fetch(`/api/projects/${projectId}/usage`, { cache: "no-store" }),
    ]);

    if (!projectRes.ok) throw new Error(await projectRes.text());
    if (!statusRes.ok) throw new Error(await statusRes.text());

    setProject((await projectRes.json()) as ProjectDetailData);
    setStatus((await statusRes.json()) as StatusData);
    if (usageRes.ok) {
      setUsage((await usageRes.json()) as UsageData);
    } else {
      setUsage(EMPTY_USAGE);
    }
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [projectId]);

  async function refreshUsage() {
    setRefreshingUsage(true);
    try {
      await loadUsage();
    } catch {
      setUsage(EMPTY_USAGE);
    } finally {
      setRefreshingUsage(false);
    }
  }

  async function runAction(label: string, path: string) {
    setError(null);
    setBusy(label);
    try {
      const res = await fetch(path, { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(null);
    }
  }

  if (!project) {
    return <div className="card">Loading project...</div>;
  }

  const usageActiveClass = usage.active ? "status-ok" : "status-pending";
  const usageWindowLabel = usage.window_label === "month_to_date" ? "Month to date" : "Month to date";
  const usageUpdatedAt = usage.updated_at
    ? new Date(usage.updated_at).toLocaleString()
    : "No live data";

  return (
    <div className="grid">
      <div className="card">
        <h2 style={{ marginTop: 0 }}>{project.name}</h2>
        <p className="muted">ID: {project.id}</p>
        <p>
          Status:{" "}
          <span className={`status-${project.status === "active" ? "ok" : project.status === "error" ? "error" : "pending"}`}>
            <span className={`status-dot status-dot-${project.status === "active" ? "ok" : project.status === "error" ? "error" : "pending"}`}></span>
            {project.status}
          </span>
        </p>
        <p>Pipeline active: {status?.pipeline_active ? "yes" : "no"}</p>
        <p className="muted">Publication: {project.publication_name}</p>
        <p className="muted">Slot: {project.slot_name}</p>
        <p className="muted">WebSocket URL: {project.url}</p>
        {project.last_error && (
          <p className="status-error">Last error: {project.last_error}</p>
        )}
      </div>

      <div className="card" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          className="btn btn-secondary"
          onClick={() => runAction("check", `/api/projects/${projectId}/check`)}
          disabled={busy !== null}
        >
          {busy === "check" ? "Checking..." : "Check"}
        </button>
        <button
          className="btn btn-primary"
          onClick={() => runAction("init", `/api/projects/${projectId}/init`)}
          disabled={busy !== null}
        >
          {busy === "init" ? "Initializing..." : "Init"}
        </button>
        <button
          className="btn btn-primary"
          onClick={() => runAction("start", `/api/projects/${projectId}/start`)}
          disabled={busy !== null}
        >
          {busy === "start" ? "Starting..." : "Start"}
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => runAction("stop", `/api/projects/${projectId}/stop`)}
          disabled={busy !== null}
        >
          {busy === "stop" ? "Stopping..." : "Stop"}
        </button>
        <button
          className="btn btn-secondary"
          onClick={() => runAction("generate", `/api/projects/${projectId}/generate`)}
          disabled={busy !== null}
        >
          {busy === "generate" ? "Generating..." : "Generate Types"}
        </button>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Outbound deliveries</h3>
        <button
          className="btn btn-secondary"
          onClick={refreshUsage}
          disabled={refreshingUsage || busy !== null}
          style={{ marginBottom: 12 }}
        >
          {refreshingUsage ? "Refreshing usage..." : "Refresh usage"}
        </button>
        <p style={{ fontSize: 28, margin: "8px 0 0" }}>{usage.outbound_deliveries_mtd.toLocaleString()}</p>
        <p className={usageActiveClass} style={{ marginBottom: 0 }}>
          {usage.active ? "Live meter active" : "Live meter unavailable"}
        </p>
        <p className="muted">Window: {usageWindowLabel}</p>
        <p className="muted">Updated: {usageUpdatedAt}</p>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Egress GB</h3>
        <p style={{ fontSize: 28, margin: "8px 0 0" }}>{usage.egress_gb_mtd.toFixed(3)}</p>
        <p className={usageActiveClass} style={{ marginBottom: 0 }}>
          {usage.active ? "Live meter active" : "Live meter unavailable"}
        </p>
        <p className="muted">Bytes: {usage.egress_bytes_mtd.toLocaleString()}</p>
        <p className="muted">Window: {usageWindowLabel}</p>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Peak concurrent subscriptions</h3>
        <p style={{ fontSize: 28, margin: "8px 0 0" }}>
          {usage.peak_concurrent_subscriptions_mtd.toLocaleString()}
        </p>
        <p className={usageActiveClass} style={{ marginBottom: 0 }}>
          {usage.active ? "Display-only guardrail" : "Guardrail awaiting live data"}
        </p>
        <p className="muted">
          Current concurrent: {usage.current_concurrent_subscriptions.toLocaleString()}
        </p>
        <p className="muted">Window: {usageWindowLabel}</p>
      </div>

      {error && <div className="card status-error">{error}</div>}
    </div>
  );
}
