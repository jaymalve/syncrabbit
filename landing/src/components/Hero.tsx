"use client";

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import FadeInUp from "./FadeInUp";

const BASE_ORDERS = [
  { id: "001", customer: "Alice Chen", status: "completed", total: "249.00" },
  { id: "002", customer: "Bob Park", status: "pending", total: "89.50" },
  { id: "003", customer: "Carol Davis", status: "completed", total: "412.00" },
  { id: "004", customer: "Dan Lee", status: "active", total: "67.25" },
];

const INSERT_ROW = {
  id: "005",
  customer: "Eve Zhang",
  status: "pending",
  total: "155.00",
};

type Operation = "insert" | "update" | "delete";
type Phase = "idle" | "active" | "hold";

const OPERATIONS: Operation[] = ["insert", "update", "delete"];

const SHIMMER_COLORS: Record<Operation, string> = {
  insert: "rgba(34,197,94,0.10)",
  update: "rgba(234,179,8,0.10)",
  delete: "rgba(239,68,68,0.10)",
};

export default function Hero() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [opIndex, setOpIndex] = useState(0);
  const [shimmerKey, setShimmerKey] = useState(0);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const operation = OPERATIONS[opIndex % 3];

  const displayOrders = useMemo(() => {
    if (operation === "insert" && phase !== "idle") {
      return [...BASE_ORDERS, INSERT_ROW];
    }
    if (operation === "delete" && phase === "hold") {
      return BASE_ORDERS.filter((o) => o.id !== "004");
    }
    return BASE_ORDERS;
  }, [operation, phase]);

  const bobStatus =
    operation === "update" && phase !== "idle" ? "completed" : "pending";

  const runCycle = useCallback(
    (index: number) => {
      timersRef.current.forEach(clearTimeout);

      setOpIndex(index);
      setPhase("idle");

      const t1 = setTimeout(() => {
        setPhase("active");
        setShimmerKey((k) => k + 1);
      }, 1100);

      const t2 = setTimeout(() => {
        setPhase("hold");
      }, 1750);

      timersRef.current = [t1, t2];
    },
    [],
  );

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

  // Which row index gets the shimmer?
  const activeRowId =
    operation === "insert"
      ? "005"
      : operation === "update"
        ? "002"
        : "004";

  return (
    <section className="relative overflow-hidden px-6 pt-[100px] pb-[120px] md:px-12 md:pt-[130px] md:pb-[160px] lg:px-20">
      <div className="relative mx-auto max-w-[1200px]">
        <FadeInUp>
          <h1 className="text-[1.3rem] font-medium tracking-tighter text-[#FAFAFA] md:text-[1.8rem] font-normal leading-[1.1]">
            The easiest real-time you&apos;ll ever ship.
          </h1>
        </FadeInUp>

        {/* <FadeInUp delay={0.1}>
          <p className="mt-5 max-w-[480px] text-[1rem] leading-relaxed text-[#A1A1AA] md:text-[1.15rem]">
            Real-time sync for PostgreSQL. No backend changes, no polling, no
            WebSocket boilerplate. Just React hooks that stay alive.
          </p>
        </FadeInUp> */}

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
                {/* Safari-style tabs (desktop: single bar; mobile: per-panel bars below) */}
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
                    postgresql://db:5432/orders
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

            {/* Demo content: split-screen DB → UI */}
            <div className="flex flex-col md:flex-row">
              {/* Mobile: window title bar for DB (only when stacked) */}
              <div className="flex md:hidden items-center gap-2.5 rounded-t-xl border-b border-[#2a2820] bg-[#1a1910] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-[10px] w-[10px] rounded-full bg-[#ec6a5e]" />
                  <span className="h-[10px] w-[10px] rounded-full bg-[#f4bf4f]" />
                  <span className="h-[10px] w-[10px] rounded-full bg-[#61c554]" />
                </div>
                <div className="flex min-w-0 flex-1 items-center rounded-md bg-[#13130a] px-3 py-1">
                  <span className="truncate font-mono text-[0.6875rem] text-[#555555]">
                    postgresql://db:5432/orders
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
                          customer
                        </th>
                        <th className="pb-2 pr-4 font-medium text-[#555555]">
                          status
                        </th>
                        <th className="pb-2 font-medium text-[#555555]">
                          total
                        </th>
                      </tr>
                    </thead>
                    <tbody className="font-mono text-[0.8125rem]">
                      <AnimatePresence mode="sync">
                        {displayOrders.map((order) => {
                          const isActive = order.id === activeRowId && phase === "active";
                          const isDeleting =
                            operation === "delete" &&
                            order.id === "004" &&
                            phase === "active";

                          return (
                            <motion.tr
                              key={order.id}
                              className="border-b border-transparent last:border-0"
                              initial={
                                order.id === "005"
                                  ? { opacity: 0, y: 4 }
                                  : false
                              }
                              animate={{
                                opacity: isDeleting ? 0 : 1,
                                y: isDeleting ? -4 : 0,
                                backgroundColor: isActive
                                  ? shimmerColor
                                  : noColor,
                              }}
                              exit={{ opacity: 0, y: -4 }}
                              transition={{
                                opacity: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
                                y: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
                                backgroundColor: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                              }}
                              layout="position"
                            >
                              <td className="py-2.5 pr-4 text-[#555555]">
                                {order.id}
                              </td>
                              <td className="py-2.5 pr-4 text-[#ededed]">
                                {order.customer}
                              </td>
                              <td className="py-2.5 pr-4">
                                <span
                                  className={
                                    (order.id === "002"
                                      ? bobStatus
                                      : order.status) === "completed"
                                      ? "text-[#ededed]"
                                      : "text-[#888888]"
                                  }
                                >
                                  {order.id === "002"
                                    ? bobStatus
                                    : order.status}
                                </span>
                              </td>
                              <td className="py-2.5 text-[#888888]">
                                ${order.total}
                              </td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile: window title bar for React UI (only when stacked) */}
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
              {/* UI Panel */}
              <div className="flex min-h-[350px] flex-1 flex-col p-5 md:min-h-[372px] md:p-6">
                <p className="mb-4 text-[0.75rem] font-medium uppercase tracking-[0.1em] text-[#555555]">
                  React UI
                </p>
                <div className="flex h-[280px] flex-col gap-2.5 overflow-hidden md:h-[300px]">
                  <AnimatePresence mode="sync">
                    {displayOrders.map((order) => {
                      const isActive = order.id === activeRowId && phase === "active";
                      const isDeleting =
                        operation === "delete" &&
                        order.id === "004" &&
                        phase === "active";
                      const displayStatus =
                        order.id === "002" ? bobStatus : order.status;

                      return (
                        <motion.div
                          key={order.id}
                          className="flex items-center justify-between overflow-hidden rounded-lg border border-[#2a2820] bg-[#211f15] px-4 py-3"
                          initial={
                            order.id === "005"
                              ? { opacity: 0, y: 5, scale: 0.99 }
                              : false
                          }
                          animate={{
                            opacity: isDeleting ? 0 : 1,
                            y: isDeleting ? -5 : 0,
                            scale: isDeleting ? 0.99 : 1,
                            backgroundColor: isActive
                              ? shimmerColor
                              : "rgba(33,31,21,1)",
                          }}
                          exit={{ opacity: 0, y: -5, scale: 0.99 }}
                          transition={{
                            opacity: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
                            y: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
                            scale: { duration: 0.18, ease: [0.22, 1, 0.36, 1] },
                            backgroundColor: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                          }}
                          layout="position"
                        >
                          <div>
                            <p className="text-[0.8125rem] text-[#ededed]">
                              {order.customer}
                            </p>
                            <p className="text-[0.6875rem] text-[#A1A1AA]">
                              ${order.total}
                            </p>
                          </div>
                          <span
                            className={`rounded-full bg-[#2a2820] px-2.5 py-1 text-[0.6875rem] ${
                              displayStatus === "completed"
                                ? "text-[#ededed]"
                                : "text-[#888888]"
                            }`}
                          >
                            {displayStatus}
                          </span>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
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
