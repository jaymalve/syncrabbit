"use client";

import Link from "next/link";
import type { Route } from "next";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";

const NAV_ITEMS: { label: string; href: Route }[] = [
  { label: "Projects", href: "/dashboard" as Route },
  { label: "Settings", href: "/dashboard/settings" as Route },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-10 hidden w-60 shrink-0 flex-col border-r border-white/10 bg-zinc-950 lg:flex">
      <div className="border-b border-white/10 px-5 pb-5 pt-5 text-base font-bold tracking-[-0.02em]">
        <Link href="/dashboard">SyncRabbit</Link>
      </div>

      <nav className="flex flex-1 flex-col gap-0.5 px-0 py-3">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard" ||
                pathname.startsWith("/dashboard/projects")
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-zinc-900 text-zinc-50"
                  : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-50"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 border-t border-white/10 px-5 pb-0 pt-4">
        <UserButton />
      </div>
    </aside>
  );
}
