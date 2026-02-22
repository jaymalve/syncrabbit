import Link from "next/link";
import type { Route } from "next";
import { SignedIn, SignedOut } from "@clerk/nextjs";

export default function Home() {
  return (
    <main className="mx-auto max-w-[1060px] px-6 pt-12">
      <div className="rounded-md border border-white/10 bg-zinc-950 p-[18px]">
        <h1 className="mt-0">SyncRabbit Cloud</h1>
        <p className="text-zinc-500">Dashboard + API control plane for your sync projects.</p>

        <SignedOut>
          <div className="flex gap-2.5">
            <Link
              className="rounded-md border border-transparent bg-zinc-50 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-900 transition hover:bg-zinc-200"
              href={"/sign-in" as Route}
            >
              Sign in
            </Link>
            <Link
              className="rounded-md border border-white/10 bg-zinc-800 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-50 transition hover:bg-zinc-900"
              href={"/sign-up" as Route}
            >
              Sign up
            </Link>
          </div>
        </SignedOut>

        <SignedIn>
          <Link
            className="inline-flex rounded-md border border-transparent bg-zinc-50 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-900 transition hover:bg-zinc-200"
            href={"/dashboard" as Route}
          >
            Open Dashboard
          </Link>
        </SignedIn>
      </div>
    </main>
  );
}
