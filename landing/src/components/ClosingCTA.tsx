import FadeInUp from "./FadeInUp";

export default function ClosingCTA() {
  return (
    <section className="px-6 py-[80px]">
      <FadeInUp>
        <div
          className="mx-auto max-w-[1400px] rounded-2xl border border-[#2a2820] bg-[#1a1910] px-8 py-20 text-center md:px-16"
        >
          <h2 className="text-[2rem] font-semibold tracking-[-0.02em] text-[#FAFAFA] md:text-[2.5rem]">
            Ship real-time. Skip the plumbing.
          </h2>
          <p className="mx-auto mt-4 max-w-[480px] text-[1.1rem] text-[#A1A1AA] md:text-[1.25rem]">
            Get live-updating UIs in minutes, not sprints.
          </p>
          <a
            href="#"
            className="mt-8 inline-block rounded-full bg-[#FAFAFA] px-10 py-3.5 text-sm font-medium text-[#1a1910] transition-all"
          >
            Get Started
          </a>
          <p className="mt-4 text-sm text-[#A1A1AA]">
            Free forever for small projects. No credit card required.
          </p>
        </div>
      </FadeInUp>
    </section>
  );
}
