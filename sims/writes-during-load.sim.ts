// Another client writes while the page loads; the list must end up matching the database.
import { check, engine, setup, web } from './world.ts';

export async function writeWhileLoading(ctx: any) {
  await ctx.request({ method: 'POST', path: '/api/trickle' });
  await ctx.browse([
    { navigate: '/', name: 'open the list while another client is writing' },
    { waitFor: { text: 'Connected' }, name: 'list loads' },
    { waitFor: { text: 'trickle 199' }, timeoutMs: 15000, name: 'writer finishes' },
    { matches: '#n', path: '/api/count', name: 'page matches the database' },
  ], { name: 'writes during load' });
}

export default {
  name: 'syncrabbit-writes-during-load',
  title: 'Rows written while useTable loads',
  description: 'The initial fetch and the subscription race: changes that land while the fetch is in flight are overwritten or duplicated.',
  kind: 'bug',
  setup: setup(50),
  browser: { profile: 'phone-4g' },
  services: [engine, web],
  workload: { kind: 'script', service: 'web', fn: writeWhileLoading },
  budgets: { wallTimeMs: 120000 },
  assertions: [check('writes-during-load-completes', 'flowCompletes', { flow: 'writes during load' })],
};
