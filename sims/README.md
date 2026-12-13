# Tailbird sims

End-to-end sims for the React SDK, run with [Tailbird](https://github.com/jaymalve/tailbird) against Postgres from `docker-compose.yml`, the real engine binary and a page rendering `useTable` from `packages/react-sdk/src`.

```bash
docker compose up -d
tailbird run sims/updates-reach-screen.sim.ts
tailbird compare sims/writes-during-load.sim.ts --before master --after <branch>
tailbird ui      # pick a sim and two refs in the dashboard
```

| Sim | What it proves |
|---|---|
| `updates-reach-screen` | Updates from another client reach the screen |
| `writes-during-load` | Rows written while the page loads end up matching the database (needs Tailbird's `matches` step) |
| `insert-burst` | 300 inserts: no render loop or wasted renders; the engine stays small and goes idle |
