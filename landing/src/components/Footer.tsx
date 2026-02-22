import { FOOTER_COLUMNS } from "@/lib/constants";

export default function Footer() {
  return (
    <footer className="border-t border-[#191919] px-6 pt-16 pb-8">
      <div className="mx-auto max-w-[1400px]">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <p className="font-mono text-[1rem] font-medium text-[#ededed]">
              syncrabbit
            </p>
            <p className="mt-2 text-sm text-[#555555]">
              Real-time sync for Postgres.
            </p>
          </div>

          {/* Link columns */}
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-sm font-medium text-[#ededed]">
                {column.title}
              </p>
              <ul className="mt-4 flex flex-col gap-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-sm text-[#555555] transition-colors hover:text-[#888888]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-16 flex flex-col items-center justify-between gap-4 border-t border-[#191919] pt-8 md:flex-row">
          <p className="text-[0.8125rem] text-[#555555]">
            &copy; 2026 syncrabbit
          </p>
          <div className="flex gap-6">
            <a
              href="#"
              className="text-[0.8125rem] text-[#555555] transition-colors hover:text-[#888888]"
            >
              Privacy
            </a>
            <a
              href="#"
              className="text-[0.8125rem] text-[#555555] transition-colors hover:text-[#888888]"
            >
              Terms
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
