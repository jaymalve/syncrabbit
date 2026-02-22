import { PRICING_TIERS } from "@/lib/constants";
import FadeInUp from "./FadeInUp";

export default function Pricing() {
  return (
    <section id="pricing" className="px-6 py-[160px]">
      <div className="mx-auto max-w-[1400px]">
        <FadeInUp>
          <div className="text-center">
            <h2 className="text-[2rem] font-semibold tracking-[-0.02em] text-[#0f0f10] md:text-[2.5rem]">
              Start free. Scale with your users.
            </h2>
          </div>
        </FadeInUp>

        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3 md:items-stretch">
          {PRICING_TIERS.map((tier, i) => (
            <FadeInUp key={tier.name} delay={i * 0.1} className="h-full">
              <div
                className={`relative flex h-full flex-col rounded-xl border border-transparent p-8 transition-all duration-300 ${
                  tier.highlighted
                    ? "bg-[#111111]"
                    : "bg-[#111111]"
                }`}
              >
                {tier.highlighted && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#0f0f10] px-3 py-1 text-[0.6875rem] font-medium text-[#fffee3]">
                    Popular
                  </span>
                )}

                <p className="text-[0.8125rem] font-medium uppercase tracking-[0.08em] text-[#555555]">
                  {tier.name}
                </p>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-[2.5rem] font-semibold tracking-[-0.02em] text-[#ededed]">
                    {tier.price}
                  </span>
                  {tier.period && (
                    <span className="text-sm text-[#555555]">{tier.period}</span>
                  )}
                </div>

                <ul className="mt-8 flex flex-1 flex-col gap-3">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-3 text-sm text-[#888888]"
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="mt-0.5 shrink-0 text-[#555555]"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>

                <a
                  href="#"
                  className={`mt-8 block rounded-full py-3 text-center text-sm font-medium transition-all ${
                    tier.highlighted
                      ? "bg-[#0f0f10] text-[#fffee3] hover:opacity-90"
                      : "border border-transparent text-[#ededed] hover:opacity-80"
                  }`}
                >
                  {tier.cta}
                </a>
              </div>
            </FadeInUp>
          ))}
        </div>

        <FadeInUp delay={0.3}>
          <p className="mt-10 text-center text-sm text-[#3f3f46]">
            All plans include: React SDK, TypeScript codegen, auto-reconnect,
            community Discord
          </p>
        </FadeInUp>
      </div>
    </section>
  );
}
