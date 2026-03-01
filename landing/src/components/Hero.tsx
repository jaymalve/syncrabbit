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
import { Check, Copy, Terminal, Plus } from "lucide-react";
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
  { id: "1", title: "API endpoints", status: "todo", assignee: "CD" },
  { id: "2", title: "Auth flow", status: "in_progress", assignee: "BP" },
  { id: "3", title: "Design system", status: "done", assignee: "AC" },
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

const PACKAGE_MANAGER_OPTIONS: Array<{
  key: PackageManagerKey;
  label: string;
}> = [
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

  // Interactive demo state
  const [allTasks, setAllTasks] = useState<Task[]>([...BASE_TASKS]);
  const [autoCyclePaused, setAutoCyclePaused] = useState(false);
  const [inputTitle, setInputTitle] = useState("");
  const [inputStatus, setInputStatus] = useState<TaskStatus>("todo");
  const [inputAssignee, setInputAssignee] = useState("");
  const [nextId, setNextId] = useState(4);
  const [justInsertedId, setJustInsertedId] = useState<string | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inactivityTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justInsertedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const operation = OPERATIONS[opIndex % 3];

  const displayTasks = useMemo(() => {
    if (!autoCyclePaused && operation === "insert" && phase !== "idle") {
      const hasInsertTask = allTasks.some((t) => t.id === "6");
      return hasInsertTask ? allTasks : [...allTasks, INSERT_TASK];
    }
    return allTasks;
  }, [operation, phase, allTasks, autoCyclePaused]);

  const getDisplayStatus = useCallback(
    (task: Task): TaskStatus => {
      if (autoCyclePaused) return task.status;
      if (operation === "move" && task.id === "1" && phase !== "idle")
        return "in_progress";
      if (operation === "complete" && task.id === "2" && phase !== "idle")
        return "done";
      return task.status;
    },
    [operation, phase, autoCyclePaused],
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
    if (autoCyclePaused) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      timersRef.current.forEach(clearTimeout);
      setPhase("idle");
      return;
    }

    let currentIndex = 0;
    runCycle(currentIndex);

    intervalRef.current = setInterval(() => {
      currentIndex = (currentIndex + 1) % 3;
      runCycle(currentIndex);
    }, 3500);

    return () => {
      timersRef.current.forEach(clearTimeout);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [runCycle, autoCyclePaused]);

  const handleUserInteraction = useCallback(() => {
    setAutoCyclePaused(true);

    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    inactivityTimerRef.current = setTimeout(() => {
      setAutoCyclePaused(false);
    }, 5000);
  }, []);

  const handleTaskSubmit = useCallback(() => {
    const title = inputTitle.trim();
    if (!title) return;

    const assignee = inputAssignee.trim().slice(0, 2).toUpperCase() || "??";
    const taskId = `user-${nextId}`;
    const newTask: Task = {
      id: taskId,
      title,
      status: inputStatus,
      assignee,
    };

    setAllTasks((prev) => [...prev, newTask]);
    setNextId((prev) => prev + 1);
    setInputTitle("");
    setInputAssignee("");
    setInputStatus("todo");

    setJustInsertedId(taskId);
    if (justInsertedTimerRef.current)
      clearTimeout(justInsertedTimerRef.current);
    justInsertedTimerRef.current = setTimeout(
      () => setJustInsertedId(null),
      1200,
    );

    handleUserInteraction();
  }, [inputTitle, inputStatus, inputAssignee, nextId, handleUserInteraction]);

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleTaskSubmit();
      }
    },
    [handleTaskSubmit],
  );

  const shimmerColor = SHIMMER_COLORS[operation];
  const noColor = "rgba(0,0,0,0)";

  const activeRowId = autoCyclePaused
    ? null
    : operation === "move"
      ? "1"
      : operation === "complete"
        ? "2"
        : "6";
  const selectedPackageName =
    FRAMEWORK_OPTIONS.find((option) => option.key === selectedFramework)
      ?.packageName ?? FRAMEWORK_OPTIONS[0].packageName;
  const selectedCommand = buildInstallCommand(
    selectedPackageManager,
    selectedPackageName,
  );
  const activeColumnKey = autoCyclePaused
    ? null
    : OPERATION_TARGET_COLUMN[operation];
  const activeChromePane = autoCyclePaused
    ? "db"
    : operation === "complete"
      ? "ui"
      : "db";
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
  const heroLayoutVars = {
    "--hero-nav-h": "72px",
    "--hero-pt": "88px",
    "--hero-pb": "20px",
    "--hero-panel-max-h":
      "calc(100dvh - var(--hero-nav-h) - var(--hero-pt) - var(--hero-pb))",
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
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      if (justInsertedTimerRef.current)
        clearTimeout(justInsertedTimerRef.current);
    };
  }, []);

  return (
    <section
      id="install"
      className="relative overflow-hidden pt-[100px] pb-[40px] md:px-12 md:pt-[120px] md:pb-[60px] lg:min-h-[calc(100dvh-var(--hero-nav-h))] lg:pt-[var(--hero-pt)] lg:pb-[var(--hero-pb)]"
      style={heroLayoutVars}
    >
      <div className="relative">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[35%_1fr] lg:gap-7 xl:gap-8">
          {/* Left column: headline + description + CTA + install */}
          <div className="flex min-w-0 flex-col">
            <FadeInUp>
              <h1 className="text-[1.6rem] font-medium tracking-tighter text-[#FAFAFA] md:text-[2.2rem] lg:max-w-[330px] lg:text-[2.25rem] leading-[1.1]">
                The easiest real-time you&apos;ll ever ship.
              </h1>
            </FadeInUp>

            <FadeInUp delay={0.1}>
              <p className="mt-4 max-w-[420px] text-[0.9375rem] leading-relaxed text-[#A1A1AA] lg:mt-3 lg:max-w-[330px] lg:text-[0.84rem]">
                Real-time sync for PostgreSQL. No backend changes. Just React
                hooks that stay alive.
              </p>
            </FadeInUp>

            <FadeInUp delay={0.2}>
              <div className="mt-8 lg:mt-4">
                <Tabs
                  value={selectedFramework}
                  onValueChange={(value) =>
                    setSelectedFramework(value as FrameworkKey)
                  }
                  className="w-full"
                >
                  <div className="overflow-x-auto pb-2">
                    <TabsList className="h-auto w-max rounded-full border border-[#2a2820] bg-[#1a1910] p-1 lg:p-0.5">
                      {FRAMEWORK_OPTIONS.map((framework) => (
                        <TabsTrigger
                          key={framework.key}
                          value={framework.key}
                          className="h-auto shrink-0 rounded-full border border-transparent px-4 py-2 text-sm font-medium text-[#A1A1AA] transition-colors data-[state=active]:border-[#FAFAFA] data-[state=active]:bg-[#FAFAFA] data-[state=active]:text-[#13130a] lg:px-3 lg:py-1.5 lg:text-[0.78rem]"
                        >
                          {framework.label}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </div>

                  {FRAMEWORK_OPTIONS.map((framework) => (
                    <TabsContent
                      key={framework.key}
                      value={framework.key}
                      className="mt-3 lg:mt-2.5"
                    >
                      <div className="overflow-hidden rounded-xl border border-[#2a2820] bg-[#0f0f0f]">
                        <div className="flex items-center justify-between gap-3 border-b border-[#2a2820] px-3 py-2 lg:px-2.5 lg:py-1.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#2a2820] bg-[#151515] text-[#8a8a8a] lg:h-5 lg:w-5">
                              <Terminal className="h-3.5 w-3.5" />
                            </span>
                            <Tabs
                              value={selectedPackageManager}
                              onValueChange={(value) =>
                                setSelectedPackageManager(
                                  value as PackageManagerKey,
                                )
                              }
                              className="min-w-0"
                            >
                              <div className="overflow-x-auto">
                                <TabsList className="h-auto min-w-max gap-1 rounded-lg border border-[#2a2820] bg-[#151515] p-1 lg:p-0.5">
                                  {PACKAGE_MANAGER_OPTIONS.map((manager) => (
                                    <TabsTrigger
                                      key={manager.key}
                                      value={manager.key}
                                      className="h-7 rounded-md px-2.5 py-1 text-sm text-[#8a8a8a] data-[state=active]:border-[#3a3a3a] data-[state=active]:bg-[#0f0f0f] data-[state=active]:text-[#e5e5e5] lg:h-6 lg:px-2 lg:text-[0.72rem]"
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
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-[#8a8a8a] transition-colors hover:border-[#2a2820] hover:bg-[#151515] hover:text-[#e5e5e5] lg:h-7 lg:w-7"
                            aria-label={
                              copied ? "Copied" : "Copy install command"
                            }
                          >
                            {copied ? (
                              <Check className="h-4 w-4 text-[#77e2a9]" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                        </div>

                        <div className="px-4 py-4 lg:px-3 lg:py-2.5">
                          <code className="block truncate font-mono text-sm text-[#9b9b9b] lg:text-[0.76rem]">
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
          </div>

          {/* Right column: interactive demo */}
          <div className="min-w-0 lg:h-[min(var(--hero-panel-max-h),640px)]">
            <FadeInUp delay={0.3}>
              <div
                className="relative overflow-hidden rounded-2xl border border-[#d7d8d3]/70 lg:h-full lg:max-h-[var(--hero-panel-max-h)] lg:min-h-[var(--hero-panel-max-h)]"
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
                    sizes="(min-width: 1280px) 720px, (min-width: 1024px) 60vw, 100vw"
                    className="object-cover object-center"
                    priority
                  />
                </div>

                <div className="relative z-10 px-2 py-2 md:px-3 md:py-3 lg:h-full lg:px-[clamp(0.7rem,0.45rem+0.8vh,1rem)] lg:py-[clamp(0.7rem,0.45rem+0.8vh,1rem)] lg:min-h-[var(--hero-panel-max-h)]">
                  <div
                    className="relative overflow-hidden rounded-xl border bg-[#13130a] shadow-[0_24px_80px_rgba(0,0,0,0.42)] lg:h-full lg:min-h-[calc(var(--hero-panel-max-h)-20px)]"
                    style={{ borderColor: "var(--demo-chrome-border)" }}
                  >
                    {/* Stacked panels: React UI on top, PostgreSQL below */}
                    <div className="flex flex-col lg:h-full">
                      <div className="flex flex-col lg:basis-[60%] lg:min-h-0">
                        {/* React UI title bar */}
                        <div
                          className="flex items-center gap-2.5 rounded-t-xl border-b px-3 py-2 transition-colors duration-200 lg:gap-2 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.35rem,0.2rem+0.35vh,0.5rem)]"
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

                        {/* Kanban Board Panel */}
                        <div className="flex flex-col px-3 py-3 md:px-4 md:py-3 lg:flex-1 lg:min-h-0 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.45rem,0.3rem+0.45vh,0.7rem)]">
                          <p
                            className="mb-2 text-[0.625rem] font-medium uppercase tracking-[0.12em] md:mb-2.5 md:text-[0.6875rem] lg:mb-1.5"
                            style={{ color: "var(--demo-text-label)" }}
                          >
                            React UI
                          </p>
                          <LayoutGroup>
                            <div className="flex h-[150px] gap-2 overflow-hidden md:h-[160px] md:gap-2.5 lg:h-full lg:flex-1 lg:min-h-0 lg:gap-[clamp(0.35rem,0.2rem+0.35vh,0.55rem)]">
                              {COLUMNS.map((col) => {
                                const colTasks = displayTasksWithStatus.filter(
                                  (t) => t.displayStatus === col.key,
                                );
                                const columnIsActive =
                                  !autoCyclePaused &&
                                  phase !== "idle" &&
                                  col.key === activeColumnKey;
                                const isJustInsertedColumn =
                                  justInsertedId &&
                                  colTasks.some((t) => t.id === justInsertedId);
                                const laneTint = isJustInsertedColumn
                                  ? DEMO_ACCENTS.greenLane
                                  : columnIsActive
                                    ? operation === "insert"
                                      ? DEMO_ACCENTS.greenLane
                                      : DEMO_ACCENTS.amberLane
                                    : "rgba(255,255,255,0.02)";

                                return (
                                  <div
                                    key={col.key}
                                    className="flex flex-1 flex-col overflow-hidden rounded-lg border p-2 lg:p-[clamp(0.35rem,0.25rem+0.25vh,0.5rem)]"
                                    style={{
                                      borderColor: "rgba(255,255,255,0.05)",
                                      backgroundColor: laneTint,
                                    }}
                                  >
                                    <div className="mb-2 flex items-center gap-1.5 lg:mb-1">
                                      <p
                                        className="text-[0.625rem] font-medium uppercase tracking-[0.1em] md:text-[0.6875rem]"
                                        style={{
                                          color: "var(--demo-text-label)",
                                        }}
                                      >
                                        {col.label}
                                      </p>
                                      <span
                                        className="text-[0.625rem]"
                                        style={{
                                          color: "var(--demo-text-subtle)",
                                        }}
                                      >
                                        {colTasks.length}
                                      </span>
                                    </div>
                                    <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto lg:gap-1">
                                      {colTasks.map((task) => {
                                        const isAutoActive =
                                          task.id === activeRowId &&
                                          phase === "active";
                                        const isJustInserted =
                                          task.id === justInsertedId;
                                        const isActive =
                                          isAutoActive || isJustInserted;
                                        const cardShimmer = isJustInserted
                                          ? DEMO_ACCENTS.greenSoft
                                          : shimmerColor;
                                        return (
                                          <motion.div
                                            key={task.id}
                                            layoutId={`kanban-${task.id}`}
                                            layout
                                            initial={
                                              task.id === "6" ||
                                              task.id.startsWith("user-")
                                                ? { opacity: 0, scale: 0.95 }
                                                : false
                                            }
                                            animate={{
                                              opacity: 1,
                                              scale: 1,
                                              backgroundColor: isActive
                                                ? cardShimmer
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
                                            className="rounded-md border px-2 py-1.5 md:px-2.5 md:py-2 lg:px-[clamp(0.35rem,0.25rem+0.2vh,0.45rem)] lg:py-[clamp(0.25rem,0.2rem+0.2vh,0.4rem)]"
                                            style={{
                                              borderColor:
                                                "var(--demo-chrome-border)",
                                            }}
                                          >
                                            <p
                                              className="truncate text-[0.6875rem] md:text-[0.75rem] lg:text-[0.6875rem]"
                                              style={{
                                                color: "var(--demo-text-body)",
                                              }}
                                            >
                                              {task.title}
                                            </p>
                                            <div className="mt-1 flex items-center">
                                              <span
                                                className="flex h-[16px] w-[16px] items-center justify-center rounded-full text-[0.5rem] leading-none lg:h-[14px] lg:w-[14px]"
                                                style={{
                                                  backgroundColor:
                                                    "rgba(255,255,255,0.07)",
                                                  color:
                                                    "var(--demo-text-muted)",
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

                      <div
                        className="flex flex-col border-t lg:basis-[40%] lg:min-h-[calc(var(--hero-panel-max-h)/2)]"
                        style={{ borderColor: "var(--demo-chrome-border)" }}
                      >
                        {/* PostgreSQL title bar */}
                        <div
                          className="flex items-center gap-2.5 border-b px-3 py-2 transition-colors duration-200 lg:gap-2 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.35rem,0.2rem+0.35vh,0.5rem)]"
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

                        {/* Database Panel */}
                        <div className="flex flex-1 flex-col justify-between min-h-[200px] px-3 py-3 md:px-4 md:py-3 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.45rem,0.3rem+0.45vh,0.7rem)] lg:min-h-[calc((var(--hero-panel-max-h)/2)-20px)]">
                          <p
                            className="mb-2 text-[0.625rem] font-medium uppercase tracking-[0.12em] md:mb-2.5 md:text-[0.6875rem] lg:mb-1.5"
                            style={{ color: "var(--demo-text-label)" }}
                          >
                            PostgreSQL
                          </p>
                          <div className="h-[140px] shrink-0 overflow-x-auto overflow-y-scroll md:h-[156px] lg:h-[clamp(152px)]">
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
                              <tbody className="font-mono text-[0.75rem] md:text-[0.8125rem] lg:text-[0.75rem]">
                                <AnimatePresence mode="sync">
                                  {displayTasks.map((task) => {
                                    const isAutoActive =
                                      task.id === activeRowId &&
                                      phase === "active";
                                    const isJustInserted =
                                      task.id === justInsertedId;
                                    const isActive =
                                      isAutoActive || isJustInserted;
                                    const status = getDisplayStatus(task);
                                    const rowShimmer = isJustInserted
                                      ? DEMO_ACCENTS.greenSoft
                                      : shimmerColor;

                                    return (
                                      <motion.tr
                                        key={task.id}
                                        className="border-b border-transparent last:border-0"
                                        initial={
                                          task.id === "6" ||
                                          task.id.startsWith("user-")
                                            ? { opacity: 0, y: 4 }
                                            : false
                                        }
                                        animate={{
                                          opacity: 1,
                                          y: 0,
                                          backgroundColor: isActive
                                            ? rowShimmer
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
                                          className="py-1.5 pr-4 md:py-2"
                                          style={{
                                            color: "var(--demo-text-subtle)",
                                          }}
                                        >
                                          {task.id.startsWith("user-")
                                            ? task.id.replace("user-", "")
                                            : task.id}
                                        </td>
                                        <td
                                          className="py-1.5 pr-4 md:py-2"
                                          style={{
                                            color: isActive
                                              ? "var(--demo-text-primary)"
                                              : "var(--demo-text-body)",
                                          }}
                                        >
                                          {task.title}
                                        </td>
                                        <td className="py-1.5 pr-4 md:py-2">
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
                                          className="py-1.5 md:py-2"
                                          style={{
                                            color: "var(--demo-text-muted)",
                                          }}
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

                          <div
                            className="mt-2 border-t pt-2"
                            style={{ borderColor: "var(--demo-chrome-border)" }}
                          >
                            <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto_auto] items-center gap-2 md:gap-2.5 lg:gap-1.5">
                              <span
                                className="font-mono text-[0.75rem] md:text-[0.8125rem] lg:text-[0.75rem]"
                                style={{
                                  color: "var(--demo-text-subtle)",
                                  opacity: 0.5,
                                }}
                              >
                                {nextId}
                              </span>
                              <input
                                type="text"
                                value={inputTitle}
                                onChange={(e) => {
                                  setInputTitle(e.target.value);
                                  handleUserInteraction();
                                }}
                                onFocus={handleUserInteraction}
                                onKeyDown={handleInputKeyDown}
                                placeholder="New task…"
                                className="w-full bg-transparent font-mono text-[0.75rem] md:text-[0.8125rem] outline-none lg:text-[0.75rem]"
                                style={{
                                  color: DEMO_TEXT.body,
                                  caretColor: DEMO_ACCENTS.green,
                                }}
                              />
                              <select
                                value={inputStatus}
                                onChange={(e) => {
                                  setInputStatus(e.target.value as TaskStatus);
                                  handleUserInteraction();
                                }}
                                onFocus={handleUserInteraction}
                                className="cursor-pointer bg-transparent font-mono text-[0.75rem] md:text-[0.8125rem] outline-none lg:text-[0.75rem]"
                                style={{ color: DEMO_TEXT.muted }}
                              >
                                <option
                                  value="todo"
                                  style={{ background: "#13130a" }}
                                >
                                  todo
                                </option>
                                <option
                                  value="in_progress"
                                  style={{ background: "#13130a" }}
                                >
                                  in_progress
                                </option>
                                <option
                                  value="done"
                                  style={{ background: "#13130a" }}
                                >
                                  done
                                </option>
                              </select>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={inputAssignee}
                                  onChange={(e) => {
                                    setInputAssignee(
                                      e.target.value.slice(0, 2),
                                    );
                                    handleUserInteraction();
                                  }}
                                  onFocus={handleUserInteraction}
                                  onKeyDown={handleInputKeyDown}
                                  placeholder="??"
                                  maxLength={2}
                                  className="w-8 bg-transparent font-mono text-[0.75rem] md:text-[0.8125rem] uppercase outline-none lg:text-[0.75rem]"
                                  style={{
                                    color: DEMO_TEXT.muted,
                                    caretColor: DEMO_ACCENTS.green,
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={handleTaskSubmit}
                                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors"
                                  style={{
                                    color: inputTitle.trim()
                                      ? DEMO_ACCENTS.green
                                      : DEMO_TEXT.subtle,
                                  }}
                                  aria-label="Add task"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </FadeInUp>
          </div>
        </div>
      </div>
    </section>
  );
}
