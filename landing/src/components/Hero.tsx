"use client";

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import FadeInUp from "./FadeInUp";

const ORDERS = [
  { id: "001", customer: "Alice Chen", status: "completed", total: "249.00" },
  { id: "002", customer: "Bob Park", status: "pending", total: "89.50" },
  { id: "003", customer: "Carol Davis", status: "completed", total: "412.00" },
  { id: "004", customer: "Dan Lee", status: "active", total: "67.25" },
];

type Phase = "idle" | "db-change" | "syncing" | "ui-update" | "hold";

export default function Hero() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [dbStatus, setDbStatus] = useState("pending");
  const [uiStatus, setUiStatus] = useState("pending");

  const runCycle = useCallback(() => {
    setPhase("idle");
    setDbStatus("pending");
    setUiStatus("pending");

    const t1 = setTimeout(() => {
      setPhase("db-change");
      setDbStatus("completed");
    }, 1500);

    const t2 = setTimeout(() => {
      setPhase("syncing");
    }, 2200);

    const t3 = setTimeout(() => {
      setPhase("ui-update");
      setUiStatus("completed");
    }, 3200);

    const t4 = setTimeout(() => {
      setPhase("hold");
    }, 3800);

    return [t1, t2, t3, t4];
  }, []);

  useEffect(() => {
    let timers = runCycle();
    const interval = setInterval(() => {
      timers.forEach(clearTimeout);
      timers = runCycle();
    }, 6500);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(interval);
    };
  }, [runCycle]);

  return (
    <section className="relative overflow-hidden px-6 pt-[140px] pb-[120px] md:pt-[180px] md:pb-[160px]">
      {/* Subtle radial glow */}
      <div
        className="pointer-events-none absolute top-0 left-0 h-[600px] w-[800px] -translate-x-1/4"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(52,211,153,0.03) 0%, transparent 70%)",
        }}
      />

      <div className="relative mx-auto max-w-[1400px]">
        {/* Left-aligned tagline + CTA */}
        <FadeInUp>
          <h1 className="max-w-[700px] text-[2.25rem] font-semibold leading-[1.1] tracking-[-0.03em] text-[#ededed] md:text-[3.5rem]">
            Built to keep your database
            <br />
            and UI perfectly in sync.
          </h1>
        </FadeInUp>

        <FadeInUp delay={0.1}>
          <p className="mt-5 max-w-[480px] text-[1rem] leading-relaxed text-[#888888] md:text-[1.15rem]">
            Real-time sync for PostgreSQL. No backend changes, no polling, no
            WebSocket boilerplate. Just React hooks that stay alive.
          </p>
        </FadeInUp>

        <FadeInUp delay={0.2}>
          <div className="mt-8">
            <a
              href="#"
              className="inline-flex items-center gap-2 rounded-full bg-[#10B981] px-7 py-3 text-sm font-medium text-black transition-opacity hover:opacity-90"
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

        {/* Demo window — Cursor-style large embedded app preview */}
        <FadeInUp delay={0.3}>
          <div className="mt-16 overflow-hidden rounded-xl border border-[#222222] bg-[#0e0e0e] shadow-[0_0_80px_rgba(0,0,0,0.5)] md:mt-20">
            {/* Window title bar */}
            <div className="flex items-center justify-between border-b border-[#1a1a1a] bg-[#111111] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#333333]" />
                <span className="h-3 w-3 rounded-full bg-[#333333]" />
                <span className="h-3 w-3 rounded-full bg-[#333333]" />
              </div>
              <span className="font-mono text-[0.75rem] text-[#555555]">
                syncrabbit
              </span>
              <div className="w-[52px]" />
            </div>

            {/* Demo content: split-screen DB → UI */}
            <div className="flex flex-col md:flex-row">
              {/* Database Panel */}
              <div className="flex-1 border-b border-[#1a1a1a] p-5 md:border-b-0 md:border-r md:p-6">
                <p className="mb-4 text-[0.75rem] font-medium uppercase tracking-[0.1em] text-[#555555]">
                  PostgreSQL
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[0.8125rem]">
                    <thead>
                      <tr className="border-b border-[#1a1a1a]">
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
                      {ORDERS.map((order, i) => (
                        <tr
                          key={order.id}
                          className="border-b border-[#1a1a1a] last:border-0"
                        >
                          <td className="py-2.5 pr-4 text-[#555555]">
                            {order.id}
                          </td>
                          <td className="py-2.5 pr-4 text-[#ededed]">
                            {order.customer}
                          </td>
                          <td className="py-2.5 pr-4">
                            {i === 1 ? (
                              <motion.span
                                className="inline-block"
                                animate={{
                                  color:
                                    dbStatus === "completed"
                                      ? "#ededed"
                                      : "#888888",
                                }}
                                transition={{ duration: 0.3 }}
                              >
                                <motion.span
                                  className="-mx-1 inline-block rounded px-1"
                                  animate={{
                                    backgroundColor:
                                      phase === "db-change"
                                        ? "rgba(52,211,153,0.12)"
                                        : "rgba(52,211,153,0)",
                                  }}
                                  transition={{ duration: 0.4 }}
                                >
                                  {dbStatus}
                                </motion.span>
                              </motion.span>
                            ) : (
                              <span
                                className={
                                  order.status === "completed"
                                    ? "text-[#ededed]"
                                    : "text-[#888888]"
                                }
                              >
                                {order.status}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 text-[#888888]">
                            ${order.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sync indicator — sits between panels */}
              <div className="relative hidden items-center justify-center md:flex md:w-0">
                <AnimatePresence>
                  {(phase === "syncing" || phase === "db-change") && (
                    <motion.div
                      className="absolute z-10 flex h-7 w-7 items-center justify-center rounded-full border border-[#333] bg-[#111111]"
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={{ duration: 0.3 }}
                    >
                      <motion.svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#34D399"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        animate={{ rotate: 360 }}
                        transition={{
                          duration: 1,
                          ease: "linear",
                          repeat: Infinity,
                        }}
                      >
                        <polyline points="23 4 23 10 17 10" />
                        <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                      </motion.svg>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* UI Panel */}
              <div className="flex-1 p-5 md:p-6">
                <p className="mb-4 text-[0.75rem] font-medium uppercase tracking-[0.1em] text-[#555555]">
                  React UI
                </p>
                <div className="flex flex-col gap-2.5">
                  {ORDERS.map((order, i) => (
                    <div
                      key={order.id}
                      className="flex items-center justify-between rounded-lg border border-[#1a1a1a] bg-[#0a0a0a] px-4 py-3"
                    >
                      <div>
                        <p className="text-[0.8125rem] text-[#ededed]">
                          {order.customer}
                        </p>
                        <p className="text-[0.6875rem] text-[#555555]">
                          ${order.total}
                        </p>
                      </div>
                      {i === 1 ? (
                        <motion.span
                          className="rounded-full bg-[#1a1a1a] px-2.5 py-1 text-[0.6875rem]"
                          animate={{
                            color:
                              uiStatus === "completed" ? "#ededed" : "#888888",
                          }}
                          transition={{ duration: 0.3 }}
                        >
                          {uiStatus}
                        </motion.span>
                      ) : (
                        <span
                          className={`rounded-full bg-[#1a1a1a] px-2.5 py-1 text-[0.6875rem] ${
                            order.status === "completed"
                              ? "text-[#ededed]"
                              : "text-[#888888]"
                          }`}
                        >
                          {order.status}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom status bar */}
            <div className="flex items-center justify-between border-t border-[#1a1a1a] px-4 py-2">
              <div className="flex items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    phase === "syncing" || phase === "db-change"
                      ? "bg-[#34D399]"
                      : "bg-[#333333]"
                  } transition-colors`}
                />
                <span className="font-mono text-[0.6875rem] text-[#555555]">
                  {phase === "syncing" || phase === "db-change"
                    ? "syncing..."
                    : phase === "ui-update" || phase === "hold"
                      ? "synced"
                      : "watching"}
                </span>
              </div>
              <span className="font-mono text-[0.6875rem] text-[#555555]">
                latency: &lt;8ms
              </span>
            </div>
          </div>
        </FadeInUp>
      </div>
    </section>
  );
}
