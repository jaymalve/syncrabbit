"use client";

import {
  useEffect,
  useState,
  useCallback,
  useRef,
  useMemo,
  type CSSProperties,
} from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import Image from "next/image";
import { Check, Copy, Terminal } from "lucide-react";
import FadeInUp from "./FadeInUp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type TaskStatus = "todo" | "in_progress" | "done";

interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: string;
}

const BASE_TASKS: Task[] = [
  { id: "1", title: "Design system", status: "done", assignee: "AC" },
  { id: "2", title: "Auth flow", status: "in_progress", assignee: "BP" },
  { id: "3", title: "API endpoints", status: "todo", assignee: "CD" },
  { id: "4", title: "Landing page", status: "todo", assignee: "DL" },
  { id: "5", title: "Setup CI/CD", status: "in_progress", assignee: "EZ" },
];

const INSERT_TASK: Task = {
  id: "6",
  title: "Write tests",
  status: "todo",
  assignee: "FW",
};

type Operation = "move" | "complete" | "insert";
type Phase = "idle" | "active" | "hold";
type FrameworkKey = "nextjs" | "react" | "node";
type PackageManagerKey = "npm" | "pnpm" | "yarn" | "bun";

const OPERATIONS: Operation[] = ["move", "complete", "insert"];

const COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "To Do" },
  { key: "in_progress", label: "In Progress" },
  { key: "done", label: "Done" },
];

const DEMO_ACCENTS = {
  amber: "rgb(234 179 8)",
  green: "rgb(34 197 94)",
  amberSoft: "rgba(234,179,8,0.14)",
  greenSoft: "rgba(34,197,94,0.14)",
  amberLane: "rgba(234,179,8,0.08)",
  greenLane: "rgba(34,197,94,0.08)",
};

const DEMO_TEXT = {
  label: "#6a685f",
  muted: "#8c8a80",
  body: "#d8d7d1",
  primary: "#f2f1eb",
  subtle: "#535149",
};

const DEMO_CHROME = {
  base: "#1a1910",
  active: "#221f15",
  border: "#302d22",
  chip: "#13130a",
  chipText: "#6f6d64",
};

const SHIMMER_COLORS: Record<Operation, string> = {
  move: DEMO_ACCENTS.amberSoft,
  complete: DEMO_ACCENTS.amberSoft,
  insert: DEMO_ACCENTS.greenSoft,
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "todo",
  in_progress: "in_progress",
  done: "done",
};

const OPERATION_TARGET_COLUMN: Record<Operation, TaskStatus> = {
  move: "in_progress",
  complete: "done",
  insert: "todo",
};

const FRAMEWORK_OPTIONS: Array<{
  key: FrameworkKey;
  label: string;
  packageName: string;
}> = [
  { key: "nextjs", label: "Next.js", packageName: "@syncrabbit/nextjs" },
  { key: "react", label: "React", packageName: "@syncrabbit/react" },
  { key: "node", label: "Node", packageName: "@syncrabbit/node" },
];

const PACKAGE_MANAGER_OPTIONS: Array<{ key: PackageManagerKey; label: string }> = [
  { key: "npm", label: "npm" },
  { key: "pnpm", label: "pnpm" },
  { key: "yarn", label: "yarn" },
  { key: "bun", label: "bun" },
];

function buildInstallCommand(
  packageManager: PackageManagerKey,
  packageName: string,
): string {
  if (packageManager === "npm") return `npm i ${packageName}`;
  if (packageManager === "pnpm") return `pnpm add ${packageName}`;
  if (packageManager === "yarn") return `yarn add ${packageName}`;
  return `bun add ${packageName}`;
}

