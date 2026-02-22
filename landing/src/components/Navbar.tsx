"use client";

import { useEffect, useState } from "react";
import { NAV_LINKS } from "@/lib/constants";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        scrolled
          ? "border-b border-transparent bg-[#fffee3]/90 backdrop-blur-md"
          : "border-b border-transparent bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-6 py-4">
        {/* Wordmark */}
        <a href="#" className="font-mono text-[1rem] font-medium text-[#0f0f10]">
          syncrabbit
        </a>

        {/* Desktop nav */}
        <div className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-sm text-[#52525b] transition-colors hover:text-[#0f0f10]"
            >
              {link.label}
            </a>
          ))}
        </div>

        {/* CTA */}
        <a
          href="#"
          className="hidden rounded-full bg-[#0f0f10] px-5 py-2 text-sm font-medium text-[#fffee3] transition-opacity hover:opacity-90 md:inline-block"
        >
          Get Started
        </a>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex flex-col gap-1.5 md:hidden"
          aria-label="Toggle menu"
        >
          <span
            className={`block h-[1.5px] w-5 bg-[#0f0f10] transition-transform ${
              menuOpen ? "translate-y-[5px] rotate-45" : ""
            }`}
          />
          <span
            className={`block h-[1.5px] w-5 bg-[#0f0f10] transition-opacity ${
              menuOpen ? "opacity-0" : ""
            }`}
          />
          <span
className={`block h-[1.5px] w-5 bg-[#0f0f10] transition-transform ${
            menuOpen ? "-translate-y-[5px] -rotate-45" : ""
          }`}
          />
        </button>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="border-t border-transparent bg-[#fffee3]/95 px-6 py-6 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-4">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="text-sm text-[#52525b] transition-colors hover:text-[#0f0f10]"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#"
              className="mt-2 inline-block rounded-full bg-[#0f0f10] px-5 py-2 text-center text-sm font-medium text-[#fffee3]"
            >
              Get Started
            </a>
          </div>
        </div>
      )}
    </nav>
  );
}
