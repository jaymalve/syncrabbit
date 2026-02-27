# One-time local bootstrap publish script

Run this from repo root on macOS (Apple Silicon) to publish first versions before switching fully to CI/OIDC.

```bash
#!/usr/bin/env bash
set -euo pipefail

# ---- preflight ----
npm whoami >/dev/null
echo "npm user: $(npm whoami)"

# install deps for workspace (includes cross-platform packages)
npm ci --force

# ---- build engine binaries ----
# 1) macOS ARM64
(
  cd infra
  cargo build --release --target aarch64-apple-darwin -p syncrabbit-server
)

# 2) Linux x64 GNU via amd64 Docker container
docker run --rm --platform linux/amd64 \
  -v "$(pwd)":/work \
  -w /work/infra \
  rust:1-bookworm \
  bash -c "rustup target add x86_64-unknown-linux-gnu && cargo build --release --target x86_64-unknown-linux-gnu -p syncrabbit-server"

# ---- copy binaries into npm platform packages ----
mkdir -p packages/engine-darwin-arm64/bin packages/engine-linux-x64-gnu/bin
cp infra/target/aarch64-apple-darwin/release/syncrabbit-engine packages/engine-darwin-arm64/bin/syncrabbit-engine
cp infra/target/x86_64-unknown-linux-gnu/release/syncrabbit-engine packages/engine-linux-x64-gnu/bin/syncrabbit-engine
chmod +x packages/engine-darwin-arm64/bin/syncrabbit-engine
chmod +x packages/engine-linux-x64-gnu/bin/syncrabbit-engine
test -x packages/engine-darwin-arm64/bin/syncrabbit-engine
test -x packages/engine-linux-x64-gnu/bin/syncrabbit-engine

# ---- build TS packages ----
npm run build:packages

# ---- publish in dependency order ----
(
  cd packages/engine-darwin-arm64 && npm publish --access public
  cd ../engine-linux-x64-gnu && npm publish --access public
  cd ../engine-core && npm publish --access public
  cd ../node-sdk && npm publish --access public
  cd ../react-sdk && npm publish --access public
  cd ../nextjs-sdk && npm publish --access public
  cd ../../cli && npm publish --access public
)

echo "Bootstrap publish complete."
```

After this bootstrap succeeds:
1. Configure npm Trusted Publishing for each package.
2. Remove any temporary token-based auth and use CI/OIDC-only publishing.
