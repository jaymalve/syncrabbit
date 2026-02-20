/**
 * Central hub that connects useWatch callbacks with useMutation signals.
 *
 * - useWatch registers callbacks for specific tables
 * - useMutation signals tables after a write completes
 * - CDC events also trigger callbacks via useWatch's subscription handler
 */
export class TableInvalidator {
  private listeners = new Map<string, Set<() => void>>();

  /**
   * Register a callback that fires when the given table is invalidated.
   * Returns an unsubscribe function.
   */
  watch(table: string, callback: () => void): () => void {
    let set = this.listeners.get(table);
    if (!set) {
      set = new Set();
      this.listeners.set(table, set);
    }
    set.add(callback);

    return () => {
      set!.delete(callback);
      if (set!.size === 0) {
        this.listeners.delete(table);
      }
    };
  }

  /**
   * Immediately fire all callbacks registered for the given tables.
   * Called by useMutation after a successful write.
   */
  signal(tables: string[]): void {
    for (const table of tables) {
      const set = this.listeners.get(table);
      if (set) {
        for (const cb of set) {
          cb();
        }
      }
    }
  }

  /**
   * Remove all listeners. Called on destroy.
   */
  clear(): void {
    this.listeners.clear();
  }
}
