"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import Image from "next/image";
import FadeInUp from "./FadeInUp";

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

const OPERATIONS: Operation[] = ["move", "complete", "insert"];

const COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: "todo", label: "To Do" },
  { key: "in_progress", label: "In Progress" },
  { key: "done", label: "Done" },
];

const SHIMMER_COLORS: Record<Operation, string> = {
  move: "rgba(234,179,8,0.10)",
  complete: "rgba(234,179,8,0.10)",
  insert: "rgba(34,197,94,0.10)",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: "todo",
  in_progress: "in_progress",
  done: "done",
};

export default function Hero() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [opIndex, setOpIndex] = useState(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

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

  return (
    <section className="relative overflow-hidden px-6 pt-[100px] pb-[120px] md:px-12 md:pt-[130px] md:pb-[160px] lg:px-20">
      <div className="relative mx-auto max-w-[1200px]">
        <FadeInUp>
          <h1 className="text-[1.3rem] font-medium tracking-tighter text-[#FAFAFA] md:text-[1.8rem] font-normal leading-[1.1]">
            The easiest real-time you&apos;ll ever ship.
          </h1>
        </FadeInUp>

        <FadeInUp delay={0.2}>
          <div className="mt-8">
            <a
              href="#"
              className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-5 py-2 text-sm font-medium text-[#13130a] transition-opacity"
            >
              Get Started
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </a>
          </div>
        </FadeInUp>

        {/* Demo window */}
        <FadeInUp delay={0.3}>
          <div className="relative mt-16 overflow-hidden rounded-2xl border border-[#d7d8d3]/70 md:mt-20">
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

            <div className="relative z-10 px-3 py-4 md:px-8 md:py-10 lg:px-12 lg:py-12">
              <div className="mx-auto max-w-[940px] overflow-hidden rounded-xl border border-[#2a2820] bg-[#13130a] shadow-[0_24px_80px_rgba(0,0,0,0.42)]">
                {/* Safari-style tabs (desktop) */}
                <div className="hidden border-b border-[#2a2820] md:flex">
                  {/* DB tab */}
                  <div className="flex flex-1 items-center gap-2.5 rounded-tl-xl border-r border-[#2a2820] bg-[#1a1910] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center rounded-md bg-[#13130a] px-3 py-1">
                      <span className="truncate font-mono text-[0.6875rem] text-[#555555]">
                        postgresql://db:5432/projects
                      </span>
                    </div>
                  </div>
                  {/* UI tab */}
                  <div className="flex flex-1 items-center gap-2.5 rounded-tr-xl bg-[#1a1910] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center rounded-md bg-[#13130a] px-3 py-1">
                      <span className="truncate font-mono text-[0.6875rem] text-[#555555]">
                        app.syncrabbit.live
                      </span>
                    </div>
                  </div>
                </div>

                {/* Demo content: split-screen DB → Kanban */}
                <div className="flex flex-col md:flex-row">
                  {/* Mobile: window title bar for DB */}
                  <div className="flex md:hidden items-center gap-2.5 rounded-t-xl border-b border-[#2a2820] bg-[#1a1910] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center rounded-md bg-[#13130a] px-3 py-1">
                      <span className="truncate font-mono text-[0.6875rem] text-[#555555]">
                        postgresql://db:5432/projects
                      </span>
                    </div>
                  </div>

                  {/* Database Panel */}
                  <div className="flex min-h-[350px] flex-1 flex-col border-b border-[#2a2820] p-5 md:min-h-[372px] md:border-b-0 md:border-r md:p-6">
                    <p className="mb-4 text-[0.75rem] font-medium uppercase tracking-[0.1em] text-[#555555]">
                      PostgreSQL
                    </p>
                    <div className="h-[280px] overflow-x-auto overflow-y-hidden md:h-[300px]">
                      <table className="w-full text-left text-[0.8125rem]">
                        <thead>
                          <tr className="border-b border-transparent">
                            <th className="pb-2 pr-4 font-medium text-[#555555]">
                              id
                            </th>
                            <th className="pb-2 pr-4 font-medium text-[#555555]">
                              title
                            </th>
                            <th className="pb-2 pr-4 font-medium text-[#555555]">
                              status
                            </th>
                            <th className="pb-2 font-medium text-[#555555]">
                              assignee
                            </th>
                          </tr>
                        </thead>
                        <tbody className="font-mono text-[0.8125rem]">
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
                                  <td className="py-2.5 pr-4 text-[#555555]">
                                    {task.id}
                                  </td>
                                  <td className="py-2.5 pr-4 text-[#ededed]">
                                    {task.title}
                                  </td>
                                  <td className="py-2.5 pr-4">
                                    <span
                                      className={
                                        status === "done"
                                          ? "text-[#ededed]"
                                          : "text-[#888888]"
                                      }
                                    >
                                      {STATUS_LABELS[status]}
                                    </span>
                                  </td>
                                  <td className="py-2.5 text-[#888888]">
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
                  <div className="flex md:hidden items-center gap-2.5 border-b border-[#2a2820] bg-[#1a1910] px-4 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                      <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center rounded-md bg-[#13130a] px-3 py-1">
                      <span className="truncate font-mono text-[0.6875rem] text-[#555555]">
                        app.syncrabbit.live
                      </span>
                    </div>
                  </div>

                  {/* Kanban Board Panel */}
                  <div className="flex min-h-[350px] flex-1 flex-col p-5 md:min-h-[372px] md:p-6">
                    <p className="mb-4 text-[0.75rem] font-medium uppercase tracking-[0.1em] text-[#555555]">
                      React UI
                    </p>
                    <LayoutGroup>
                      <div className="flex h-[280px] gap-2 overflow-hidden md:h-[300px]">
                        {COLUMNS.map((col) => {
                          const colTasks = displayTasksWithStatus.filter(
                            (t) => t.displayStatus === col.key,
                          );
                          return (
                            <div
                              key={col.key}
                              className="flex flex-1 flex-col overflow-hidden rounded-lg bg-[#1a1910]/50 p-2"
                            >
                              <div className="mb-2 flex items-center gap-1.5">
                                <p className="text-[0.625rem] font-medium uppercase tracking-[0.08em] text-[#555555] md:text-[0.6875rem]">
                                  {col.label}
                                </p>
                                <span className="text-[0.625rem] text-[#3a3a3a]">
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
                                      className="rounded-md border border-[#2a2820] px-2 py-1.5 md:px-2.5 md:py-2"
                                    >
                                      <p className="truncate text-[0.6875rem] text-[#ededed] md:text-[0.75rem]">
                                        {task.title}
                                      </p>
                                      <div className="mt-1 flex items-center">
                                        <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-[#2a2820] text-[0.5rem] leading-none text-[#888888]">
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
