"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import Image from "next/image";
import { Check, Copy, Terminal, Plus, BookOpen } from "lucide-react";
import FadeInUp from "./FadeInUp";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";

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

function DroppableColumn({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className: string;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${className} ${isOver ? "ring-1 ring-amber-500/30 bg-amber-500/[0.06]" : ""}`}
    >
      {children}
    </div>
  );
}

function DraggableTaskCard({
  task,
  isDragging,
  children,
}: {
  task: Task;
  isDragging: boolean;
  children: React.ReactNode;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: task.id,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{
        opacity: isDragging ? 0.35 : 1,
        cursor: isDragging ? "grabbing" : "grab",
      }}
    >
      {children}
    </div>
  );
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

  // Hint system — animated cursor, badge, typewriter all dismiss on first interaction
  const [hintsVisible, setHintsVisible] = useState(true);
  const hintsVisibleRef = useRef(true);

  // Animated cursor
  const [cursorPhase, setCursorPhase] = useState<
    "hidden" | "playing" | "done"
  >("hidden");
  const cursorCoordsRef = useRef({
    startX: 0,
    startY: 0,
    endX: 0,
    endY: 0,
  });
  const kanbanRef = useRef<HTMLDivElement>(null);
  const cursorDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Typewriter placeholder
  const [typewriterText, setTypewriterText] = useState("");
  const typewriterActiveRef = useRef(true);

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

    // Dismiss all hints on first interaction
    if (hintsVisibleRef.current) {
      hintsVisibleRef.current = false;
      setHintsVisible(false);
      typewriterActiveRef.current = false;
      setTypewriterText("");
    }

    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current);
    }
    inactivityTimerRef.current = setTimeout(() => {
      setAutoCyclePaused(false);
    }, 5000);
  }, []);

  // Drag-and-drop state & sensors
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    }),
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      setActiveTaskId(event.active.id as string);
      handleUserInteraction();
    },
    [handleUserInteraction],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      setActiveTaskId(null);

      if (!over) return;

      const taskId = active.id as string;
      const newStatus = over.id as TaskStatus;

      const task = allTasks.find((t) => t.id === taskId);
      if (!task || task.status === newStatus) return;

      setAllTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)),
      );

      setJustInsertedId(taskId);
      if (justInsertedTimerRef.current)
        clearTimeout(justInsertedTimerRef.current);
      justInsertedTimerRef.current = setTimeout(
        () => setJustInsertedId(null),
        1200,
      );

      handleUserInteraction();
    },
    [allTasks, handleUserInteraction],
  );

  const draggedTask = activeTaskId
    ? displayTasksWithStatus.find((t) => t.id === activeTaskId)
    : null;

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

  // Animated cursor — start after 2s, measure kanban container for coordinates
  useEffect(() => {
    cursorDelayTimerRef.current = setTimeout(() => {
      if (!hintsVisibleRef.current || !kanbanRef.current) return;
      const rect = kanbanRef.current.getBoundingClientRect();
      const col1CenterX = rect.left + rect.width * 0.165;
      const firstCardY = rect.top + 60;
      const col2CenterX = rect.left + rect.width * 0.5;
      cursorCoordsRef.current = {
        startX: col1CenterX,
        startY: firstCardY,
        endX: col2CenterX,
        endY: firstCardY + 10,
      };
      setCursorPhase("playing");
    }, 2000);
    return () => {
      if (cursorDelayTimerRef.current)
        clearTimeout(cursorDelayTimerRef.current);
    };
  }, []);

  // Typewriter placeholder
  useEffect(() => {
    const phrases = ["Try adding a task...", "Type a task name..."];
    let phraseIndex = 0;
    let charIndex = 0;
    let isDeleting = false;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      if (!typewriterActiveRef.current) {
        setTypewriterText("");
        return;
      }
      const phrase = phrases[phraseIndex];
      if (!isDeleting) {
        charIndex++;
        setTypewriterText(phrase.slice(0, charIndex));
        if (charIndex === phrase.length) {
          isDeleting = true;
          timer = setTimeout(tick, 1400);
          return;
        }
        timer = setTimeout(tick, 60);
      } else {
        charIndex--;
        setTypewriterText(phrase.slice(0, charIndex));
        if (charIndex === 0) {
          isDeleting = false;
          phraseIndex = (phraseIndex + 1) % phrases.length;
          timer = setTimeout(tick, 500);
          return;
        }
        timer = setTimeout(tick, 35);
      }
    };

    timer = setTimeout(tick, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      if (justInsertedTimerRef.current)
        clearTimeout(justInsertedTimerRef.current);
      if (cursorDelayTimerRef.current)
        clearTimeout(cursorDelayTimerRef.current);
    };
  }, []);

  return (
    <section
      id="install"
      className="relative overflow-hidden px-4 pt-[100px] pb-[40px] md:px-12 md:pt-[120px] md:pb-[60px] lg:min-h-[calc(100dvh-72px)] lg:pt-[88px] lg:pb-5"
    >
      <div className="relative">
        <div className="flex flex-col items-stretch gap-0 lg:flex-row">
          {/* Left column: headline + description + CTA + install */}
          <div className="flex min-w-0 flex-col justify-center rounded-t-2xl rounded-b-none lg:rounded-bl-2xl lg:rounded-tr-none bg-white/35 backdrop-blur-xl border border-white/20 border-b-0 lg:border-b lg:border-r-0 p-6 shadow-lg lg:w-[35%] lg:shrink-0">
            <FadeInUp>
              <h1 className="text-[1.6rem] font-medium tracking-tighter text-[#1a1a1a] md:text-[2.2rem] lg:max-w-[330px] lg:text-[2.25rem] leading-[1.1]">
                The easiest real-time you&apos;ll ever ship.
              </h1>
            </FadeInUp>

            <FadeInUp delay={0.1}>
              <p className="mt-4 max-w-[420px] text-[0.9375rem] leading-relaxed text-[#4a4a4a] lg:mt-3 lg:max-w-[330px] lg:text-[0.84rem]">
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
                    <TabsList className="h-auto w-max rounded-full border border-[#c5c0b4] bg-white/60 backdrop-blur-sm p-1 lg:p-0.5">
                      {FRAMEWORK_OPTIONS.map((framework) => (
                        <TabsTrigger
                          key={framework.key}
                          value={framework.key}
                          className="h-auto shrink-0 rounded-full border border-transparent px-4 py-2 text-sm font-medium text-[#5a5a5a] transition-colors data-[state=active]:border-[#1a1a1a] data-[state=active]:bg-[#1a1a1a] data-[state=active]:text-[#FAFAFA] lg:px-3 lg:py-1.5 lg:text-[0.78rem]"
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
                      <div className="overflow-hidden rounded-xl border border-[#c5c0b4] bg-white/60 backdrop-blur-sm">
                        <div className="flex items-center justify-between gap-3 border-b border-[#c5c0b4] px-3 py-2 lg:px-2.5 lg:py-1.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#c5c0b4] bg-white/50 text-[#4a4a4a] lg:h-5 lg:w-5">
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
                                <TabsList className="h-auto min-w-max gap-1 rounded-lg border border-[#c5c0b4] bg-white/50 p-1 lg:p-0.5">
                                  {PACKAGE_MANAGER_OPTIONS.map((manager) => (
                                    <TabsTrigger
                                      key={manager.key}
                                      value={manager.key}
                                      className="h-7 rounded-md px-2.5 py-1 text-sm text-[#6a6a6a] data-[state=active]:border-[#c5c0b4] data-[state=active]:bg-white/80 data-[state=active]:text-[#1a1a1a] lg:h-6 lg:px-2 lg:text-[0.72rem]"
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
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-[#6a6a6a] transition-colors hover:border-[#c5c0b4] hover:bg-white/50 hover:text-[#1a1a1a] lg:h-7 lg:w-7"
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

                        <div className="px-4 py-4 lg:px-3 lg:py-2.5 bg-white/40">
                          <code className="block truncate font-mono text-sm text-[#3a3a3a] lg:text-[0.76rem]">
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

            <FadeInUp delay={0.3}>
              <div className="mt-4 flex items-center gap-3 lg:mt-3">
                <a
                  href="/docs"
                  className="inline-flex items-center gap-2 rounded-full border border-[#1a1a1a] bg-[#1a1a1a] px-4 py-2 text-sm font-medium text-[#FAFAFA] transition-colors hover:bg-[#2a2a2a] lg:px-3 lg:py-1.5 lg:text-[0.78rem]"
                >
                  <BookOpen className="h-4 w-4 lg:h-3.5 lg:w-3.5" />
                  Read Docs
                </a>
                <a
                  href="https://github.com/jaymalve/syncrabbit"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[#c5c0b4] bg-white/60 px-4 py-2 text-sm font-medium text-[#1a1a1a] transition-colors hover:bg-white/80 lg:px-3 lg:py-1.5 lg:text-[0.78rem]"
                >
                  <svg className="h-4 w-4 lg:h-3.5 lg:w-3.5" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                  </svg>
                  GitHub
                </a>
              </div>
            </FadeInUp>
          </div>

          {/* Right column: interactive demo */}
          <div className="min-w-0 h-[70dvh] md:h-[min(calc(100dvh-120px),640px)] lg:flex-1">
            <FadeInUp delay={0.3} className="h-full">
              <div className="relative overflow-hidden rounded-b-2xl rounded-t-none lg:rounded-tr-2xl lg:rounded-bl-none border border-[#d7d8d3]/70 border-t-0 lg:border-t lg:border-l-0 h-full">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-0"
                >
                  <Image
                    src="/hero-backdrop1.png"
                    alt=""
                    fill
                    sizes="(min-width: 1280px) 720px, (min-width: 1024px) 60vw, 100vw"
                    className="object-cover object-center"
                    priority
                  />
                </div>
                <div className="relative z-10 h-full px-2 py-2 md:px-3 md:py-3 lg:px-[clamp(0.7rem,0.45rem+0.8vh,1rem)] lg:py-[clamp(0.7rem,0.45rem+0.8vh,1rem)]">
                  <div className="relative overflow-hidden rounded-xl border border-[#302d22] bg-[#13130a] shadow-[0_24px_80px_rgba(0,0,0,0.42)] h-full">
                    {/* Interactive Demo Badge */}
                    <AnimatePresence>
                      {hintsVisible && (
                        <motion.div
                          key="demo-badge"
                          initial={{ opacity: 0, scale: 0.9, y: -4 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.85, y: -4 }}
                          transition={{
                            duration: 0.25,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="absolute top-10 right-2 z-20 flex items-center gap-1.5 rounded-full border border-primary/20 bg-[#1a1910]/90 px-2.5 py-1 pointer-events-none"
                          style={{ backdropFilter: "blur(4px)" }}
                        >
                          {/* <motion.span
                            // animate={{
                            //   boxShadow: [
                            //     "0 0 0 0 rgba(234,179,8,0)",
                            //     "0 0 6px 2px rgba(234,179,8,0.4)",
                            //     "0 0 0 0 rgba(234,179,8,0)",
                            //   ],
                            // }}
                            // transition={{
                            //   duration: 2,
                            //   repeat: Infinity,
                            //   ease: "easeInOut",
                            // }}
                            className="h-1.5 w-1.5 rounded-full bg-amber-400"
                          /> */}
                          <span className="text-[0.825rem] font-medium tracking-wide text-primary">
                            Try moving tasks!
                          </span>
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <div
                      className="grid h-full min-h-0 overflow-hidden"
                      style={{ gridTemplateRows: "1fr 1fr" }}
                    >
                      {/* Top Panel - React UI */}
                      <div className="flex min-h-0 flex-col overflow-hidden">
                        {/* React UI title bar */}
                        <div
                          className={`flex items-center gap-2.5 rounded-t-xl border-b border-[#302d22] px-3 py-2 transition-colors duration-200 lg:gap-2 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.35rem,0.2rem+0.35vh,0.5rem)] ${activeChromePane === "ui" ? "bg-[#221f15]" : "bg-[#1a1910]"}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                            <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                            <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                          </div>
                          <div className="flex min-w-0 flex-1 items-center rounded-md border border-[#302d22] bg-[#13130a] px-3 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
                            <span className="truncate font-mono text-[0.6875rem] text-[#6f6d64] md:text-[0.75rem]">
                              app.syncrabbit.live
                            </span>
                          </div>
                        </div>

                        {/* Kanban Board Panel */}
                        <div ref={kanbanRef} className="min-h-0 flex-1 overflow-hidden lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.45rem,0.3rem+0.45vh,0.7rem)]">
                          <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragStart={handleDragStart}
                            onDragEnd={handleDragEnd}
                          >
                            <LayoutGroup>
                              <div className="flex h-full gap-2 overflow-hidden md:gap-2.5 lg:gap-[clamp(0.35rem,0.2rem+0.35vh,0.55rem)]">
                                {COLUMNS.map((col) => {
                                  const colTasks =
                                    displayTasksWithStatus.filter(
                                      (t) => t.displayStatus === col.key,
                                    );
                                  const columnIsActive =
                                    !autoCyclePaused &&
                                    phase !== "idle" &&
                                    col.key === activeColumnKey;
                                  const isJustInsertedColumn =
                                    justInsertedId &&
                                    colTasks.some(
                                      (t) => t.id === justInsertedId,
                                    );
                                  const laneTintClass = isJustInsertedColumn
                                    ? "bg-green-500/[0.08]"
                                    : columnIsActive
                                      ? operation === "insert"
                                        ? "bg-green-500/[0.08]"
                                        : "bg-yellow-500/[0.08]"
                                      : "bg-white/[0.02]";

                                  return (
                                    <DroppableColumn
                                      key={col.key}
                                      id={col.key}
                                      className={`flex flex-1 flex-col overflow-hidden rounded-lg border border-white/5 p-2 lg:p-[clamp(0.35rem,0.25rem+0.25vh,0.5rem)] transition-colors duration-150 ${laneTintClass}`}
                                    >
                                      <div className="mb-2 flex items-center gap-1.5 lg:mb-1">
                                        <p className="text-[0.625rem] font-medium uppercase tracking-[0.1em] text-[#6a685f] md:text-[0.6875rem]">
                                          {col.label}
                                        </p>
                                        <span className="text-[0.625rem] text-[#535149]">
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
                                            <DraggableTaskCard
                                              key={task.id}
                                              task={task}
                                              isDragging={
                                                activeTaskId === task.id
                                              }
                                            >
                                              <motion.div
                                                layoutId={`kanban-${task.id}`}
                                                layout
                                                initial={
                                                  task.id === "6" ||
                                                  task.id.startsWith("user-")
                                                    ? {
                                                        opacity: 0,
                                                        scale: 0.95,
                                                      }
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
                                                className="rounded-md border border-[#302d22] px-2 py-1.5 md:px-2.5 md:py-2 lg:px-[clamp(0.35rem,0.25rem+0.2vh,0.45rem)] lg:py-[clamp(0.25rem,0.2rem+0.2vh,0.4rem)]"
                                              >
                                                <p className="truncate text-[0.6875rem] text-[#d8d7d1] md:text-[0.75rem] lg:text-[0.6875rem]">
                                                  {task.title}
                                                </p>
                                                <div className="mt-1 flex items-center">
                                                  <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-white/[0.07] text-[0.5rem] leading-none text-[#8c8a80] lg:h-[14px] lg:w-[14px]">
                                                    {task.assignee.charAt(0)}
                                                  </span>
                                                </div>
                                              </motion.div>
                                            </DraggableTaskCard>
                                          );
                                        })}
                                      </div>
                                    </DroppableColumn>
                                  );
                                })}
                              </div>
                            </LayoutGroup>
                            <DragOverlay>
                              {draggedTask && (
                                <div
                                  className="rounded-md border border-amber-500/30 bg-[#211f15] px-2 py-1.5 shadow-lg shadow-black/40 md:px-2.5 md:py-2 lg:px-[clamp(0.35rem,0.25rem+0.2vh,0.45rem)] lg:py-[clamp(0.25rem,0.2rem+0.2vh,0.4rem)]"
                                  style={{
                                    cursor: "grabbing",
                                    transform: "scale(1.03) rotate(1.5deg)",
                                  }}
                                >
                                  <p className="truncate text-[0.6875rem] text-[#d8d7d1] md:text-[0.75rem] lg:text-[0.6875rem]">
                                    {draggedTask.title}
                                  </p>
                                  <div className="mt-1 flex items-center">
                                    <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-white/[0.07] text-[0.5rem] leading-none text-[#8c8a80] lg:h-[14px] lg:w-[14px]">
                                      {draggedTask.assignee.charAt(0)}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </DragOverlay>
                          </DndContext>
                        </div>
                      </div>

                      {/* Bottom Panel - PostgreSQL */}
                      <div className="flex min-h-0 flex-col overflow-hidden border-t border-[#302d22]">
                        {/* PostgreSQL title bar */}
                        <div
                          className={`flex items-center gap-2.5 border-b border-[#302d22] px-3 py-2 transition-colors duration-200 lg:gap-2 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.35rem,0.2rem+0.35vh,0.5rem)] ${activeChromePane === "db" ? "bg-[#221f15]" : "bg-[#1a1910]"}`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                            <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                            <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                          </div>
                          <div className="flex min-w-0 flex-1 items-center rounded-md border border-[#302d22] bg-[#13130a] px-3 py-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)]">
                            <span className="truncate font-mono text-[0.6875rem] text-[#6f6d64] md:text-[0.75rem]">
                              postgresql://db:5432/projects
                            </span>
                          </div>
                        </div>

                        {/* Database Panel */}
                        <div className="flex flex-1 min-h-0 flex-col px-3 py-3 md:px-4 md:py-3 lg:px-[clamp(0.6rem,0.4rem+0.4vh,0.75rem)] lg:py-[clamp(0.45rem,0.3rem+0.45vh,0.7rem)] overflow-hidden">
                          <div className="flex-1 min-h-0 overflow-x-auto overflow-y-auto">
                            <table className="w-full text-left text-[0.75rem] md:text-[0.8125rem]">
                              <thead>
                                <tr className="border-b border-transparent">
                                  <th className="pb-2 pr-4 font-medium uppercase tracking-[0.08em] text-[#6a685f]">
                                    id
                                  </th>
                                  <th className="pb-2 pr-4 font-medium uppercase tracking-[0.08em] text-[#6a685f]">
                                    title
                                  </th>
                                  <th className="pb-2 pr-4 font-medium uppercase tracking-[0.08em] text-[#6a685f]">
                                    status
                                  </th>
                                  <th className="pb-2 font-medium uppercase tracking-[0.08em] text-[#6a685f]">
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
                                        <td className="py-1.5 pr-4 text-[#535149] md:py-2">
                                          {task.id.startsWith("user-")
                                            ? task.id.replace("user-", "")
                                            : task.id}
                                        </td>
                                        <td
                                          className={`py-1.5 pr-4 md:py-2 ${isActive ? "text-[#f2f1eb]" : "text-[#d8d7d1]"}`}
                                        >
                                          {task.title}
                                        </td>
                                        <td className="py-1.5 pr-4 md:py-2">
                                          <span
                                            className={
                                              isActive
                                                ? "text-[#f2f1eb]"
                                                : "text-[#8c8a80]"
                                            }
                                          >
                                            {STATUS_LABELS[status]}
                                          </span>
                                        </td>
                                        <td className="py-1.5 text-[#8c8a80] md:py-2">
                                          {task.assignee}
                                        </td>
                                      </motion.tr>
                                    );
                                  })}
                                </AnimatePresence>
                              </tbody>
                            </table>
                          </div>
                          <div className="shrink-0 border-t border-[#302d22] bg-[#13130a] pt-2 mt-auto">
                            <div className="flex items-center gap-2 md:gap-2.5 lg:gap-1.5">
                              {/* <span className="w-8 shrink-0 font-mono text-[0.75rem] text-[#535149] opacity-50 md:text-[0.8125rem] lg:text-[0.75rem]">
                                {nextId}
                              </span> */}
                              <input
                                type="text"
                                value={inputTitle}
                                onChange={(e) => {
                                  setInputTitle(e.target.value);
                                  handleUserInteraction();
                                }}
                                onFocus={() => {
                                  typewriterActiveRef.current = false;
                                  setTypewriterText("");
                                  handleUserInteraction();
                                }}
                                onKeyDown={handleInputKeyDown}
                                placeholder={typewriterText || "New task…"}
                                className="min-w-0 flex-1 bg-transparent font-mono text-[0.75rem] text-white placeholder:text-white caret-green-500 outline-none md:text-[0.8125rem] lg:text-[0.75rem]"
                              />
                              <select
                                value={inputStatus}
                                onChange={(e) => {
                                  setInputStatus(e.target.value as TaskStatus);
                                  handleUserInteraction();
                                }}
                                onFocus={handleUserInteraction}
                                className="cursor-pointer bg-transparent font-mono text-[0.75rem] text-white outline-none md:text-[0.8125rem] lg:text-[0.75rem]"
                              >
                                <option value="todo" className="bg-[#13130a]">
                                  todo
                                </option>
                                <option
                                  value="in_progress"
                                  className="bg-[#13130a]"
                                >
                                  in_progress
                                </option>
                                <option value="done" className="bg-[#13130a]">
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
                                  className="w-8 bg-transparent font-mono text-[0.75rem] uppercase text-white placeholder:text-white caret-green-500 outline-none md:text-[0.8125rem] lg:text-[0.75rem]"
                                />
                                <button
                                  type="button"
                                  onClick={handleTaskSubmit}
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors ${inputTitle.trim() ? "text-green-500" : "text-[#535149]"}`}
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
      {/* Animated cursor hint */}
      {hintsVisible && cursorPhase === "playing" && (
        <motion.div
          style={{
            position: "fixed",
            left: cursorCoordsRef.current.startX,
            top: cursorCoordsRef.current.startY,
            zIndex: 9999,
            pointerEvents: "none",
          }}
          initial={{ opacity: 0, scale: 1 }}
          animate={{
            opacity: [0, 1, 1, 1, 1, 0],
            scale: [1, 0.85, 0.85, 1, 1, 1],
            x: [
              0,
              0,
              0,
              cursorCoordsRef.current.endX -
                cursorCoordsRef.current.startX,
              cursorCoordsRef.current.endX -
                cursorCoordsRef.current.startX,
              cursorCoordsRef.current.endX -
                cursorCoordsRef.current.startX,
            ],
            y: [
              0,
              0,
              0,
              cursorCoordsRef.current.endY -
                cursorCoordsRef.current.startY,
              cursorCoordsRef.current.endY -
                cursorCoordsRef.current.startY,
              cursorCoordsRef.current.endY -
                cursorCoordsRef.current.startY,
            ],
          }}
          transition={{
            duration: 2.4,
            times: [0, 0.13, 0.21, 0.58, 0.71, 1.0],
            ease: "easeInOut",
          }}
          onAnimationComplete={() => {
            setCursorPhase("done");
          }}
        >
          <svg
            width="20"
            height="24"
            viewBox="0 0 20 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4 1L4 14.5L7.5 11.5L10.5 18L13 17L10 10.5L14.5 10.5L4 1Z"
              fill="#FAFAFA"
              stroke="#13130a"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </motion.div>
      )}
    </section>
  );
}
