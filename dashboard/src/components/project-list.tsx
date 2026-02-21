"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type ProjectSummary = {
  id: string;
  name: string;
  status: string;
  url: string;
};

export function ProjectList() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState("");
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function loadProjects() {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (!res.ok) {
      throw new Error(await res.text());
    }
    setProjects((await res.json()) as ProjectSummary[]);
  }

  useEffect(() => {
    loadProjects().catch((err: Error) => setError(err.message));
  }, []);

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

      if (!res.ok) {
        throw new Error(await res.text());
      }

      setName("");
      setDatabaseUrl("");
      await loadProjects();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid">
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Create Project</h2>
        <form onSubmit={onCreate} className="grid">
          <input
            className="input"
            placeholder="Project name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="postgres://..."
            value={databaseUrl}
            onChange={(e) => setDatabaseUrl(e.target.value)}
            required
          />
          <button className="btn btn-primary" disabled={loading} type="submit">
            {loading ? "Creating..." : "Create"}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Your Projects</h2>
        {projects.length === 0 && <p className="muted">No projects yet.</p>}
        <div className="grid">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/projects/${project.id}`}
              className="card"
              style={{ textDecoration: "none" }}
            >
              <strong>{project.name}</strong>
              <span className="muted">{project.id}</span>
              <span className={`status-${project.status === "active" ? "ok" : project.status === "error" ? "error" : "pending"}`}>
                <span className={`status-dot status-dot-${project.status === "active" ? "ok" : project.status === "error" ? "error" : "pending"}`}></span>
                {project.status}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {error && <div className="card status-error">{error}</div>}
    </div>
  );
}
