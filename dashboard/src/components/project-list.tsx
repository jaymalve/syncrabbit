"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ProjectSummary = {
  id: string;
  name: string;
  status: string;
  url: string;
};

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
    <div className="grid">
      {projects.length === 0 && !error && (
        <p className="muted">No projects yet. Create one to get started.</p>
      )}
      {projects.map((project) => (
        <Link
          key={project.id}
          href={`/dashboard/projects/${project.id}`}
          className="card"
          style={{ textDecoration: "none" }}
        >
          <strong>{project.name}</strong>
          <span className="muted">{project.id}</span>
          <span
            className={`status-${project.status === "active" ? "ok" : project.status === "error" ? "error" : "pending"}`}
          >
            <span
              className={`status-dot status-dot-${project.status === "active" ? "ok" : project.status === "error" ? "error" : "pending"}`}
            ></span>
            {project.status}
          </span>
        </Link>
      ))}
      {error && <div className="card status-error">{error}</div>}
    </div>
  );
}
