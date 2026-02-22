import FadeInUp from "./FadeInUp";

export default function ClosingCTA() {
  return (
    <section className="px-6 py-[80px]">
      <FadeInUp>
        <div
          className="mx-auto max-w-[1400px] rounded-2xl border border-transparent px-8 py-20 text-center md:px-16"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(52,211,153,0.06) 0%, #fffee3 100%)",
          }}
        >
          <h2 className="text-[2rem] font-semibold tracking-[-0.02em] text-[#0f0f10] md:text-[2.5rem]">
            Ship real-time. Skip the plumbing.
          </h2>
          <p className="mx-auto mt-4 max-w-[480px] text-[1.1rem] text-[#52525b] md:text-[1.25rem]">
            Get live-updating UIs in minutes, not sprints.
          </p>
          <a
            href="#"
            className="mt-8 inline-block rounded-full bg-[#0f0f10] px-10 py-3.5 text-sm font-medium text-[#fffee3] transition-opacity hover:opacity-90"
          >
            Get Started
          </a>
          <p className="mt-4 text-sm text-[#3f3f46]">
            Free forever for small projects. No credit card required.
          </p>
        </div>
      </FadeInUp>
    </section>
  );
}
