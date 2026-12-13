// ---- Client → Server messages ----

export interface SubscribeMessage {
  type: "subscribe";
  request_id: string;
  table: string;
}

export interface UnsubscribeMessage {
  type: "unsubscribe";
  subscription_id: string;
}

export interface PingMessage {
  type: "ping";
}

export type ClientMessage = SubscribeMessage | UnsubscribeMessage | PingMessage;

// ---- Server → Client messages ----

export interface SubscribedMessage {
  type: "subscribed";
  request_id: string;
  subscription_id: string;
}

export interface ChangeMessage {
  type: "change";
  subscription_id: string;
  event: CdcEvent;
}

export interface ErrorMessage {
  type: "error";
  request_id: string | null;
  code: string;
  message: string;
}

export interface PongMessage {
  type: "pong";
}

export type ServerMessage =
  | SubscribedMessage
  | ChangeMessage
  | ErrorMessage
  | PongMessage;

// ---- CDC Event types ----

export interface CdcEvent {
  id: string;
  lsn: number;
  timestamp: string;
  table: TableRef;
  operation: CdcOp;
}

export interface TableRef {
  schema: string;
  name: string;
  relation_id: number;
}

export type CdcOp =
  | { Insert: { new: Record<string, unknown> } }
  | { Update: { old_key: Record<string, unknown> | null; new: Record<string, unknown> } }
  | { Delete: { old_key: Record<string, unknown> } }
  | { Truncate: { cascade: boolean; restart_identity: boolean } };

// ---- Table name type (narrowed by codegen) ----

/**
 * Default: any string. Run `syncrabbit generate` to narrow this to
 * your actual table names for autocomplete.
 */
export type TableName = string;

// ---- Subscription callbacks ----

export interface SubscriptionCallbacks {
  onInsert: (row: Record<string, unknown>) => void;
  onUpdate: (oldKey: Record<string, unknown> | null, newRow: Record<string, unknown>) => void;
  onDelete: (oldKey: Record<string, unknown>) => void;
  onTruncate: () => void;
  onError: (error: Error) => void;
  /** Called once the engine confirms the subscription (and again after each reconnect). */
  onSubscribed?: () => void;
}
