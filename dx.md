Question: Real-time for server backends?

The beauty of CDC is that syncrabbit watches the database itself, not your API. So the developer doesn't change their backend code at all.

Setup (one-time, regardless of framework)

# 1. Point syncrabbit at the same Postgres your app uses
syncrabbit init --database-url postgres://...
syncrabbit serve --database-url postgres://...

# 2. Add the SDK to your frontend
npm install @syncrabbit/react
That's it. SyncRabbit runs as a sidecar next to your app, watching the same database.

Express.js example

// --- Backend: ZERO changes needed ---
// routes/users.js (stays exactly as-is)
app.get("/api/users", async (req, res) => {
  const users = await pool.query("SELECT * FROM users WHERE org_id = $1", [req.orgId]);
  res.json(users.rows);
});

app.post("/api/users", async (req, res) => {
  const { name, email } = req.body;
  const user = await pool.query(
    "INSERT INTO users(name, email, org_id) VALUES($1, $2, $3) RETURNING *",
    [name, email, req.orgId]
  );
  res.json(user.rows[0]);
});

// --- Frontend: add 3 lines ---
// App.tsx
<SyncRabbitProvider url="ws://localhost:3001/ws">
  <App />
</SyncRabbitProvider>

// UserList.tsx
function UserList() {
  const [users, setUsers] = useState([]);

  const fetchUsers = () =>
    fetch("/api/users").then(r => r.json()).then(setUsers);

  useEffect(() => { fetchUsers(); }, []);

  // This one line makes it real-time
  useWatch("users", () => fetchUsers());

  return users.map(u => <div key={u.id}>{u.name}</div>);
}
Now when any client POSTs to /api/users, all other clients see the new user instantly — without polling, without WebSocket code in Express, without changing the API.

Next.js API route example

// --- Backend: ZERO changes needed ---
// app/api/orders/route.ts (stays exactly as-is)
export async function GET(req: NextRequest) {
  const orders = await prisma.order.findMany({
    where: { userId: req.auth.userId },
  });
  return NextResponse.json(orders);
}

export async function PATCH(req: NextRequest) {
  const { id, status } = await req.json();
  const order = await prisma.order.update({
    where: { id },
    data: { status },
  });
  return NextResponse.json(order);
}

// --- Frontend with React Query ---
// components/OrderList.tsx
"use client";

function OrderList() {
  const queryClient = useQueryClient();

  const { data: orders } = useReactQuery({
    queryKey: ["orders"],
    queryFn: () => fetch("/api/orders").then(r => r.json()),
  });

  // One line — any DB change invalidates the cache
  useWatch("orders", () => {
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  });

  return orders?.map(o => <OrderCard key={o.id} order={o} />);
}
Why this works

┌──────────────┐     writes     ┌──────────────┐     CDC      ┌──────────────┐
│  Express /   │ ──────────────>│   Postgres   │ ────────────>│ syncrabbit  │
│  Next.js API │                │              │  (WAL)       │   server     │
└──────────────┘                └──────────────┘              └──────┬───────┘
                                       ▲                            │ WebSocket
                                       │ reads                      ▼
                                ┌──────────────┐              ┌──────────────┐
                                │  Your API    │<─── refetch ─│   Browser    │
                                │  /api/users  │              │  useWatch()  │
                                └──────────────┘              └──────────────┘
Express/Next.js writes to Postgres (as usual)
Postgres WAL captures the change
SyncRabbit picks it up via CDC and pushes to subscribed clients
useWatch fires → client re-fetches from your API (with your auth, business logic, etc.)
The developer never writes WebSocket code on their backend. Their existing REST API stays untouched. SyncRabbit is purely additive — it just adds the "when to re-fetch" signal.