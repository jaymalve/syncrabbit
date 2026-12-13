// Shared world for the SyncRabbit sims: Postgres from the repo's docker-compose.yml (port 5434),
// the real engine binary, and a page that renders the React SDK's useTable from source.
export const DB = 'postgresql://postgres:test@127.0.0.1:5434/syncrabbit_test';

export const engine = {
  name: 'engine',
  command: ['../packages/engine-linux-x64-gnu/bin/syncrabbit-engine', 'serve', '--listen', '127.0.0.1:4500', '--database-url', DB],
  port: 4500,
  health: { path: '/health' },
  processes: { everyMs: 250, settleMs: 3000 },
};

export const web = { name: 'web', command: ['node', 'server.mjs'], port: 8600, health: { path: '/health' }, env: { DATABASE_URL: DB, PORT: '8600' } };

export const setup = (seed: number) => [
  { command: ['npm', 'install', '--no-audit', '--no-fund', '--silent'] },
  { command: ['sh', '-c', `SEED=${seed} ./reset.sh`] },
  { command: ['node', 'build.mjs'] },
];

export const check = (id: string, use: string, args?: Record<string, unknown>) => ({ id, use: `builtin:${use}`, ...(args && { args }) });
