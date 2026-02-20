import { useEffect, useRef } from "react";
import { useSyncRabbitClient, useSyncRabbitInvalidator } from "./provider";
import type { SubscriptionCallbacks, TableName } from "./types";

export type ChangeInfo = {
  operation: "insert" | "update" | "delete" | "truncate";
  row?: Record<string, unknown>;
  oldKey?: Record<string, unknown> | null;
};

export interface UseWatchOptions {
  /**
   * If true, callback receives change details (operation, row data).
   * If false/omitted, callback is called with no arguments.
   */
  detailed?: boolean;
}

/**
 * Watch one or more tables for changes.
 * Fires the callback whenever a row in any watched table is inserted, updated, or deleted.
 *
 * Callbacks are triggered by:
 * 1. CDC events from the database (via WebSocket subscription)
 * 2. `useMutation` signals (instant, no CDC wait)
 *
 * @example
 * ```tsx
 * // Single table
 * useWatch("users", () => refetch());
 *
 * // Multiple tables
 * useWatch(["orders", "order_items"], () => {
 *   queryClient.invalidateQueries({ queryKey: ["orders"] });
 * });
 *
 * // Detailed mode
 * useWatch("users", (info) => {
 *   console.log(info.operation, info.row);
 * }, { detailed: true });
 * ```
 */
export function useWatch(
  table: TableName | TableName[],
  callback: (info?: ChangeInfo) => void,
  options?: UseWatchOptions
): void {
  const client = useSyncRabbitClient();
  const invalidator = useSyncRabbitInvalidator();
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const optionsRef = useRef(options);
  optionsRef.current = options;

  const tables = Array.isArray(table) ? table : [table];
  const tablesKey = [...tables].sort().join(",");

  useEffect(() => {
    const unsubs: (() => void)[] = [];

    // Register with TableInvalidator so useMutation can trigger this callback
    for (const t of tables) {
      unsubs.push(
        invalidator.watch(t, () => {
          callbackRef.current();
        })
      );
    }

    // Subscribe to CDC events for each table via WebSocket
    for (const t of tables) {
      const callbacks: SubscriptionCallbacks = {
        onInsert(row) {
          fireCallback("insert", { row });
        },
        onUpdate(oldKey, newRow) {
          fireCallback("update", { row: newRow, oldKey });
        },
        onDelete(oldKey) {
          fireCallback("delete", { oldKey });
        },
        onTruncate() {
          fireCallback("truncate", {});
        },
        onError(err) {
          console.error(`[syncrabbit] useWatch("${t}") error:`, err);
        },
      };

      unsubs.push(client.subscribe(t, callbacks));
    }

    function fireCallback(
      operation: ChangeInfo["operation"],
      data: { row?: Record<string, unknown>; oldKey?: Record<string, unknown> | null }
    ) {
      if (optionsRef.current?.detailed) {
        callbackRef.current({ operation, ...data });
      } else {
        callbackRef.current();
      }
    }

    return () => {
      for (const unsub of unsubs) {
        unsub();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tablesKey, client, invalidator]);
}
