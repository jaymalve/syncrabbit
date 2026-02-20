import { useEffect, useRef, useState } from "react";
import { useSyncRabbitClient } from "./provider";
import type { SubscriptionCallbacks } from "./types";

export interface UseTableOptions<T> {
  initialFetch: () => Promise<T[]>;
}

export interface UseTableResult<T> {
  data: T[];
  loading: boolean;
  error: Error | null;
}

/**
 * Subscribe to a table and receive live updates.
 * Initial data is fetched via your own callback (e.g. from your API).
 * CDC changes are applied automatically.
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

  // Keep a stable ref to the latest data for use in callbacks
  const dataRef = useRef(data);
  dataRef.current = data;

  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    setLoading(true);
    setError(null);

    // 1. Fetch initial data via user's callback
    optionsRef.current
      .initialFetch()
      .then((rows) => {
        setData(rows);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err : new Error(String(err)));
        setLoading(false);
      });

    // 2. Subscribe to CDC changes for this table
    const callbacks: SubscriptionCallbacks = {
      onInsert(row) {
        setData((prev) => [...prev, row as T]);
      },
      onUpdate(oldKey, newRow) {
        setData((prev) =>
          prev.map((r) => (matchesKey(r, oldKey) ? (newRow as T) : r))
        );
      },
      onDelete(oldKey) {
        setData((prev) => prev.filter((r) => !matchesKey(r, oldKey)));
      },
      onTruncate() {
        setData([]);
      },
      onError(err) {
        setError(err);
        setLoading(false);
      },
    };

    const unsub = client.subscribe(table, callbacks);
    return unsub;
  }, [table, client]);

  return { data, loading, error };
}

/**
 * Check if a row matches the old_key from a CDC event.
 * Compares all non-null fields in oldKey against the row.
 */
function matchesKey(
  row: unknown,
  oldKey: Record<string, unknown> | null
): boolean {
  if (!oldKey || typeof row !== "object" || row === null) return false;
  const record = row as Record<string, unknown>;

  for (const [key, value] of Object.entries(oldKey)) {
    if (value === null || value === undefined) continue;
    if (record[key] !== value) return false;
  }
  return true;
}
