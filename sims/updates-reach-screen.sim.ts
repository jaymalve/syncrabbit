// Another client completes every todo; useTable must show the updates.
import { check, engine, setup, web } from './world.ts';

export async function completeAll(ctx: any) {
  await ctx.browse([
    { navigate: '/', name: 'open the live todo list' },
    { expect: { text: 'Connected — 200 todos' }, timeoutMs: 15000, name: 'rows load' },
    { click: '#complete', name: 'another client completes all 200 todos' },
    { waitFor: { text: '200 done' }, timeoutMs: 15000, name: 'every update reaches the screen' },
  ], { name: 'updates' });
}

export default {
  name: 'syncrabbit-updates-reach-screen',
  title: 'Updates from another client reach the screen',
  description: 'useTable matches CDC updates to rows. With default replica identity the engine sends old_key: null; with FULL, timestamps are formatted differently from a Node API.',
  kind: 'bug',
  setup: setup(200),
  browser: { profile: 'phone-4g' },
  services: [engine, web],
  workload: { kind: 'script', service: 'web', fn: completeAll },
  budgets: { wallTimeMs: 120000 },
  assertions: [check('updates-completes', 'flowCompletes', { flow: 'updates' })],
};
