# What is SyncRabbit?

SyncRabbit is a real-time database synchronization platform that streams PostgreSQL changes directly to your frontend applications.

## How It Works

```
PostgreSQL → Replication Slot → SyncRabbit Engine → WebSocket → React Hooks
```

1. **PostgreSQL CDC**: SyncRabbit reads the Write-Ahead Log (WAL) via a replication slot
2. **Engine**: A lightweight binary processes CDC events and manages WebSocket connections
3. **React Hooks**: Subscribe to tables and receive instant updates when data changes

## Packages

| Package | Description |
|---------|-------------|
| `@syncrabbit/nextjs` | Full Next.js integration with automatic engine management |
| `@syncrabbit/react` | React hooks for any React application |
| `@syncrabbit/node` | Node.js SDK for programmatic engine control |

## Which Guide Should I Follow?

- **Using Next.js?** → [Next.js Guide](/guides/nextjs)
- **Using React (Vite, CRA, etc.)?** → [React Guide](/guides/react)
- **Building a custom backend?** → [Node.js Guide](/guides/node)

## Next Steps

Before setting up SyncRabbit, make sure your PostgreSQL database meets the [prerequisites](/getting-started/prerequisites).
