"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { NAV_LINKS } from "@/lib/constants";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-40 px-6 transition-all duration-300 md:px-12 ${
        scrolled
          ? "border-b border-[#d5d0c4] bg-white/80 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex items-center justify-between py-4">
        {/* Logo + Wordmark */}
        <a href="#" className="flex items-center gap-2">
          <Image src="/syncrabbit-dark.png" alt="syncrabbit" width={36} height={36} priority className="h-9 w-9" />
          <span className="text-[1rem] font-medium text-[#1a1a1a]">syncrabbit</span>
        </a>

        {/* Nav links: Docs + GitHub on all sizes */}
        <div className="flex items-center gap-6 md:gap-8">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm text-[#3a3a3a] transition-colors"
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* CTA: desktop only (hidden on mobile) */}
        {/* <a
          href="#install"
          className="hidden rounded-full bg-[#1a1a1a] px-5 py-2 text-sm font-medium text-[#FAFAFA] transition-all md:inline-block"
        >
          Install
        </a> */}
      </div>
    </nav>
  );
}
