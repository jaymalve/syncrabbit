import { useEffect, useRef, useState } from "react";
import { useSyncRabbitClient } from "./provider";
import type { SubscriptionCallbacks } from "./types";

export interface UseTableOptions<T> {
  initialFetch: () => Promise<T[]>;
  /** Primary key column used to match changes to rows. Defaults to "id". */
  key?: string;
}

export interface UseTableResult<T> {
  data: T[];
  loading: boolean;
  error: Error | null;
}

type Change =
  | { op: "insert"; row: Record<string, unknown> }
  | { op: "update"; oldKey: Record<string, unknown> | null; row: Record<string, unknown> }
  | { op: "delete"; oldKey: Record<string, unknown> }
  | { op: "truncate" };

/**
 * Subscribe to a table and receive live updates.
 * Initial data is fetched via your own callback (e.g. from your API) once the
 * subscription is confirmed; changes that arrive while it loads are applied on top.
 *
 * @example
 * ```tsx
 * const { data: todos, loading } = useTable<Todo>("todos", {
 *   initialFetch: () => fetch("/api/todos").then(r => r.json()),
 * });
 * ```
 */
export function useTable<T = Record<string, unknown>>(
  table: string,
  options: UseTableOptions<T>
): UseTableResult<T> {
  const client = useSyncRabbitClient();
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const opts = useRef(options);
  opts.current = options;

  useEffect(() => {
    let cancelled = false;
    let fetchId = 0;
    let buffer: Change[] | null = [];
    const key = () => opts.current.key ?? "id";

    setLoading(true);
    setError(null);

    const receive = (change: Change) => {
      if (buffer) buffer.push(change);
      else setData((prev) => applyChange(prev, change, key()));
    };

    const load = () => {
      const id = ++fetchId;
      buffer = [];
      opts.current
        .initialFetch()
        .then((rows) => {
          if (cancelled || id !== fetchId) return;
          const pending = buffer ?? [];
          buffer = null;
          setData(pending.reduce((acc, change) => applyChange(acc, change, key()), rows));
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled || id !== fetchId) return;
          buffer = null;
          setError(err instanceof Error ? err : new Error(String(err)));
          setLoading(false);
        });
    };

    const callbacks: SubscriptionCallbacks = {
      onSubscribed: load,
      onInsert: (row) => receive({ op: "insert", row }),
      onUpdate: (oldKey, row) => receive({ op: "update", oldKey, row }),
      onDelete: (oldKey) => receive({ op: "delete", oldKey }),
      onTruncate: () => receive({ op: "truncate" }),
      onError(err) {
        setError(err);
        setLoading(false);
      },
    };

    const unsub = client.subscribe(table, callbacks);
    return () => {
      cancelled = true;
      unsub();
    };
  }, [table, client]);

  return { data, loading, error };
}

function applyChange<T>(rows: T[], change: Change, key: string): T[] {
  switch (change.op) {
    case "insert":
    case "update": {
      const id = keyOf(change.op === "update" ? change.oldKey ?? change.row : change.row, key);
      const index = id === undefined ? -1 : rows.findIndex((r) => keyOf(r, key) === id);
      if (index === -1) return [...rows, change.row as T];
      const next = rows.slice();
      next[index] = change.row as T;
      return next;
    }
    case "delete": {
      const id = keyOf(change.oldKey, key);
      return id === undefined ? rows : rows.filter((r) => keyOf(r, key) !== id);
    }
    case "truncate":
      return [];
  }
}

function keyOf(row: unknown, key: string): string | undefined {
  if (typeof row !== "object" || row === null) return undefined;
  const value = (row as Record<string, unknown>)[key];
  return value === null || value === undefined ? undefined : String(value);
}