export default function Hero() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [opIndex, setOpIndex] = useState(0);
  const [selectedFramework, setSelectedFramework] =
    useState<FrameworkKey>("nextjs");
  const [selectedPackageManager, setSelectedPackageManager] =
    useState<PackageManagerKey>("npm");
  const [copied, setCopied] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const operation = OPERATIONS[opIndex % 3];

  const displayTasks = useMemo(() => {
    if (operation === "insert" && phase !== "idle") {
      return [...BASE_TASKS, INSERT_TASK];
    }
    return BASE_TASKS;
  }, [operation, phase]);

  const getDisplayStatus = useCallback(
    (task: Task): TaskStatus => {
      if (operation === "move" && task.id === "3" && phase !== "idle")
        return "in_progress";
      if (operation === "complete" && task.id === "5" && phase !== "idle")
        return "done";
      return task.status;
    },
    [operation, phase],
  );

  const displayTasksWithStatus = useMemo(
    () =>
      displayTasks.map((t) => ({ ...t, displayStatus: getDisplayStatus(t) })),
    [displayTasks, getDisplayStatus],
  );

  const runCycle = useCallback((index: number) => {
    timersRef.current.forEach(clearTimeout);

    setOpIndex(index);
    setPhase("idle");

    const t1 = setTimeout(() => {
      setPhase("active");
    }, 1100);

    const t2 = setTimeout(() => {
      setPhase("hold");
    }, 1750);

    timersRef.current = [t1, t2];
  }, []);

  useEffect(() => {
    let currentIndex = 0;
    runCycle(currentIndex);

    const interval = setInterval(() => {
      currentIndex = (currentIndex + 1) % 3;
      runCycle(currentIndex);
    }, 3500);

    return () => {
      timersRef.current.forEach(clearTimeout);
      clearInterval(interval);
    };
  }, [runCycle]);

  const shimmerColor = SHIMMER_COLORS[operation];
  const noColor = "rgba(0,0,0,0)";

  const activeRowId =
    operation === "move" ? "3" : operation === "complete" ? "5" : "6";
  const selectedPackageName =
    FRAMEWORK_OPTIONS.find((option) => option.key === selectedFramework)
      ?.packageName ?? FRAMEWORK_OPTIONS[0].packageName;
  const selectedCommand = buildInstallCommand(
    selectedPackageManager,
    selectedPackageName,
  );
  const activeColumnKey = OPERATION_TARGET_COLUMN[operation];
  const activeChromePane = operation === "complete" ? "ui" : "db";
  const demoVars = {
    "--demo-text-label": DEMO_TEXT.label,
    "--demo-text-muted": DEMO_TEXT.muted,
    "--demo-text-body": DEMO_TEXT.body,
    "--demo-text-primary": DEMO_TEXT.primary,
    "--demo-text-subtle": DEMO_TEXT.subtle,
    "--demo-chrome-base": DEMO_CHROME.base,
    "--demo-chrome-active": DEMO_CHROME.active,
    "--demo-chrome-border": DEMO_CHROME.border,
    "--demo-chip-bg": DEMO_CHROME.chip,
    "--demo-chip-text": DEMO_CHROME.chipText,
  } as CSSProperties;

  const handleCopyCommand = useCallback(async () => {
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard) {
        setCopied(false);
        return;
      }
      await navigator.clipboard.writeText(selectedCommand);
      setCopied(true);
      if (copyResetTimerRef.current) {
        clearTimeout(copyResetTimerRef.current);
      }
      copyResetTimerRef.current = setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch {
      setCopied(false);
    }
  }, [selectedCommand]);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) {
        clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  return (
    <section
      id="install"
      className="relative overflow-hidden px-6 pt-[100px] pb-[120px] md:px-12 md:pt-[130px] md:pb-[160px] lg:px-20"
    >
      <div className="relative mx-auto max-w-[1200px]">
        <FadeInUp>
          <h1 className="text-[1.3rem] font-medium tracking-tighter text-[#FAFAFA] md:text-[1.8rem] font-normal leading-[1.1]">
            The easiest real-time you&apos;ll ever ship.
          </h1>
        </FadeInUp>

        <FadeInUp delay={0.2}>
          <div className="mt-8 max-w-[560px]">
            <Tabs
              value={selectedFramework}
              onValueChange={(value) => setSelectedFramework(value as FrameworkKey)}
              className="w-full"
            >
              <div className="overflow-x-auto pb-2">
                <TabsList className="h-auto w-max rounded-full border border-[#2a2820] bg-[#1a1910] p-1">
                  {FRAMEWORK_OPTIONS.map((framework) => (
                    <TabsTrigger
                      key={framework.key}
                      value={framework.key}
                      className="h-auto shrink-0 rounded-full border border-transparent px-4 py-2 text-sm font-medium text-[#A1A1AA] transition-colors data-[state=active]:border-[#FAFAFA] data-[state=active]:bg-[#FAFAFA] data-[state=active]:text-[#13130a]"
                    >
                      {framework.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>

              {FRAMEWORK_OPTIONS.map((framework) => (
                <TabsContent key={framework.key} value={framework.key} className="mt-3">
                  <div className="overflow-hidden rounded-xl border border-[#2a2820] bg-[#0f0f0f]">
                    <div className="flex items-center justify-between gap-3 border-b border-[#2a2820] px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#2a2820] bg-[#151515] text-[#8a8a8a]">
                          <Terminal className="h-3.5 w-3.5" />
                        </span>
                        <Tabs
                          value={selectedPackageManager}
                          onValueChange={(value) =>
                            setSelectedPackageManager(value as PackageManagerKey)
                          }
                          className="min-w-0"
                        >
                          <div className="overflow-x-auto">
                            <TabsList className="h-auto min-w-max gap-1 rounded-lg border border-[#2a2820] bg-[#151515] p-1">
                              {PACKAGE_MANAGER_OPTIONS.map((manager) => (
                                <TabsTrigger
                                  key={manager.key}
                                  value={manager.key}
                                  className="h-7 rounded-md px-2.5 py-1 text-sm text-[#8a8a8a] data-[state=active]:border-[#3a3a3a] data-[state=active]:bg-[#0f0f0f] data-[state=active]:text-[#e5e5e5]"
                                >
                                  {manager.label}
                                </TabsTrigger>
                              ))}
                            </TabsList>
                          </div>
                        </Tabs>
                      </div>

                      <button
                        type="button"
                        onClick={handleCopyCommand}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-[#8a8a8a] transition-colors hover:border-[#2a2820] hover:bg-[#151515] hover:text-[#e5e5e5]"
                        aria-label={copied ? "Copied" : "Copy install command"}
                      >
                        {copied ? (
                          <Check className="h-4 w-4 text-[#77e2a9]" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <div className="px-4 py-4">
                      <code className="block truncate font-mono text-sm text-[#9b9b9b]">
                        {buildInstallCommand(
                          selectedPackageManager,
                          framework.packageName,
                        )}
                      </code>
                    </div>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </div>
        </FadeInUp>

        {/* Demo window */}
        <FadeInUp delay={0.3}>
          <div
            className="relative mt-16 overflow-hidden rounded-2xl border border-[#d7d8d3]/70 md:mt-20"
            style={demoVars}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0"
            >
              <Image
                src="/hero-backdrop.png"
                alt=""
                fill
                sizes="(min-width: 1280px) 1200px, 100vw"
                className="object-cover object-center"
                priority
              />
            </div>

            <div className="relative z-10 px-2 py-4 md:px-5 md:py-10 lg:px-6 lg:py-12">
              <div
                className="relative mx-auto max-w-[1080px] overflow-hidden rounded-xl border bg-[#13130a] shadow-[0_24px_80px_rgba(0,0,0,0.42)]"
                style={{ borderColor: "var(--demo-chrome-border)" }}
              >
                {/* Safari-style tabs (desktop) */}
                <div
                  className="hidden border-b md:flex"
                  style={{ borderColor: "var(--demo-chrome-border)" }}
                >
                  {/* DB tab */}
                  <div
                    className="flex flex-1 items-center gap-2.5 rounded-tl-xl border-r px-4 py-2.5 transition-colors duration-200"
                    style={{
                      borderColor: "var(--demo-chrome-border)",
                      backgroundColor:
                        activeChromePane === "db"
                          ? "var(--demo-chrome-active)"
                          : "var(--demo-chrome-base)",
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div
                      className="flex min-w-0 flex-1 items-center rounded-md border px-3 py-1"
                      style={{
                        borderColor: "var(--demo-chrome-border)",
                        backgroundColor: "var(--demo-chip-bg)",
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.02)",
                      }}
                    >
                      <span
                        className="truncate font-mono text-[0.6875rem] md:text-[0.75rem]"
                        style={{ color: "var(--demo-chip-text)" }}
                      >
                        postgresql://db:5432/projects
                      </span>
                    </div>
                  </div>
                  {/* UI tab */}
                  <div
                    className="flex flex-1 items-center gap-2.5 rounded-tr-xl px-4 py-2.5 transition-colors duration-200"
                    style={{
                      backgroundColor:
                        activeChromePane === "ui"
                          ? "var(--demo-chrome-active)"
                          : "var(--demo-chrome-base)",
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div
                      className="flex min-w-0 flex-1 items-center rounded-md border px-3 py-1"
                      style={{
                        borderColor: "var(--demo-chrome-border)",
                        backgroundColor: "var(--demo-chip-bg)",
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.02)",
                      }}
                    >
                      <span
                        className="truncate font-mono text-[0.6875rem] md:text-[0.75rem]"
                        style={{ color: "var(--demo-chip-text)" }}
                      >
                        app.syncrabbit.live
                      </span>
                    </div>
                  </div>
                </div>

                {/* Demo content: split-screen DB → Kanban */}
                <div className="flex flex-col md:flex-row">
                  {/* Mobile: window title bar for DB */}
                  <div
                    className="flex md:hidden items-center gap-2.5 rounded-t-xl border-b px-3 py-2"
                    style={{
                      borderColor: "var(--demo-chrome-border)",
                      backgroundColor:
                        activeChromePane === "db"
                          ? "var(--demo-chrome-active)"
                          : "var(--demo-chrome-base)",
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div
                      className="flex min-w-0 flex-1 items-center rounded-md border px-2.5 py-1"
                      style={{
                        borderColor: "var(--demo-chrome-border)",
                        backgroundColor: "var(--demo-chip-bg)",
                      }}
                    >
                      <span
                        className="truncate font-mono text-[0.6875rem]"
                        style={{ color: "var(--demo-chip-text)" }}
                      >
                        postgresql://db:5432/projects
                      </span>
                    </div>
                  </div>

                  {/* Database Panel */}
                  <div
                    className="flex min-h-[350px] flex-1 flex-col border-b p-4 md:min-h-[372px] md:border-b-0 md:border-r md:p-6"
                    style={{ borderColor: "var(--demo-chrome-border)" }}
                  >
                    <p
                      className="mb-3 text-[0.625rem] font-medium uppercase tracking-[0.12em] md:mb-4 md:text-[0.6875rem]"
                      style={{ color: "var(--demo-text-label)" }}
                    >
                      PostgreSQL
                    </p>
                    <div className="h-[280px] overflow-x-auto overflow-y-hidden md:h-[300px]">
                      <table className="w-full text-left text-[0.75rem] md:text-[0.8125rem]">
                        <thead>
                          <tr className="border-b border-transparent">
                            <th
                              className="pb-2 pr-4 font-medium uppercase tracking-[0.08em]"
                              style={{ color: "var(--demo-text-label)" }}
                            >
                              id
                            </th>
                            <th
                              className="pb-2 pr-4 font-medium uppercase tracking-[0.08em]"
                              style={{ color: "var(--demo-text-label)" }}
                            >
                              title
                            </th>
                            <th
                              className="pb-2 pr-4 font-medium uppercase tracking-[0.08em]"
                              style={{ color: "var(--demo-text-label)" }}
                            >
                              status
                            </th>
                            <th
                              className="pb-2 font-medium uppercase tracking-[0.08em]"
                              style={{ color: "var(--demo-text-label)" }}
                            >
                              assignee
                            </th>
                          </tr>
                        </thead>
                        <tbody className="font-mono text-[0.75rem] md:text-[0.8125rem]">
                          <AnimatePresence mode="sync">
                            {displayTasks.map((task) => {
                              const isActive =
                                task.id === activeRowId &&
                                phase === "active";
                              const status = getDisplayStatus(task);

                              return (
                                <motion.tr
                                  key={task.id}
                                  className="border-b border-transparent last:border-0"
                                  initial={
                                    task.id === "6"
                                      ? { opacity: 0, y: 4 }
                                      : false
                                  }
                                  animate={{
                                    opacity: 1,
                                    y: 0,
                                    backgroundColor: isActive
                                      ? shimmerColor
                                      : noColor,
                                  }}
                                  exit={{ opacity: 0, y: -4 }}
                                  transition={{
                                    opacity: {
                                      duration: 0.18,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                    y: {
                                      duration: 0.18,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                    backgroundColor: {
                                      duration: 0.24,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                  }}
                                  layout="position"
                                >
                                  <td
                                    className="py-2 pr-4 md:py-2.5"
                                    style={{ color: "var(--demo-text-subtle)" }}
                                  >
                                    {task.id}
                                  </td>
                                  <td
                                    className="py-2 pr-4 md:py-2.5"
                                    style={{
                                      color: isActive
                                        ? "var(--demo-text-primary)"
                                        : "var(--demo-text-body)",
                                    }}
                                  >
                                    {task.title}
                                  </td>
                                  <td className="py-2 pr-4 md:py-2.5">
                                    <span
                                      style={{
                                        color: isActive
                                          ? "var(--demo-text-primary)"
                                          : "var(--demo-text-muted)",
                                      }}
                                    >
                                      {STATUS_LABELS[status]}
                                    </span>
                                  </td>
                                  <td
                                    className="py-2 md:py-2.5"
                                    style={{ color: "var(--demo-text-muted)" }}
                                  >
                                    {task.assignee}
                                  </td>
                                </motion.tr>
                              );
                            })}
                          </AnimatePresence>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Mobile: window title bar for React UI */}
                  <div
                    className="flex md:hidden items-center gap-2.5 border-b px-3 py-2"
                    style={{
                      borderColor: "var(--demo-chrome-border)",
                      backgroundColor:
                        activeChromePane === "ui"
                          ? "var(--demo-chrome-active)"
                          : "var(--demo-chrome-base)",
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div
                      className="flex min-w-0 flex-1 items-center rounded-md border px-2.5 py-1"
                      style={{
                        borderColor: "var(--demo-chrome-border)",
                        backgroundColor: "var(--demo-chip-bg)",
                      }}
                    >
                      <span
                        className="truncate font-mono text-[0.6875rem]"
                        style={{ color: "var(--demo-chip-text)" }}
                      >
                        app.syncrabbit.live
                      </span>
                    </div>
                  </div>

                  {/* Kanban Board Panel */}
                  <div className="flex min-h-[350px] flex-1 flex-col p-4 md:min-h-[372px] md:p-6">
                    <p
                      className="mb-3 text-[0.625rem] font-medium uppercase tracking-[0.12em] md:mb-4 md:text-[0.6875rem]"
                      style={{ color: "var(--demo-text-label)" }}
                    >
                      React UI
                    </p>
                    <LayoutGroup>
                      <div className="flex h-[280px] gap-2 overflow-hidden md:h-[300px] md:gap-2.5">
                        {COLUMNS.map((col) => {
                          const colTasks = displayTasksWithStatus.filter(
                            (t) => t.displayStatus === col.key,
                          );
                          const columnIsActive =
                            phase !== "idle" && col.key === activeColumnKey;
                          const laneTint = columnIsActive
                            ? operation === "insert"
                              ? DEMO_ACCENTS.greenLane
                              : DEMO_ACCENTS.amberLane
                            : "rgba(255,255,255,0.02)";

                          return (
                            <div
                              key={col.key}
                              className="flex flex-1 flex-col overflow-hidden rounded-lg border p-2"
                              style={{
                                borderColor: "rgba(255,255,255,0.05)",
                                backgroundColor: laneTint,
                              }}
                            >
                              <div className="mb-2 flex items-center gap-1.5">
                                <p
                                  className="text-[0.625rem] font-medium uppercase tracking-[0.1em] md:text-[0.6875rem]"
                                  style={{ color: "var(--demo-text-label)" }}
                                >
                                  {col.label}
                                </p>
                                <span
                                  className="text-[0.625rem]"
                                  style={{ color: "var(--demo-text-subtle)" }}
                                >
                                  {colTasks.length}
                                </span>
                              </div>
                              <div className="flex flex-1 flex-col gap-1.5 overflow-hidden">
                                {colTasks.map((task) => {
                                  const isActive =
                                    task.id === activeRowId &&
                                    phase === "active";
                                  return (
                                    <motion.div
                                      key={task.id}
                                      layoutId={`kanban-${task.id}`}
                                      layout
                                      initial={
                                        task.id === "6"
                                          ? { opacity: 0, scale: 0.95 }
                                          : false
                                      }
                                      animate={{
                                        opacity: 1,
                                        scale: 1,
                                        backgroundColor: isActive
                                          ? shimmerColor
                                          : "rgba(33,31,21,1)",
                                      }}
                                      transition={{
                                        layout: {
                                          duration: 0.45,
                                          ease: [0.22, 1, 0.36, 1],
                                        },
                                        opacity: {
                                          duration: 0.2,
                                          ease: [0.22, 1, 0.36, 1],
                                        },
                                        scale: {
                                          duration: 0.2,
                                          ease: [0.22, 1, 0.36, 1],
                                        },
                                        backgroundColor: {
                                          duration: 0.24,
                                          ease: [0.22, 1, 0.36, 1],
                                        },
                                      }}
                                      className="rounded-md border px-2 py-1.5 md:px-2.5 md:py-2"
                                      style={{
                                        borderColor: "var(--demo-chrome-border)",
                                      }}
                                    >
                                      <p
                                        className="truncate text-[0.6875rem] md:text-[0.75rem]"
                                        style={{ color: "var(--demo-text-body)" }}
                                      >
                                        {task.title}
                                      </p>
                                      <div className="mt-1 flex items-center">
                                        <span
                                          className="flex h-[16px] w-[16px] items-center justify-center rounded-full text-[0.5rem] leading-none"
                                          style={{
                                            backgroundColor: "rgba(255,255,255,0.07)",
                                            color: "var(--demo-text-muted)",
                                          }}
                                        >
                                          {task.assignee.charAt(0)}
                                        </span>
                                      </div>
                                    </motion.div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </LayoutGroup>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </FadeInUp>
      </div>
    </section>
  );
}
