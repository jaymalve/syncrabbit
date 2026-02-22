"use client";

import { useEffect, useState } from "react";

import { capitalize } from "@/lib/utils/capitalize";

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

const panelClass =
  "rounded-md border border-white/10 bg-zinc-950 p-[18px] lg:p-3";
const labelClass =
  "text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500";
const primaryButtonClass =
  "rounded-md border border-transparent bg-zinc-50 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-900 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50 lg:px-2.5 lg:py-1.5 lg:text-xs min-w-[140px] text-center cursor-pointer";
const secondaryButtonClass =
  "rounded-md border border-white/10 bg-zinc-800 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-50 transition hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50 lg:px-2.5 lg:py-1.5 lg:text-xs min-w-[140px] text-center cursor-pointer";
const dangerButtonClass =
  "rounded-md border border-red-500 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-red-500 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50 lg:px-2.5 lg:py-1.5 lg:text-xs min-w-[140px] text-center cursor-pointer";

type Tone = "ok" | "error" | "pending";

function getStatusTone(status: string) {
  if (capitalize(status) === "Active") return { text: "text-green-500", dot: "bg-green-500" };
  if (capitalize(status) === "Error") return { text: "text-red-500", dot: "bg-red-500" };
  return { text: "text-amber-500", dot: "bg-amber-500" };
}


function StatusBadge({ status }: { status: string }) {
  const tone = getStatusTone(status);

  return (
    <span className={`inline-flex items-center gap-2 font-bold ${tone.text}`}>
      <span className={`inline-block size-2 rounded-full ${tone.dot}`}></span>
      {status}
    </span>
  );
}

