# SyncRabbit Deployment Guide

Split deployment across three platforms:

| Component | Platform | What it does |
|---|---|---|
| **Dashboard + API** (Next.js) | Vercel | User-facing dashboard, auth, project CRUD, pipeline management (replaces `packages/cloud` Express app with Next.js API routes) |
| **syncrabbit-orchestrator** (Rust) | AWS Lightsail | Long-running CDC engine + WebSocket server |
| **Database** | Supabase Cloud | PostgreSQL for syncrabbit's own data (users, sessions, projects) |

## Multi-Repo Materialization

The source tree includes a split helper that creates the deployment-oriented repositories:

```bash
chmod +x scripts/materialize-repos.sh
./scripts/materialize-repos.sh
```

Details and options are documented in `docs/repo-topology.md`.

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│                                                                      │
│  Vercel (Next.js)                                                    │
│  ┌────────────────────────────────────────┐                          │
│  │  Dashboard UI (React)                  │                          │
│  │  /api/auth/*     → auth routes         │──── Prisma ────▶ Supabase Cloud
│  │  /api/projects/* → project CRUD        │                  (PostgreSQL)
│  │  /api/projects/:id/start → start CDC   │                          │
│  └──────────────┬─────────────────────────┘                          │
│                 │                                                     │
│                 │  POST /admin/pipelines/{id}/start                   │
│                 │  Header: x-admin-secret                             │
│                 ▼                                                     │
│  ┌────────────────────────────────────────┐                          │
│  │  AWS Lightsail                         │                          │
│  │                                        │                          │
│  │  Nginx (:443/:80)                      │                          │
│  │    ├── /ws/*  ──▶ orchestrator (:3001) │◀── wss:// ── Users' SDK  │
│  │    └── /admin/* ──▶ orchestrator (:3003)│                         │
│  │                                        │                          │
│  │  syncrabbit-orchestrator (Rust binary)     │                          │
│  │    ├── :3001 WebSocket server (public) │                          │
│  │    └── :3003 Admin API (public, authed)│                          │
│  └────────────────────────────────────────┘                          │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Part 1: Supabase Cloud Setup

### 1.1 Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Pick a region close to your Lightsail instance
3. Save the **database password** — you'll need it

### 1.2 Get Your Connection String

Go to **Project Settings → Database → Connection string → URI** and copy it. It looks like:

```
postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres
```

Use the **Session mode** (port 5432) connection string for Prisma migrations, and **Transaction mode** (port 6543) for the app runtime if using connection pooling.

### 1.3 Run Prisma Migrations

From your local machine:

```bash
cd packages/cloud

# Set the Supabase connection string
export DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres"

# Generate Prisma client
npx prisma generate

# Push schema to create tables (users, sessions, projects)
npx prisma db push
```

Verify in Supabase Dashboard → **Table Editor** that `users`, `sessions`, and `projects` tables exist.

---

## Part 2: AWS Lightsail (syncrabbit-orchestrator only)

Lightsail runs just the Rust orchestrator binary. No Node.js, no Docker, no database.

### 2.1 Create a Lightsail Instance

- **Plan:** 1 GB RAM is sufficient (no DB, no Node.js — just the Rust binary)
  - Use 2 GB if you want to compile on the server; otherwise build locally and `scp` the binary
- **OS:** Ubuntu 22.04 LTS
- Attach a **static IP**

### 2.2 SSH In & Install Dependencies

```bash
ssh -i your-key.pem ubuntu@<LIGHTSAIL_IP>

# System packages
sudo apt update && sudo apt upgrade -y
sudo apt install -y build-essential pkg-config libssl-dev git curl nginx

# Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source ~/.cargo/env
```

If compiling on a 1 GB instance, add swap first:
```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### 2.3 Clone & Build

```bash
git clone <YOUR_REPO_URL> ~/syncrabbit
cd ~/syncrabbit
cargo build --release -p syncrabbit-orchestrator
```

Binary lands at `~/syncrabbit/target/release/syncrabbit-orchestrator`.

**Alternative: Build locally and upload**
```bash
# On your local machine (if Linux x86_64 target matches Lightsail)
cargo build --release -p syncrabbit-orchestrator
scp -i your-key.pem target/release/syncrabbit-orchestrator ubuntu@<LIGHTSAIL_IP>:~/syncrabbit-orchestrator
```

### 2.4 Generate Secrets

```bash
# AES-256-GCM encryption key (shared between Vercel app + orchestrator)
ENCRYPTION_KEY=$(openssl rand -base64 32)
echo "SYNCRABBIT_ENCRYPTION_KEY=$ENCRYPTION_KEY"

# Admin secret (Vercel API routes → orchestrator auth)
ADMIN_SECRET=$(openssl rand -hex 32)
echo "ADMIN_SECRET=$ADMIN_SECRET"
```

**Save both values** — you'll need them for both Lightsail and Vercel.

### 2.5 Create Systemd Service

```bash
sudo tee /etc/systemd/system/syncrabbit-orchestrator.service > /dev/null <<'EOF'
[Unit]
Description=SyncRabbit Orchestrator (CDC + WebSocket)
After=network.target

[Service]
Type=simple
User=ubuntu
Environment=ADMIN_SECRET=<ADMIN_SECRET>
Environment=SYNCRABBIT_ENCRYPTION_KEY=<ENCRYPTION_KEY>
Environment=BASE_DOMAIN=localhost
Environment=WS_LISTEN=0.0.0.0:3001
Environment=ADMIN_LISTEN=0.0.0.0:3003
Environment=RUST_LOG=syncrabbit_orchestrator=info,syncrabbit_engine=info,syncrabbit_postgres=info
ExecStart=/home/ubuntu/syncrabbit/target/release/syncrabbit-orchestrator
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
```

Replace `<ADMIN_SECRET>` and `<ENCRYPTION_KEY>` with your actual values.

> **Note:** `ADMIN_LISTEN` is set to `0.0.0.0:3003` (not `127.0.0.1`) because Vercel's serverless functions need to reach it over the internet. It's protected by the `x-admin-secret` header.

```bash
sudo systemctl daemon-reload
sudo systemctl enable syncrabbit-orchestrator
sudo systemctl start syncrabbit-orchestrator
```

Verify:
```bash
sudo systemctl status syncrabbit-orchestrator
curl http://localhost:3001/health    # → "ok"
curl -H "x-admin-secret: <ADMIN_SECRET>" http://localhost:3003/admin/health
# → {"status":"ok","pipeline_count":0}
```

### 2.6 Set Up Nginx

```bash
sudo tee /etc/nginx/sites-available/syncrabbit > /dev/null <<'NGINX'
server {
    listen 80;
    server_name <LIGHTSAIL_IP>;

    # WebSocket endpoint (path-based: /ws/<project_id>)
    location /ws/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }

    # Admin API (called by Vercel API routes)
    location /admin/ {
        proxy_pass http://127.0.0.1:3003;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # Health check
    location = /health {
        proxy_pass http://127.0.0.1:3001;
    }
}
NGINX
```

Replace `<LIGHTSAIL_IP>` with your actual IP.

```bash
sudo ln -sf /etc/nginx/sites-available/syncrabbit /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl restart nginx
```

### 2.7 Lightsail Firewall

In **Lightsail Console → Networking → IPv4 Firewall**, open:

| Rule | Port | Notes |
|---|---|---|
| SSH | 22 | Already open |
| HTTP | 80 | Nginx (WebSocket + Admin API) |
| HTTPS | 443 | For later when you add SSL |

---

## Part 3: Vercel (Next.js Dashboard + API)

You'll convert the `packages/cloud` Express API into Next.js API routes and add a dashboard UI.

### 3.1 Project Structure

Create a new Next.js app (or add to an existing one):

```
apps/dashboard/              (or wherever your Next.js app lives)
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Dashboard UI
│   │   ├── api/
│   │   │   ├── auth/
│   │   │   │   ├── register/route.ts   # POST /api/auth/register
│   │   │   │   └── login/route.ts      # POST /api/auth/login
│   │   │   └── projects/
│   │   │       ├── route.ts            # GET, POST /api/projects
│   │   │       └── [id]/
│   │   │           ├── route.ts        # GET, DELETE /api/projects/:id
│   │   │           ├── init/route.ts   # POST /api/projects/:id/init
│   │   │           ├── start/route.ts  # POST /api/projects/:id/start
│   │   │           ├── stop/route.ts   # POST /api/projects/:id/stop
│   │   │           └── status/route.ts # GET /api/projects/:id/status
│   ├── lib/
│   │   ├── db.ts                       # Prisma client (reuse from packages/cloud/src/db.ts)
│   │   ├── crypto.ts                   # Reuse from packages/cloud/src/crypto.ts
│   │   ├── pipeline.ts                 # Reuse from packages/cloud/src/pipeline.ts
│   │   └── auth.ts                     # Reuse from packages/cloud/src/middleware/auth.ts
├── prisma/
│   └── schema.prisma                   # Same schema as packages/cloud/prisma/schema.prisma
└── package.json
```

### 3.2 Key Change: pipeline.ts

The `ORCHESTRATOR_URL` now points to your Lightsail public IP instead of localhost:

```typescript
// lib/pipeline.ts
const ORCHESTRATOR_URL = process.env.ORCHESTRATOR_URL!;
// e.g. "http://<LIGHTSAIL_IP>" or "https://orchestrator.yourdomain.com"

const ADMIN_SECRET = process.env.ADMIN_SECRET!;
```

The rest of the logic (`startPipeline`, `stopPipeline`, `isPipelineRunning`) stays identical — it just calls the orchestrator's admin API over the internet instead of localhost.

### 3.3 Vercel Environment Variables

In **Vercel Dashboard → Project Settings → Environment Variables**, add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `postgresql://postgres.[REF]:[PASS]@aws-0-[REGION].pooler.supabase.com:6543/postgres` |
| `SYNCRABBIT_ENCRYPTION_KEY` | Same base64 key from Step 2.4 |
| `ADMIN_SECRET` | Same secret from Step 2.4 |
| `ORCHESTRATOR_URL` | `http://<LIGHTSAIL_IP>` (or `https://` once you add SSL) |

### 3.4 Deploy

```bash
# From your Next.js app directory
vercel deploy --prod
```

Or connect the repo to Vercel for automatic deploys on push.

---

## Part 4: Verify End-to-End

### Register a user
```bash
curl -X POST https://<YOUR_VERCEL_URL>/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"testpassword123"}'
# → {"user_id":"...","token":"..."}
```

### Create a project
```bash
curl -X POST https://<YOUR_VERCEL_URL>/api/projects \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"my-app","database_url":"postgres://user:pass@their-db:5432/db"}'
# → {"project_id":"abc1234567","url":"ws://<LIGHTSAIL_IP>/ws/abc1234567"}
```

### Init the user's database
```bash
curl -X POST https://<YOUR_VERCEL_URL>/api/projects/abc1234567/init \
  -H "Authorization: Bearer <TOKEN>"
# → {"ok":true,"checks":[...]}
```

### Start the CDC pipeline
```bash
curl -X POST https://<YOUR_VERCEL_URL>/api/projects/abc1234567/start \
  -H "Authorization: Bearer <TOKEN>"
# → {"ok":true}
```

### Connect with the SDK
```typescript
import { SyncRabbitProvider } from "@syncrabbit/react";

// Path-based routing (no domain yet)
<SyncRabbitProvider url="ws://<LIGHTSAIL_IP>/ws/abc1234567">
  <App />
</SyncRabbitProvider>
```

---

## Part 5: Adding a Domain

When you have a domain (e.g. `syncrabbit.io`):

### 5.1 DNS Records

```
syncrabbit.io         →  CNAME  →  cname.vercel-dns.com  (Vercel)
api.syncrabbit.io     →  CNAME  →  cname.vercel-dns.com  (Vercel, if same app)
ws.syncrabbit.io      →  A      →  <LIGHTSAIL_IP>        (WebSocket server)
*.ws.syncrabbit.io    →  A      →  <LIGHTSAIL_IP>        (per-project subdomains)
```

Or simpler — use a single subdomain for all WebSocket traffic:
```
ws.syncrabbit.io      →  A  →  <LIGHTSAIL_IP>
```

### 5.2 Update Lightsail Nginx

```nginx
server {
    listen 80;
    server_name ws.syncrabbit.io;

    # WebSocket (path-based: /ws/<project_id>)
    location /ws/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_read_timeout 86400;
        proxy_send_timeout 86400;
    }

    # Admin API (called by Vercel)
    location /admin/ {
        proxy_pass http://127.0.0.1:3003;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location = /health {
        proxy_pass http://127.0.0.1:3001;
    }
}
```

### 5.3 SSL on Lightsail

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d ws.syncrabbit.io
```

### 5.4 Update Vercel Environment Variables

```
ORCHESTRATOR_URL=https://ws.syncrabbit.io
```

### 5.5 SDK Connection

```typescript
<SyncRabbitProvider url="wss://ws.syncrabbit.io/ws/abc1234567">
  <App />
</SyncRabbitProvider>
```

---

## Environment Variables Reference

### Lightsail (syncrabbit-orchestrator)

| Variable | Default | Description |
|---|---|---|
| `ADMIN_SECRET` | (required) | Shared secret for Vercel → orchestrator auth |
| `SYNCRABBIT_ENCRYPTION_KEY` | (required) | Base64 32-byte AES-256-GCM key |
| `BASE_DOMAIN` | `syncrabbit.io` | Domain for subdomain-based routing (used if doing wildcard subdomains) |
| `WS_LISTEN` | `0.0.0.0:3001` | WebSocket server bind address |
| `ADMIN_LISTEN` | `0.0.0.0:3003` | Admin API bind address |
| `RUST_LOG` | (info) | Log level filter |

### Vercel (Next.js)

| Variable | Value |
|---|---|
| `DATABASE_URL` | Supabase Postgres connection string |
| `SYNCRABBIT_ENCRYPTION_KEY` | Same key as orchestrator |
| `ADMIN_SECRET` | Same secret as orchestrator |
| `ORCHESTRATOR_URL` | `https://ws.syncrabbit.io` or `http://<LIGHTSAIL_IP>` |

---

## Updating / Redeploying

### Orchestrator (Lightsail)
```bash
cd ~/syncrabbit && git pull
cargo build --release -p syncrabbit-orchestrator
sudo systemctl restart syncrabbit-orchestrator
```

### Dashboard + API (Vercel)
Automatic on `git push` if connected to Vercel. Otherwise:
```bash
vercel deploy --prod
```

### Database migrations
```bash
cd packages/cloud   # or wherever your prisma schema lives
npx prisma db push  # or npx prisma migrate deploy
```

---

## Monitoring & Logs

### Lightsail
```bash
sudo journalctl -u syncrabbit-orchestrator -f
curl -H "x-admin-secret: <SECRET>" http://localhost:3003/admin/health
```

### Vercel
Check **Vercel Dashboard → Deployments → Function Logs**

### Supabase
Check **Supabase Dashboard → Logs**

---

## Troubleshooting

| Issue | Fix |
|---|---|
| Vercel API routes can't reach orchestrator | Check Lightsail firewall has port 80/443 open, and `ORCHESTRATOR_URL` env var is correct |
| `cargo build` runs out of memory | Add swap, or build locally and `scp` the binary |
| Orchestrator can't decrypt DB URLs | Ensure `SYNCRABBIT_ENCRYPTION_KEY` is identical on both Vercel and Lightsail |
| WebSocket connects but no CDC events | Check user's Postgres has `wal_level=logical` and pipeline was started |
| Prisma migrate fails | Verify `DATABASE_URL` points to Supabase (use port 5432 Session mode for migrations) |
| Admin API returns 401 | Ensure `ADMIN_SECRET` matches between Vercel env vars and Lightsail systemd service |
