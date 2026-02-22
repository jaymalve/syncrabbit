import FadeInUp from "./FadeInUp";

function FeatureSection({
  title,
  description,
  cta,
  visual,
  reversed = false,
  accentColor = "#0f0f10",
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
          className="rounded-xl"
          style={{ boxShadow: `0 0 60px ${accentColor}08` }}
        >
          {visual}
        </div>
      </FadeInUp>

      {/* Text */}
      <FadeInUp delay={0.15} className="w-full md:w-[42%]">
        <h3 className="text-[1.75rem] font-semibold leading-[1.2] tracking-[-0.02em] text-[#0f0f10] md:text-[2rem]">
          {title}
        </h3>
        <p className="mt-4 text-[1rem] leading-relaxed text-[#52525b] md:text-[1.1rem]">
          {description}
        </p>
        <a
          href="#"
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium transition-opacity hover:opacity-70"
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
    <div className="overflow-hidden rounded-xl border border-transparent bg-[#111111]">
      <div className="flex items-center gap-2 border-b border-transparent px-5 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        <span className="ml-3 font-mono text-[0.75rem] text-[#555555]">
          Terminal
        </span>
      </div>
      <pre className="p-6 font-mono text-[0.8rem] leading-[1.8] md:text-[0.875rem]">
        <span className="text-[#555555]">$</span>
        <span className="text-[#ededed]"> npx syncrabbit generate</span>
        {"\n\n"}
        <span className="text-[#555555]">
          {`  Introspecting schema...        done\n`}
        </span>
        <span className="text-[#555555]">
          {`  Generating types for 12 tables  done\n`}
        </span>
        <span className="text-[#555555]">
          {`  Writing to ./src/types/db.ts    done\n`}
        </span>
        {"\n"}
        <span className="text-[#ededed]">
          {`  ✓ Generated types for:`}
        </span>
        {"\n"}
        <span className="text-[#888888]">
          {`    orders, users, products, invoices,\n`}
        </span>
        <span className="text-[#888888]">
          {`    payments, shipments, reviews,\n`}
        </span>
        <span className="text-[#888888]">
          {`    categories, tags, sessions,\n`}
        </span>
        <span className="text-[#888888]">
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
    <div className="overflow-hidden rounded-xl border border-transparent bg-[#111111]">
      <div className="flex items-center justify-between border-b border-transparent px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        </div>
        <span className="font-mono text-[0.75rem] text-[#555555]">
          syncrabbit — monitoring
        </span>
        <div className="w-[52px]" />
      </div>
      <div className="p-6">
        {/* Stats row */}
        <div className="mb-6 grid grid-cols-3 gap-4">
          <div>
            <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-[#555555]">
              Avg latency
            </p>
            <p className="mt-1 font-mono text-[1.5rem] font-semibold text-[#ededed]">
              4.2<span className="text-[0.875rem] text-[#555555]">ms</span>
            </p>
          </div>
          <div>
            <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-[#555555]">
              Events/sec
            </p>
            <p className="mt-1 font-mono text-[1.5rem] font-semibold text-[#ededed]">
              1.2<span className="text-[0.875rem] text-[#555555]">k</span>
            </p>
          </div>
          <div>
            <p className="text-[0.6875rem] uppercase tracking-[0.08em] text-[#555555]">
              Uptime
            </p>
            <p className="mt-1 font-mono text-[1.5rem] font-semibold text-[#ededed]">
              99.99<span className="text-[0.875rem] text-[#555555]">%</span>
            </p>
          </div>
        </div>

        {/* Bar chart */}
        <div className="flex items-end gap-[3px]" style={{ height: 80 }}>
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm bg-[#333333] transition-colors"
              style={{ height: `${h * 10}%` }}
            />
          ))}
        </div>
        <div className="mt-2 flex justify-between">
          <span className="font-mono text-[0.625rem] text-[#555555]">
            60s ago
          </span>
          <span className="font-mono text-[0.625rem] text-[#555555]">now</span>
        </div>
      </div>
    </div>
  );
}

/* ── Visual: Auto-reconnect timeline ── */
function ReconnectVisual() {
  return (
    <div className="overflow-hidden rounded-xl border border-transparent bg-[#111111]">
      <div className="flex items-center gap-2 border-b border-transparent px-5 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#333333]" />
        <span className="ml-3 font-mono text-[0.75rem] text-[#555555]">
          Connection log
        </span>
      </div>
      <div className="p-6 font-mono text-[0.8rem] leading-[2] md:text-[0.875rem]">
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ededed]" />
          <span className="text-[#555555]">14:23:01</span>
          <span className="text-[#ededed]">Connected</span>
          <span className="text-[#555555]">— streaming 3 queries</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ededed]" />
          <span className="text-[#555555]">14:23:15</span>
          <span className="text-[#888888]">Event received</span>
          <span className="text-[#555555]">— orders.update</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ededed]" />
          <span className="text-[#555555]">14:23:22</span>
          <span className="text-[#888888]">Event received</span>
          <span className="text-[#555555]">— users.insert</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#555555]" />
          <span className="text-[#555555]">14:24:03</span>
          <span className="text-[#888888]">Connection lost</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#888888]" />
          <span className="text-[#555555]">14:24:03</span>
          <span className="text-[#888888]">Reconnecting...</span>
          <span className="text-[#555555]">— attempt 1</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ededed]" />
          <span className="text-[#555555]">14:24:04</span>
          <span className="text-[#ededed]">Reconnected</span>
          <span className="text-[#555555]">— replaying 2 missed events</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#ededed]" />
          <span className="text-[#555555]">14:24:04</span>
          <span className="text-[#888888]">Caught up</span>
          <span className="text-[#555555]">— 0 events behind</span>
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
          title="Types from your schema"
          description="One command generates TypeScript types from your Postgres schema. Your queries are always type-safe — no manual interfaces, no drift between database and code."
          cta="Learn about codegen"
          visual={<TypeGenVisual />}
          accentColor="#0f0f10"
        />

        {/* Feature 2: Performance — visual right, text left */}
        <FeatureSection
          title="Sub-10ms sync latency"
          description="Changes propagate from Postgres to your React components in single-digit milliseconds. Built on logical replication — no polling, no intermediary queues, no compromises."
          cta="See benchmarks"
          visual={<LatencyVisual />}
          reversed
          accentColor="#0f0f10"
        />

        {/* Feature 3: Reconnect — visual left, text right */}
        <FeatureSection
          title="Drops happen. Your app recovers."
          description="Automatic reconnection with event replay. When the connection drops, syncrabbit picks up exactly where it left off — your users never notice a thing."
          cta="Learn about reliability"
          visual={<ReconnectVisual />}
          accentColor="#0f0f10"
        />
      </div>
    </section>
  );
}
