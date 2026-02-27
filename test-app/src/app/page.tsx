"use client";

import { useTable } from "@syncrabbit/nextjs";

interface Todo {
  id: number;
  title: string;
  completed: boolean;
  created_at: string;
}

export default function Home() {
  const { data: todos, loading, error } = useTable<Todo>("todos", {
    initialFetch: async () => {
      const res = await fetch("/api/todos");
      if (!res.ok) {
        throw new Error("Failed to fetch todos");
      }
      return res.json();
    },
  });

  return (
    <div style={{ padding: 40, fontFamily: "monospace", maxWidth: 600, margin: "0 auto" }}>
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>SyncRabbit Live Test</h1>
      <p style={{ color: "#666", marginBottom: 24 }}>
        {loading ? "Connecting..." : `Connected — ${todos.length} todos`}
      </p>

      {error && <p style={{ color: "red" }}>Error: {error.message}</p>}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {todos.map((todo) => (
          <div
            key={todo.id}
            style={{
              padding: 12,
              border: "1px solid #ddd",
              borderRadius: 6,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: "#252525",
            }}
          >
            <span style={{ textDecoration: todo.completed ? "line-through" : "none" }}>
              {todo.title}
            </span>
            <span style={{ fontSize: 12, color: "#999" }}>
              {todo.completed ? "done" : "pending"}
            </span>
          </div>
        ))}
      </div>

      <p style={{ marginTop: 32, color: "#999", fontSize: 12 }}>
        Try running in another terminal:
        <br />
        <code>
          psql &quot;postgresql://postgres:test@localhost:5434/syncrabbit_test&quot; -c &quot;INSERT INTO todos (title) VALUES (&apos;Buy milk&apos;);&quot;
        </code>
      </p>
    </div>
  );
}
