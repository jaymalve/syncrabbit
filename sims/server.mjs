import http from 'node:http'; import fs from 'node:fs'; import pg from 'pg';
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const N = Number(process.env.BURST ?? 300);
const html = '<!doctype html><html><body><div id="root"></div><script src="/app.js"></script></body></html>';
http.createServer(async (req, res) => {
  const send = (c, b, t = 'application/json') => { res.writeHead(c, { 'content-type': t }); res.end(b); };
  if (req.url === '/health') return send(200, 'ok', 'text/plain');
  if (req.url === '/app.js') return send(200, fs.readFileSync('dist/app.js'), 'text/javascript');
  if (req.url === '/api/todos') return send(200, JSON.stringify((await db.query('select * from todos order by id')).rows));
  if (req.url === '/api/count') return send(200, String((await db.query('select count(*)::int n from todos')).rows[0].n));
  if (req.url === '/api/trickle') { (async () => { for (let i = 0; i < 200; i++) { await db.query('insert into todos(title) values($1)', [`trickle ${i}`]); await new Promise((r) => setTimeout(r, 10)); } })(); return send(200, '{}'); }
  if (req.url === '/api/burst') { for (let i = 0; i < N; i++) await db.query('insert into todos(title) values($1)', [`burst ${i}`]); return send(200, '{}'); }
  if (req.url === '/api/complete-all') { const { rows } = await db.query('select id from todos order by id'); for (const r of rows) await db.query('update todos set completed=true where id=$1', [r.id]); return send(200, '{}'); }
  send(200, html, 'text/html');
}).listen(Number(process.env.PORT ?? 8600), '127.0.0.1');
