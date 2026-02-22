"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

const primaryButtonClass =
  "rounded-md border border-transparent bg-zinc-50 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-900 transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass =
  "rounded-md border border-white/10 bg-zinc-800 px-3.5 py-2.5 text-sm font-semibold tracking-wide text-zinc-50 transition hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-50";

export function CreateProjectButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button className={primaryButtonClass} onClick={() => setOpen(true)}>
        New Project
      </button>
      {open && <CreateProjectDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function CreateProjectDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, database_url: databaseUrl }),
      });
      if (!res.ok) throw new Error(await res.text());
      onClose();
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="w-full max-w-[480px] rounded-[10px] border border-white/10 bg-zinc-950 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mt-0">Create Project</h2>
        <form onSubmit={onCreate} className="grid gap-3.5">
          <input
            className="w-full rounded-md border border-white/10 bg-zinc-950 px-2.5 py-2.5 text-zinc-50"
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            className="w-full rounded-md border border-white/10 bg-zinc-950 px-2.5 py-2.5 text-zinc-50"
            placeholder="postgres://..."
            value={databaseUrl}
            onChange={(e) => setDatabaseUrl(e.target.value)}
            required
          />
          {error && <p className="font-bold text-red-500">{error}</p>}
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className={primaryButtonClass}
              disabled={loading}
              type="submit"
            >
              {loading ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
