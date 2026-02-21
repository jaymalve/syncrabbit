# SyncRabbit Deployment Guide

This guide reflects the production contract:

- Project WS URL: `wss://<project-id>.syncrabbit.live`
- Control-plane admin origin: `https://api.syncrabbit.live/admin/...`

## Topology

| Component | Platform | Purpose |
|---|---|---|
| `dashboard` (Next.js) | Vercel | Auth, project CRUD, pipeline controls |
| `infra` orchestrator (Rust) | AWS Lightsail | CDC pipelines + WS fanout |
| Database | Supabase | Users/sessions/projects metadata |

---

## 1) DNS (Vercel DNS + wildcard A)

Create/retain these records:

1. `A  *.syncrabbit.live` -> `<LIGHTSAIL_STATIC_IP>`
2. `A  api.syncrabbit.live` -> `<LIGHTSAIL_STATIC_IP>`
3. Explicit overrides (keep on Vercel app hosting):
   - `app.syncrabbit.live`
   - `docs.syncrabbit.live`

Notes:
- Explicit records override wildcard records.
- `app` and `docs` must exist as explicit records so they do not resolve to orchestrator.

---

## 2) Lightsail Firewall

Open inbound ports:

- `22` (SSH, ideally restricted to your IP)
- `80` (HTTP)
- `443` (HTTPS)

---

## 3) Build and Run Orchestrator

```bash
cd /home/ec2-user/syncrabbit/infra
source ~/.cargo/env
cargo build --release -p syncrabbit-orchestrator
```

Generate secrets:

```bash
echo "SYNCRABBIT_ENCRYPTION_KEY=$(openssl rand -base64 32)"
echo "ADMIN_SECRET=$(openssl rand -hex 32)"
```

Create systemd service:

```bash
sudo tee /etc/systemd/system/syncrabbit-orchestrator.service > /dev/null <<'UNIT'
[Unit]
Description=SyncRabbit Orchestrator (CDC + WebSocket)
After=network.target

[Service]
Type=simple
User=ec2-user
WorkingDirectory=/home/ec2-user/syncrabbit/infra
Environment=ADMIN_SECRET=<ADMIN_SECRET>
Environment=SYNCRABBIT_ENCRYPTION_KEY=<ENCRYPTION_KEY>
Environment=BASE_DOMAIN=syncrabbit.live
Environment=WS_LISTEN=0.0.0.0:3001
Environment=ADMIN_LISTEN=127.0.0.1:3003
Environment=RUST_LOG=syncrabbit_orchestrator=info,syncrabbit_engine=info,syncrabbit_postgres=info
ExecStart=/home/ec2-user/syncrabbit/infra/target/release/syncrabbit-orchestrator
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
UNIT
```

Reload and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable syncrabbit-orchestrator
sudo systemctl restart syncrabbit-orchestrator
sudo systemctl status syncrabbit-orchestrator --no-pager -l
```

Health checks:

```bash
curl http://127.0.0.1:3001/health
curl -H "x-admin-secret: <ADMIN_SECRET>" http://127.0.0.1:3003/admin/health
```

---

## 4) Reverse Proxy + TLS (Caddy, on-demand certs)

This DNS model keeps records in Vercel, so wildcard DNS-01 is not assumed.
Use controlled on-demand TLS issuance for `*.syncrabbit.live`.

### 4.1 Install Caddy

```bash
sudo dnf install -y dnf-plugins-core
sudo dnf copr enable -y @caddy/caddy
sudo dnf install -y caddy
```

### 4.2 Caddyfile

```bash
sudo tee /etc/caddy/Caddyfile > /dev/null <<'CADDY'
{
    on_demand_tls {
        # Only allow certificates for subdomains under syncrabbit.live
        ask http://127.0.0.1:3003/allow-cert
    }
}

api.syncrabbit.live {
    reverse_proxy /admin/* 127.0.0.1:3003
    reverse_proxy /health 127.0.0.1:3001
}

*.syncrabbit.live {
    tls {
        on_demand
    }
    reverse_proxy 127.0.0.1:3001
}
CADDY
```

Important:
- The `ask` endpoint must only approve names matching `*.syncrabbit.live` and reject all others.
- Without `ask`, on-demand issuance is unsafe.
- The orchestrator admin server now exposes this endpoint at `http://127.0.0.1:3003/allow-cert`.

### 4.3 Validate and run

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl daemon-reload
sudo systemctl enable caddy
sudo systemctl restart caddy
sudo systemctl status caddy --no-pager -l
```

External checks:

```bash
curl https://api.syncrabbit.live/health
curl -H "x-admin-secret: <ADMIN_SECRET>" https://api.syncrabbit.live/admin/health
```

---

## 5) Vercel Environment Variables (`dashboard`)

Set:

- `ORCHESTRATOR_URL=https://api.syncrabbit.live`
- `BASE_DOMAIN=syncrabbit.live`
- `ADMIN_SECRET=<same as orchestrator>`
- `SYNCRABBIT_ENCRYPTION_KEY=<same as orchestrator>`
- `DATABASE_URL=<supabase url>`

Redeploy dashboard after env updates.

---

## 6) URL Contract Verification

Create a project via dashboard/API and verify:

- Returned URL shape is exactly `wss://<project-id>.syncrabbit.live`

Then test connection from SDK:

```ts
<SyncRabbitProvider url="wss://<project-id>.syncrabbit.live">
  <App />
</SyncRabbitProvider>
```

---

## 7) Operational Checks

1. Admin auth
- `POST https://api.syncrabbit.live/admin/pipelines/{id}/start` succeeds with valid secret
- same request fails with missing/invalid secret

2. WS routing
- `wss://project-a.syncrabbit.live` only receives project A events
- `api.syncrabbit.live`, `www.syncrabbit.live`, `app.syncrabbit.live`, and `docs.syncrabbit.live` are rejected as project IDs
- bare `syncrabbit.live` is rejected as a project host

3. Service logs

```bash
sudo journalctl -u syncrabbit-orchestrator -f
sudo journalctl -u caddy -f
```

4. TLS monitoring
- Monitor Caddy logs for issuance failures/rate limits for first 24-48h.
- If issuance pressure appears, migrate to DNS-01 wildcard cert strategy.

---

## Notes

- Path-style production URLs (`.../ws/<project-id>`) are deprecated.
- Local development path routing (`/ws/<project-id>`) remains available for local testing.
