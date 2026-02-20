import { useCallback, useRef, useState } from "react";
import { useSyncRabbitInvalidator } from "./provider";
import type { TableName } from "./types";

export interface UseMutationOptions<TInput, TResult> {
  tables: TableName[];
  mutationFn: (input: TInput) => Promise<TResult>;
}

export interface UseMutationResult<TInput, TResult> {
  mutate: (input: TInput) => Promise<TResult>;
  loading: boolean;
  error: Error | null;
}

/**
 * Run a mutation (write operation) and immediately invalidate all `useWatch`
 * callbacks watching the specified tables.
 *
 * This gives instant UI updates without waiting for CDC (~100ms).
 * CDC events still fire as a safety net for external writes.
 *
 * @example
 * ```tsx
 * const { mutate: createOrder, loading } = useMutation({
 *   tables: ["orders"],
 *   mutationFn: (data) => fetch("/api/orders", { method: "POST", body: JSON.stringify(data) }),
 * });
 *
 * // All useWatch(["orders"], ...) callbacks fire immediately after this completes
 * await createOrder({ title: "New order", total: 99 });
 * ```
 */
export function useMutation<TInput = void, TResult = unknown>(
  opts: UseMutationOptions<TInput, TResult>
): UseMutationResult<TInput, TResult> {
  const invalidator = useSyncRabbitInvalidator();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const optsRef = useRef(opts);
  optsRef.current = opts;

  const mutate = useCallback(
    async (input: TInput): Promise<TResult> => {
      setLoading(true);
      setError(null);
      try {
        const result = await optsRef.current.mutationFn(input);
        // Signal all watchers for the affected tables immediately
        invalidator.signal(optsRef.current.tables);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [invalidator]
  );

  return { mutate, loading, error };
}
