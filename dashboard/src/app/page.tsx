import Link from "next/link";
import type { Route } from "next";
import { SignedIn, SignedOut } from "@clerk/nextjs";

export default function Home() {
  return (
    <main className="container" style={{ paddingTop: 48 }}>
      <div className="card">
        <h1 style={{ marginTop: 0 }}>SyncRabbit Cloud</h1>
        <p className="muted">Dashboard + API control plane for your sync projects.</p>

        <SignedOut>
          <div style={{ display: "flex", gap: 10 }}>
            <Link className="btn btn-primary" href={"/sign-in" as Route}>
              Sign in
            </Link>
            <Link className="btn btn-secondary" href={"/sign-up" as Route}>
              Sign up
            </Link>
          </div>
        </SignedOut>

        <SignedIn>
          <Link className="btn btn-primary" href={"/dashboard" as Route}>
            Open Dashboard
          </Link>
        </SignedIn>
      </div>
    </main>
  );
}