function MetadataRow({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className="grid grid-cols-[100px_1fr] items-baseline gap-2 lg:grid-cols-[1fr_1fr]">
      <span className={labelClass}>{label}</span>
      <span
        className={`${muted ? "text-zinc-500 " : ""}truncate`}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}

function MetricTile({
  title,
  primaryValue,
  statusLabel,
  statusClassName,
  metaLines,
}: {
  title: string;
  primaryValue: string;
  statusLabel: string;
  statusClassName: string;
  metaLines: string[];
}) {
  return (
    <div className={`${panelClass} grid gap-2`}>
      <p className={`${labelClass} m-0`}>{title}</p>
      <p className="m-0 text-[28px] font-bold leading-none lg:text-[22px]">
        {primaryValue}
      </p>
      <p className={`m-0 font-bold ${statusClassName}`}>{statusLabel}</p>
      {metaLines.map((line) => (
        <p
          key={line}
          className="m-0 truncate text-[13px] text-zinc-500 lg:text-xs"
          title={line}
        >
          {line}
        </p>
      ))}
    </div>
  );
}

export function ProjectDetail({ projectId }: { projectId: string }) {
  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [status, setStatus] = useState<StatusData | null>(null);
  const [usage, setUsage] = useState<UsageData>(EMPTY_USAGE);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshingUsage, setRefreshingUsage] = useState(false);

  async function loadUsage() {
    const usageRes = await fetch(`/api/projects/${projectId}/usage`, {
      cache: "no-store",
    });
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
    return <div className={panelClass}>Loading project...</div>;
  }

  const pipelineTone = status?.pipeline_active
    ? getStatusTone("ok")
    : getStatusTone("pending");
  const usageActiveClass = usage.active ? "text-green-500" : "text-amber-500";
  const usageWindowLabel =
    usage.window_label === "month_to_date" ? "Month to date" : "Month to date";
  const usageUpdatedAt = usage.updated_at
    ? new Date(usage.updated_at).toLocaleString()
    : "No live data";
  const runningLabel = busy ? `Running: ${busy}...` : "";
  const pipelineLabel = status?.pipeline_active ? "Active" : "Inactive";
  const usageLiveLabel = usage.active
    ? "Live meter active"
    : "Live meter unavailable";
  const usageGuardrailLabel = usage.active
    ? "Display-only guardrail"
    : "Guardrail awaiting live data";

  return (
    <div className="grid w-full gap-3.5 lg:h-full lg:grid-rows-[auto_auto_minmax(0,1fr)_auto] lg:gap-2 lg:overflow-hidden">
      <div
        className={`${panelClass} flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between lg:gap-2`}
      >
        <div>
          <p className={`${labelClass} m-0 mb-2`}>Project</p>
          <h2 className="m-0 text-2xl leading-tight lg:text-xl">
            {project.name}
          </h2>
          <p className="m-0 mt-1 text-sm text-zinc-500">{project.id}</p>
        </div>
        <div className="flex flex-wrap gap-4 lg:gap-5">
          <div className="grid gap-0.5">
            <span className={labelClass}>Status</span>
            <StatusBadge status={capitalize(project.status)} />
          </div>
          <div className="grid gap-0.5">
            <span className={labelClass}>Pipeline</span>
            <span
              className={`inline-flex items-center gap-2 font-bold ${pipelineTone.text}`}
            >
              <span
                className={`inline-block size-2 rounded-full ${pipelineTone.dot}`}
              ></span>
              {pipelineLabel}
            </span>
          </div>
        </div>
      </div>

      {project.last_error && (
        <div className={`${panelClass} border-red-500/30`}>
          <p className={`${labelClass} m-0`}>Latest runtime issue</p>
          <p
            className="m-0 mt-1 truncate font-semibold text-red-500"
            title={project.last_error}
          >
            {project.last_error}
          </p>
        </div>
      )}

      <div className="grid gap-3.5 lg:grid-cols-[1.5fr_1.5fr] lg:gap-2">
        <div className={panelClass}>
          <div className="mb-3 flex items-center justify-between gap-3 lg:mb-2">
            <h3 className="m-0 text-base">Lifecycle controls</h3>
            <p
              className={`m-0 text-xs ${busy ? "font-bold text-amber-500" : "text-zinc-500"}`}
            >
              {runningLabel}
            </p>
          </div>

          <div className="pt-1">
            <p className={`${labelClass} mb-2`}>Validation</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={secondaryButtonClass}
                onClick={() =>
                  runAction("check", `/api/projects/${projectId}/check`)
                }
                disabled={busy !== null}
              >
                {busy === "check" ? "Checking..." : "Check"}
              </button>
            </div>
          </div>

          <div className="mt-3 border-t border-white/5 pt-3 lg:mt-2 lg:pt-2">
            <p className={`${labelClass} mb-2`}>Activation path</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={primaryButtonClass}
                onClick={() =>
                  runAction("init", `/api/projects/${projectId}/init`)
                }
                disabled={busy !== null}
              >
                {busy === "init" ? "Initializing..." : "Init"}
              </button>
              <button
                className={primaryButtonClass}
                onClick={() =>
                  runAction("start", `/api/projects/${projectId}/start`)
                }
                disabled={busy !== null}
              >
                {busy === "start" ? "Starting..." : "Start"}
              </button>
            </div>
          </div>

          <div className="mt-3 border-t border-white/5 pt-3 lg:mt-2 lg:pt-2">
            <p className={`${labelClass} mb-2`}>Shutdown and maintenance</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={dangerButtonClass}
                onClick={() =>
                  runAction("stop", `/api/projects/${projectId}/stop`)
                }
                disabled={busy !== null}
              >
                {busy === "stop" ? "Stopping..." : "Stop"}
              </button>
              <button
                className={secondaryButtonClass}
                onClick={() =>
                  runAction("generate", `/api/projects/${projectId}/generate`)
                }
                disabled={busy !== null}
              >
                {busy === "generate" ? "Generating..." : "Generate Types"}
              </button>
            </div>
          </div>
        </div>

        <div className={`${panelClass} grid content-start gap-2.5`}>
          <h3 className="m-0 text-base">Project configuration</h3>
          <MetadataRow label="Project ID" value={project.id} muted />
          <MetadataRow
            label="Publication"
            value={project.publication_name}
            muted
          />
          <MetadataRow label="Slot" value={project.slot_name} muted />
          <MetadataRow label="WebSocket URL" value={project.url} muted />
        </div>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <h3 className="m-0 text-base">Observability</h3>
          <button
            className={secondaryButtonClass}
            onClick={refreshUsage}
            disabled={refreshingUsage || busy !== null}
          >
            {refreshingUsage ? "Refreshing usage..." : "Refresh usage"}
          </button>
        </div>
        <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3 lg:gap-2">
          <MetricTile
            title="Outbound deliveries"
            primaryValue={usage.outbound_deliveries_mtd.toLocaleString()}
            statusLabel={usageLiveLabel}
            statusClassName={usageActiveClass}
            metaLines={[
              `Window: ${usageWindowLabel}`,
              `Updated: ${usageUpdatedAt}`,
            ]}
          />
          <MetricTile
            title="Egress GB"
            primaryValue={usage.egress_gb_mtd.toFixed(3)}
            statusLabel={usageLiveLabel}
            statusClassName={usageActiveClass}
            metaLines={[
              `Bytes: ${usage.egress_bytes_mtd.toLocaleString()}`,
              `Window: ${usageWindowLabel}`,
            ]}
          />
          <MetricTile
            title="Peak concurrent subscriptions"
            primaryValue={usage.peak_concurrent_subscriptions_mtd.toLocaleString()}
            statusLabel={usageGuardrailLabel}
            statusClassName={usageActiveClass}
            metaLines={[
              `Current concurrent: ${usage.current_concurrent_subscriptions.toLocaleString()}`,
              `Window: ${usageWindowLabel}`,
            ]}
          />
        </div>
      </div>

      {error && (
        <div className={`${panelClass} border-red-500/30`}>
          <p className={`${labelClass} m-0`}>Operation error</p>
          <p
            className="m-0 mt-1 truncate font-semibold text-red-500"
            title={error}
          >
            {error}
          </p>
        </div>
      )}
    </div>
  );
}
