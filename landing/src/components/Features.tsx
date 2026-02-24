import FadeInUp from "./FadeInUp";

function FeatureSection({
  title,
  description,
  cta,
  visual,
  reversed = false,
  accentColor = "#FAFAFA",
}: {
  title: string;
  description: string;
  cta: string;
  visual: React.ReactNode;
  reversed?: boolean;
  accentColor?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center gap-12 md:gap-16 ${
        reversed ? "md:flex-row-reverse" : "md:flex-row"
      }`}
    >
      {/* Visual */}
      <FadeInUp className="w-full md:w-[58%]">
        <div
          className="group relative rounded-xl transition-all duration-500"
        >
          {visual}
        </div>
      </FadeInUp>

      {/* Text */}
      <FadeInUp delay={0.15} className="w-full md:w-[42%]">
        <h3 className="text-[1.75rem] font-semibold leading-[1.2] tracking-[-0.02em] text-[#FAFAFA] md:text-[2rem]">
          {title}
        </h3>
        <p className="mt-4 text-[1rem] leading-relaxed text-[#A1A1AA] md:text-[1.1rem]">
          {description}
        </p>
        <a
          href="#"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium transition-opacity"
          style={{ color: accentColor }}
        >
          {cta}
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
      </FadeInUp>
    </div>
  );
}

/* ── Visual: Terminal showing type generation ── */
function TypeGenVisual() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#2a2820] bg-[#13130a] transition-colors duration-500">
      <div className="flex items-center gap-2 border-b border-[#2a2820] bg-[#211f15] px-5 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        <span className="ml-3 font-mono text-[0.75rem] text-[#888888]">
          Terminal
        </span>
      </div>
      <pre className="p-6 font-mono text-[0.8rem] leading-[1.8] md:text-[0.875rem]">
        <span className="text-[#A1A1AA]">$</span>
        <span className="text-[#FAFAFA]"> npx syncrabbit generate</span>
        {"\n\n"}
        <span className="text-[#888888]">
          {`  Introspecting schema...        `}
        </span>
        <span className="text-[#FAFAFA]">done</span>
        {"\n"}
        <span className="text-[#888888]">
          {`  Generating types for 12 tables `}
        </span>
        <span className="text-[#FAFAFA]">done</span>
        {"\n"}
        <span className="text-[#888888]">
          {`  Writing to ./src/types/db.ts   `}
        </span>
        <span className="text-[#FAFAFA]">done</span>
        {"\n\n"}
        <span className="text-[#FAFAFA]">
          {`  ✓ Generated types for:`}
        </span>
        {"\n"}
        <span className="text-[#A1A1AA]">
          {`    orders, users, products, invoices,\n`}
        </span>
        <span className="text-[#A1A1AA]">
          {`    payments, shipments, reviews,\n`}
        </span>
        <span className="text-[#A1A1AA]">
          {`    categories, tags, sessions,\n`}
        </span>
        <span className="text-[#A1A1AA]">
          {`    notifications, audit_log`}
        </span>
      </pre>
    </div>
  );
}

/* ── Visual: Dashboard-style latency monitor ── */
function LatencyVisual() {
  const bars = [3, 5, 4, 7, 6, 4, 8, 5, 3, 6, 4, 7, 5, 3, 6, 8, 4, 5, 7, 3];

  return (
    <div className="overflow-hidden rounded-xl border border-[#2a2820] bg-[#13130a] transition-colors duration-500">
      <div className="flex items-center justify-between border-b border-[#2a2820] bg-[#211f15] px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        </div>
        <span className="font-mono text-[0.75rem] text-[#888888]">
          syncrabbit — monitoring
        </span>
        <div className="w-[52px]" />
      </div>
      <div className="p-6">
        {/* Stats row */}
        <div className="mb-6 grid grid-cols-3 gap-4">
          <div>
            <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-[#888888]">
              Avg latency
            </p>
            <p className="mt-1 font-mono text-[1.5rem] font-semibold text-[#FAFAFA]">
              4.2<span className="text-[0.875rem] text-[#888888]">ms</span>
            </p>
          </div>
          <div>
            <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-[#888888]">
              Events/sec
            </p>
            <p className="mt-1 font-mono text-[1.5rem] font-semibold text-[#FAFAFA]">
              1.2<span className="text-[0.875rem] text-[#888888]">k</span>
            </p>
          </div>
          <div>
            <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-[#888888]">
              Uptime
            </p>
            <p className="mt-1 font-mono text-[1.5rem] font-semibold text-[#FAFAFA]">
              99.99<span className="text-[0.875rem] text-[#888888]">%</span>
            </p>
          </div>
        </div>

        {/* Bar chart */}
        <div className="flex items-end gap-[3px]" style={{ height: 80 }}>
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm bg-[#FAFAFA] opacity-[0.15] transition-opacity duration-500"
              style={{ height: `${h * 10}%` }}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between">
          <span className="font-mono text-[0.625rem] text-[#888888]">
            60s ago
          </span>
          <span className="font-mono text-[0.625rem] text-[#888888]">now</span>
        </div>
      </div>
    </div>
  );
}

/* ── Visual: Auto-reconnect timeline ── */
function ReconnectVisual() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#2a2820] bg-[#13130a] transition-colors duration-500">
      <div className="flex items-center gap-2 border-b border-[#2a2820] bg-[#211f15] px-5 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
        <span className="ml-3 font-mono text-[0.75rem] text-[#888888]">
          Connection log
        </span>
      </div>
      <div className="p-6 font-mono text-[0.8rem] leading-[2] md:text-[0.875rem]">
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" />
          <span className="text-[#888888]">14:23:01</span>
          <span className="text-[#FAFAFA]">Connected</span>
          <span className="text-[#888888]">— streaming 3 queries</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" />
          <span className="text-[#888888]">14:23:15</span>
          <span className="text-[#A1A1AA]">Event received</span>
          <span className="text-[#888888]">— orders.update</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" />
          <span className="text-[#888888]">14:23:22</span>
          <span className="text-[#A1A1AA]">Event received</span>
          <span className="text-[#888888]">— users.insert</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#555555]" />
          <span className="text-[#888888]">14:24:03</span>
          <span className="text-[#A1A1AA]">Connection lost</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full border border-[#FAFAFA] bg-transparent" />
          <span className="text-[#888888]">14:24:03</span>
          <span className="text-[#FAFAFA]">Reconnecting...</span>
          <span className="text-[#888888]">— attempt 1</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" />
          <span className="text-[#888888]">14:24:04</span>
          <span className="text-[#FAFAFA]">Reconnected</span>
          <span className="text-[#888888]">— replaying 2 missed events</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" />
          <span className="text-[#888888]">14:24:04</span>
          <span className="text-[#A1A1AA]">Caught up</span>
          <span className="text-[#888888]">— 0 events behind</span>
        </div>
      </div>
    </div>
  );
}

export default function Features() {
  return (
    <section id="features" className="px-6 py-[80px] md:py-[120px]">
      <div className="mx-auto flex max-w-[1400px] flex-col gap-[120px] md:gap-[160px]">
        {/* Feature 1: Type generation — visual left, text right */}
        <FeatureSection
          title="Instant Schema Codegen"
          description="Generate strict TypeScript interfaces directly from your Postgres schema. Zero manual mapping, zero drift. Your entire data layer is type-safe by default."
          cta="Learn about codegen"
          visual={<TypeGenVisual />}
          accentColor="#FAFAFA"
        />

        {/* Feature 2: Performance — visual right, text left */}
        <FeatureSection
          title="Sub-10ms Global Latency"
          description="Data propagates from logical replication slots to your frontend in single-digit milliseconds. No intermediate queues, no polling loops, just raw socket speed."
          cta="See benchmarks"
          visual={<LatencyVisual />}
          reversed
          accentColor="#FAFAFA"
        />

        {/* Feature 3: Reconnect — visual left, text right */}
        <FeatureSection
          title="Fault Tolerant by Design"
          description="Network drop? Syncrabbit handles automatic backoff reconnection, buffers pending mutations, and replays missed events from the replication slot. Users stay oblivious."
          cta="Learn about reliability"
          visual={<ReconnectVisual />}
          accentColor="#FAFAFA"
        />
      </div>
    </section>
  );
}