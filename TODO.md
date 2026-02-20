# SyncRabbit TODO

## High Priority

- [ ] **Codegen CLI for type-safe table names + row types**
  - Add `generate` subcommand to syncrabbit-server (or standalone CLI package)
  - Query `information_schema.columns` to introspect all tables and columns
  - Map Postgres types → TypeScript types (int→number, text→string, etc.)
  - Emit a `.d.ts` file with `SyncRabbitSchema` interface and `TableName` union type
  - Wire into `useWatch` and `useQuery` generics for full intellisense
  - Support `--watch` mode for dev (re-generate on schema changes)

- [ ] **Initial query results: `initialData` option on `useQuery`**
  - Allow passing server-fetched data to skip loading state (SSR support)
  - Skip `query_result` from WS if `initialData` is provided

- [ ] **Streaming replication (replace polling)**
  - Replace 100ms `pg_logical_slot_get_binary_changes` polling with true CopyBoth streaming replication protocol
  - Sub-10ms latency for CDC events
  - Requires raw TCP connection (not standard tokio-postgres Client API)

## Medium Priority

- [ ] **LSN checkpointing for crash recovery**
  - Persist last acknowledged LSN to disk/table
  - Resume from last checkpoint on restart instead of re-reading entire slot

- [ ] **Reconnection & backpressure handling**
  - Server-side: reconnect CDC adapter on Postgres connection drop
  - Client-side: handle `Lagged` broadcast errors with automatic re-query

- [ ] **Additional database adapters**
  - MySQL adapter (binlog-based CDC)
  - MongoDB adapter (change streams)

- [ ] **React Query / SWR integration helpers**
  - `useSyncRabbitQuery` — wraps React Query with automatic invalidation via `useWatch`
  - `useSyncRabbitSWR` — same for SWR

## Low Priority

- [ ] **Authentication & row-level security**
  - Token-based auth on WebSocket connect
  - Server-side query validation / RLS enforcement

- [ ] **Horizontal scaling**
  - NATS or Redis between CDC adapter and subscription managers
  - Multiple server instances sharing the same replication slot

- [ ] **Monitoring & observability**
  - Prometheus metrics (active subscriptions, events/sec, latency)
  - Health check endpoint with replication lag info

- [ ] **Client SDK for other frameworks**
  - Vue composable (`useQuery`, `useWatch`)
  - Svelte store
  - Vanilla JS / Node.js client
