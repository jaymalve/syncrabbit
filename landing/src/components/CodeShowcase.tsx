import FadeInUp from "./FadeInUp";

export default function CodeShowcase() {
  return (
    <section className="px-6 py-[120px] md:py-[160px]">
      <div className="mx-auto max-w-[1400px]">
        <div className="flex flex-col items-center gap-12 md:flex-row md:gap-16">
          {/* Code window — left side, takes ~60% */}
          <FadeInUp className="w-full md:w-[60%]">
            <div className="overflow-hidden rounded-xl border border-[#2a2820] bg-[#13130a] transition-all duration-500">
              {/* Title bar */}
              <div className="flex items-center gap-2 border-b border-[#2a2820] bg-[#211f15] px-5 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#3a3830]" />
                <div className="ml-3 flex gap-0">
                  <span className="rounded-t border-b-2 border-[#FAFAFA] px-3 py-1 font-mono text-[0.75rem] text-[#FAFAFA]">
                    OrderList.tsx
                  </span>
                  <span className="px-3 py-1 font-mono text-[0.75rem] text-[#888888]">
                    useOrders.ts
                  </span>
                </div>
              </div>

              <pre className="overflow-x-auto p-6 font-mono text-[0.8rem] leading-[1.7] md:text-[0.875rem]">
                <code>
                  <span className="text-[#555555]">
                    {`// Subscribe to live data\n`}
                  </span>
                  <span className="text-[#A1A1AA]">import</span>
                  <span className="text-[#888888]">{" { "}</span>
                  <span className="text-[#FAFAFA]">useQuery</span>
                  <span className="text-[#888888]">{", "}</span>
                  <span className="text-[#FAFAFA]">useMutation</span>
                  <span className="text-[#888888]">{" } "}</span>
                  <span className="text-[#A1A1AA]">from</span>
                  <span className="text-[#FAFAFA]">
                    {" "}
                    {`'@syncrabbit/react'`}
                  </span>
                  <span className="text-[#888888]">;</span>
                  {"\n\n"}
                  <span className="text-[#A1A1AA]">function</span>
                  <span className="text-[#FAFAFA]"> OrderList</span>
                  <span className="text-[#888888]">() {"{"}</span>
                  {"\n"}
                  {"  "}
                  <span className="text-[#A1A1AA]">const</span>
                  <span className="text-[#888888]">{" { "}</span>
                  <span className="text-[#FAFAFA]">data</span>
                  <span className="text-[#888888]">: orders {" } = "}</span>
                  <span className="text-[#FAFAFA]">useQuery</span>
                  <span className="text-[#888888]">(</span>
                  {"\n"}
                  {"    "}
                  <span className="text-[#FAFAFA]">{`"SELECT * FROM orders WHERE status = 'active'"`}</span>
                  {"\n"}
                  {"  "}
                  <span className="text-[#888888]">);</span>
                  {"\n\n"}
                  {"  "}
                  <span className="text-[#A1A1AA]">const</span>
                  <span className="text-[#888888]">{" { "}</span>
                  <span className="text-[#FAFAFA]">mutate</span>
                  <span className="text-[#888888]">{" } = "}</span>
                  <span className="text-[#FAFAFA]">useMutation</span>
                  <span className="text-[#888888]">{"({"}</span>
                  {"\n"}
                  {"    "}
                  <span className="text-[#A1A1AA]">tables</span>
                  <span className="text-[#888888]">: [</span>
                  <span className="text-[#FAFAFA]">{`'orders'`}</span>
                  <span className="text-[#888888]">],</span>
                  {"\n"}
                  {"    "}
                  <span className="text-[#A1A1AA]">mutationFn</span>
                  <span className="text-[#888888]">: (id) =&gt;</span>
                  {"\n"}
                  {"      "}
                  <span className="text-[#FAFAFA]">fetch</span>
                  <span className="text-[#888888]">(</span>
                  <span className="text-[#FAFAFA]">{"`/api/orders/${id}/complete`"}</span>
                  <span className="text-[#888888]">
                    , {"{"} method:{" "}
                  </span>
                  <span className="text-[#FAFAFA]">{`'POST'`}</span>
                  <span className="text-[#888888]">{" }"})</span>
                  {"\n"}
                  {"  "}
                  <span className="text-[#888888]">{"}"});</span>
                  {"\n\n"}
                  {"  "}
                  <span className="text-[#A1A1AA]">return</span>
                  <span className="text-[#888888]"> (</span>
                  {"\n"}
                  {"    "}
                  <span className="text-[#888888]">&lt;</span>
                  <span className="text-[#FAFAFA]">ul</span>
                  <span className="text-[#888888]">&gt;</span>
                  {"\n"}
                  {"      "}
                  <span className="text-[#888888]">{`{orders?.map(order => (`}</span>
                  {"\n"}
                  {"        "}
                  <span className="text-[#888888]">&lt;</span>
                  <span className="text-[#FAFAFA]">OrderCard</span>
                  <span className="text-[#888888]">
                    {" "}
                    key={"{"}order.id{"}"} {"{"} ...order {"}"} /&gt;
                  </span>
                  {"\n"}
                  {"      "}
                  <span className="text-[#888888]">{`))`}</span>
                  <span className="text-[#888888]">{"}"}</span>
                  {"\n"}
                  {"    "}
                  <span className="text-[#888888]">&lt;/</span>
                  <span className="text-[#FAFAFA]">ul</span>
                  <span className="text-[#888888]">&gt;</span>
                  {"\n"}
                  {"  "}
                  <span className="text-[#888888]">);</span>
                  {"\n"}
                  <span className="text-[#888888]">{"}"}</span>
                </code>
              </pre>
            </div>
          </FadeInUp>

          {/* Text — right side */}
          <FadeInUp delay={0.15} className="w-full md:w-[40%]">
            <h2 className="text-[1.75rem] font-semibold leading-[1.2] tracking-[-0.02em] text-[#FAFAFA] md:text-[2rem]">
              Write SQL, get live React hooks.
            </h2>
            <p className="mt-4 text-[1rem] leading-relaxed text-[#A1A1AA] md:text-[1.1rem]">
              Subscribe to Postgres with pure SQL. Mutate through your API. Syncrabbit handles the distributed state, invalidation, and WebSocket plumbing. Zero polling. Zero cache boilerplate.
            </p>
            <a
              href="#"
              className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#FAFAFA] transition-opacity"
            >
              Read the docs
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
      </div>
    </section>
  );
}