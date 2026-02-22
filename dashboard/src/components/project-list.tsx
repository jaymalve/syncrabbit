"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ProjectSummary = {
  id: string;
  name: string;
  status: string;
  url: string;
};

function statusClasses(status: string) {
  if (status === "active") return "text-green-500";
  if (status === "error") return "text-red-500";
  return "text-amber-500";
}

export function ProjectList() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/projects", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load projects");
        return res.json();
      })
      .then((data) => setProjects(data as ProjectSummary[]))
      .catch((err: Error) => setError(err.message));
  }, []);

  return (
    <div className="grid gap-3.5">
      {projects.length === 0 && !error && (
        <p className="text-zinc-500">No projects yet. Create one to get started.</p>
      )}
      {projects.map((project) => (
        <Link
          key={project.id}
          href={`/dashboard/projects/${project.id}`}
          className="grid gap-2 rounded-md border border-white/10 bg-zinc-950 p-[18px] no-underline transition hover:border-white/20"
        >
          <strong>{project.name}</strong>
          <span className="text-zinc-500">{project.id}</span>
          <span className={`inline-flex items-center gap-2 font-bold ${statusClasses(project.status)}`}>
            <span className={`inline-block size-2 rounded-full bg-current`}></span>
            {project.status}
          </span>
        </Link>
      ))}
      {error && (
        <div className="rounded-md border border-red-500/30 bg-zinc-950 p-[18px] font-bold text-red-500">
          {error}
        </div>
      )}
    </div>
  );
}
