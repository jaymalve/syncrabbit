import FadeInUp from "./FadeInUp";

export default function ClosingCTA() {
  return (
    <section className="px-6 py-[80px]">
      <FadeInUp>
        <div
          className="mx-auto max-w-[1400px] rounded-2xl border border-[#1a1a1a] px-8 py-20 text-center md:px-16"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(52,211,153,0.03) 0%, #0A0A0A 100%)",
          }}
        >
          <h2 className="text-[2rem] font-semibold tracking-[-0.02em] text-[#ededed] md:text-[2.5rem]">
            Ship real-time. Skip the plumbing.
          </h2>
          <p className="mx-auto mt-4 max-w-[480px] text-[1.1rem] text-[#888888] md:text-[1.25rem]">
            Get live-updating UIs in minutes, not sprints.
          </p>
          <a
            href="#"
            className="mt-8 inline-block rounded-full bg-[#10B981] px-10 py-3.5 text-sm font-medium text-black transition-opacity hover:opacity-90"
          >
            Get Started
          </a>
          <p className="mt-4 text-sm text-[#555555]">
            Free forever for small projects. No credit card required.
          </p>
        </div>
      </FadeInUp>
    </section>
  );
}
