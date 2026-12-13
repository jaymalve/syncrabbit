import type {
  ClientMessage,
  ServerMessage,
  SubscriptionCallbacks,
  CdcOp,
} from "./types";

interface PendingSubscription {
  table: string;
  requestId: string;
  callbacks: SubscriptionCallbacks;
}

interface ActiveSubscription {
  table: string;
  subscriptionId: string;
  listeners: Set<SubscriptionCallbacks>;
}

export class SyncRabbitClient {
  private url: string;
  private ws: WebSocket | null = null;
  private requestCounter = 0;
  private destroyed = false;

  // requestId → pending (waiting for server ack)
  private pending = new Map<string, PendingSubscription>();
  // subscriptionId → active subscription
  private active = new Map<string, ActiveSubscription>();
  // table fingerprint → subscriptionId (for dedup)
  private tableToSubId = new Map<string, string>();
  // table fingerprint → ref count
  private refCounts = new Map<string, number>();

  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private outboundQueue: ClientMessage[] = [];

  constructor(url: string) {
    this.url = url;
  }

  connect(): void {
    this.destroyed = false;

    // Detach and close any existing WS so stale onclose doesn't trigger reconnect
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.startPing();
      this.resubscribeAll();
      this.flushQueue();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        this.handleMessage(msg);
      } catch {
        // Ignore malformed messages
      }
    };

    this.ws.onclose = () => {
      this.stopPing();
      if (!this.destroyed) {
        this.scheduleReconnect();
      }
    };

    this.ws.onerror = () => {
      // onclose will fire after this
    };
  }

  /**
   * Subscribe to a table for CDC changes. Returns an unsubscribe function.
   */
  subscribe(table: string, callbacks: SubscriptionCallbacks): () => void {
    const fingerprint = table.trim().toLowerCase();

    // Check for existing subscription (dedup)
    const existingSubId = this.tableToSubId.get(fingerprint);
    if (existingSubId) {
      const active = this.active.get(existingSubId);
      if (active) {
        active.listeners.add(callbacks);
        this.refCounts.set(fingerprint, (this.refCounts.get(fingerprint) ?? 0) + 1);
        callbacks.onSubscribed?.();
        return () => this.unsubscribeListener(fingerprint, existingSubId, callbacks);
      }
    }

    // New subscription
    const requestId = `req_${++this.requestCounter}`;
    this.refCounts.set(fingerprint, 1);

    this.pending.set(requestId, { table, requestId, callbacks });

    this.send({ type: "subscribe", request_id: requestId, table });

    return () => {
      // If still pending, remove it
      if (this.pending.has(requestId)) {
        this.pending.delete(requestId);
        this.refCounts.delete(fingerprint);
        return;
      }
      const subId = this.tableToSubId.get(fingerprint);
      if (subId) {
        this.unsubscribeListener(fingerprint, subId, callbacks);
      }
    };
  }

  /**
   * Soft close — stops the connection but allows reconnecting via connect().
   * Used by React strict mode cleanup/remount cycle.
   */
  disconnect(): void {
    this.destroyed = true;
    this.stopPing();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    this.outboundQueue = [];
  }

  /**
   * Permanent teardown — clears all state. Not re-connectable.
   */
  destroy(): void {
    this.disconnect();
    this.pending.clear();
    this.active.clear();
    this.tableToSubId.clear();
    this.refCounts.clear();
  }

  private unsubscribeListener(
    fingerprint: string,
    subscriptionId: string,
    callbacks: SubscriptionCallbacks
  ): void {
    const active = this.active.get(subscriptionId);
    if (active) {
      active.listeners.delete(callbacks);
    }

    const count = (this.refCounts.get(fingerprint) ?? 1) - 1;
    if (count <= 0) {
      // No more listeners — unsubscribe from server
      this.refCounts.delete(fingerprint);
      this.tableToSubId.delete(fingerprint);
      this.active.delete(subscriptionId);
      this.send({ type: "unsubscribe", subscription_id: subscriptionId });
    } else {
      this.refCounts.set(fingerprint, count);
    }
  }

  private handleMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case "subscribed": {
        const pending = this.pending.get(msg.request_id);
        if (pending) {
          this.pending.delete(msg.request_id);
          const fingerprint = pending.table.trim().toLowerCase();
          const listeners = new Set<SubscriptionCallbacks>();
          listeners.add(pending.callbacks);

          this.active.set(msg.subscription_id, {
            table: pending.table,
            subscriptionId: msg.subscription_id,
            listeners,
          });
          this.tableToSubId.set(fingerprint, msg.subscription_id);
          pending.callbacks.onSubscribed?.();
        }
        break;
      }

      case "change": {
        const sub = this.active.get(msg.subscription_id);
        if (sub) {
          const op = msg.event.operation;
          for (const cb of sub.listeners) {
            this.dispatchOp(cb, op);
          }
        }
        break;
      }

      case "error": {
        if (msg.request_id) {
          const pending = this.pending.get(msg.request_id);
          if (pending) {
            this.pending.delete(msg.request_id);
            pending.callbacks.onError(new Error(`[${msg.code}] ${msg.message}`));
          }
        }
        // Also check active subscriptions for errors
        for (const [, sub] of this.active) {
          for (const cb of sub.listeners) {
            cb.onError(new Error(`[${msg.code}] ${msg.message}`));
          }
        }
        break;
      }

      case "pong":
        // Heartbeat acknowledged
        break;
    }
  }

  private dispatchOp(cb: SubscriptionCallbacks, op: CdcOp): void {
    if ("Insert" in op) {
      cb.onInsert(op.Insert.new);
    } else if ("Update" in op) {
      cb.onUpdate(op.Update.old_key, op.Update.new);
    } else if ("Delete" in op) {
      cb.onDelete(op.Delete.old_key);
    } else if ("Truncate" in op) {
      cb.onTruncate();
    }
  }

  private send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      // Queue messages until the connection is open
      this.outboundQueue.push(msg);
    }
  }

  private flushQueue(): void {
    const queued = this.outboundQueue.splice(0);
    for (const msg of queued) {
      this.send(msg);
    }
  }

  private resubscribeAll(): void {
    // Re-send subscribe for all active subscriptions
    for (const [subId, sub] of this.active) {
      const requestId = `req_${++this.requestCounter}`;
      // Move to pending so we can re-map the new subscription ID
      const firstListener = sub.listeners.values().next().value;
      if (firstListener) {
        this.pending.set(requestId, {
          table: sub.table,
          requestId,
          callbacks: firstListener,
        });
      }
      // Remove old mapping
      const fingerprint = sub.table.trim().toLowerCase();
      this.tableToSubId.delete(fingerprint);
      this.active.delete(subId);

      this.send({ type: "subscribe", request_id: requestId, table: sub.table });
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed) return;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempt), 30000);
    this.reconnectAttempt++;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      this.send({ type: "ping" });
    }, 30000);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
