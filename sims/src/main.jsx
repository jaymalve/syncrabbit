import { createRoot } from 'react-dom/client';
import { SyncRabbitProvider, useTable } from '../../packages/react-sdk/src/index.ts';

function Home() {
  const { data: todos, loading, error } = useTable('todos', {
    initialFetch: async () => { const r = await fetch('/api/todos'); if (!r.ok) throw new Error('fetch'); return r.json(); },
  });
  return (
    <div style={{ padding: 40, fontFamily: 'monospace', maxWidth: 600, margin: '0 auto' }}>
      <h1>SyncRabbit Live Test</h1>
      <p id="status">{loading ? 'Connecting...' : `Connected — ${todos.length} todos`}</p>
      <span id="n" hidden>{loading ? "" : todos.length}</span>
      <p id="done">{todos.filter((t) => t.completed).length} done</p>
      <button id="verify" onClick={async () => { const n = await (await fetch('/api/count')).json(); document.getElementById('db').textContent = `db has ${n} todos, page shows ${todos.length}`; }}>verify</button><p id="db"></p>
      <button id="trickle" onClick={() => fetch('/api/trickle', { method: 'POST' })}>start trickle</button>
      <button id="burst" onClick={() => fetch('/api/burst', { method: 'POST' })}>external insert burst</button>
      <button id="complete" onClick={() => fetch('/api/complete-all', { method: 'POST' })}>external complete-all</button>
      {error && <p style={{ color: 'red' }}>Error: {error.message}</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {todos.map((todo) => (
          <div key={todo.id} style={{ padding: 12, border: '1px solid #ddd', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ textDecoration: todo.completed ? 'line-through' : 'none' }}>{todo.title}</span>
            <span className="state">{todo.completed ? 'done' : 'pending'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<SyncRabbitProvider url="ws://127.0.0.1:4500/ws"><Home /></SyncRabbitProvider>);
