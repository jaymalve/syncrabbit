// A burst of 300 inserts from another client: React stays settled and the engine stays small and idle.
import { check, engine, setup, web } from './world.ts';

export async function burst(ctx: any) {
  await ctx.browse([
    { navigate: '/', name: 'open the live todo list' },
    { expect: { text: 'Connected — 50 todos' }, name: 'initial rows load' },
    { click: '#burst', name: 'another client inserts 300 todos' },
    { waitFor: { text: 'Connected — 350 todos' }, timeoutMs: 20000, name: 'all 300 inserts arrive' },
  ], { name: 'insert burst' });
  await ctx.sleep(3000);
}

export default {
  name: 'syncrabbit-insert-burst',
  title: 'useTable under a burst of inserts',
  kind: 'performance',
  setup: setup(50),
  browser: { profile: 'desktop' },
  services: [engine, web],
  workload: { kind: 'script', service: 'web', fn: burst },
  budgets: { wallTimeMs: 120000 },
  assertions: [
    check('insert-burst-completes', 'flowCompletes', { flow: 'insert burst' }),
    check('no-render-loop', 'noRenderLoop', { flow: 'insert burst' }),
    check('no-wasted-renders', 'noWastedRenders', { flow: 'insert burst', maxPerStep: 50 }),
    check('engine-rss-bounded', 'processBounded', { service: 'engine', what: 'rssKb', max: 100000 }),
    check('engine-idle-after-workload', 'idleAfterWorkload', { service: 'engine', maxCpuPercent: 5 }),
  ],
};
