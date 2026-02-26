# SyncRabbit Deployment Checklist

## 1. Prerequisites

- [ ] npm account with `@syncrabbit` org created on [npmjs.com](https://www.npmjs.com/org/create)
- [ ] `NPM_TOKEN` secret added to GitHub repo settings (Settings → Secrets → Actions)
- [ ] Rust toolchain installed on CI (handled by the workflow)

## 2. Pre-publish cleanup

- [ ] Add `.gitignore` entries for engine binaries:
  ```
  packages/engine-darwin-arm64/bin/
  packages/engine-linux-x64-gnu/bin/
  ```
- [ ] Remove `test-app/` from the repo (or add to `.gitignore`)
- [ ] Verify all `package.json` versions are aligned at `0.1.0`
- [ ] Add `"license": "MIT"` to all package.json files
- [ ] Add `"repository"` field to each package.json pointing to your GitHub repo

## 3. Publish order (manual first time, then CI handles it)

The packages must be published in dependency order:

```bash
# Step 1: Build the Rust binary for your local platform (for testing)
cd infra && cargo build --release && cd ..

# Step 2: Build all TS packages
cd packages/engine-core && npm run build && cd ../..
cd packages/node-sdk && npm run build && cd ../..
cd packages/react-sdk && npm run build && cd ../..
cd packages/nextjs-sdk && npm run build && cd ../..
cd cli && npm run build && cd ..

# Step 3: Publish platform packages (empty for now — CI will fill binaries)
# These need placeholder binaries or publish after CI builds
cd packages/engine-darwin-arm64 && npm publish --access public && cd ../..
cd packages/engine-linux-x64-gnu && npm publish --access public && cd ../..

# Step 4: Publish in dependency order
cd packages/engine-core && npm publish --access public && cd ../..
cd packages/node-sdk && npm publish --access public && cd ../..
cd packages/react-sdk && npm publish --access public && cd ../..
cd packages/nextjs-sdk && npm publish --access public && cd ../..
cd cli && npm publish --access public && cd ..
```

## 4. CI-powered publish (recommended — use this after first manual publish)

Tag a release to trigger the workflow:

```bash
git tag v0.1.0
git push origin v0.1.0
```

This triggers `.github/workflows/build-engine.yml` which:
1. Cross-compiles the Rust binary for macOS ARM64 + Linux x64
2. Places binaries in the platform packages
3. Publishes all packages to npm in order

## 5. Verify the publish worked

From a completely fresh directory (outside your repo):

```bash
mkdir /tmp/syncrabbit-verify && cd /tmp/syncrabbit-verify
npm init -y
npm install @syncrabbit/nextjs
# Should install: nextjs → react + node → engine-core → engine-darwin-arm64 (on Mac)

# Verify binary exists
node -e "const { getEnginePath } = require('@syncrabbit/engine-core'); console.log(getEnginePath())"
```

## 6. End-user experience after publish

### Next.js user

```bash
npm install @syncrabbit/nextjs
npx syncrabbit init
```

Add `instrumentation.ts`:

```ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { registerSyncRabbit } = await import('@syncrabbit/nextjs/server');
    await registerSyncRabbit();
  }
}
```

Add `next.config.ts`:

```ts
const nextConfig = {
  serverExternalPackages: ["@syncrabbit/engine-core", "@syncrabbit/node", "@syncrabbit/nextjs"],
};
export default nextConfig;
```

Add provider + hooks. Done.

### Express + React user

```bash
npm install @syncrabbit/node    # backend
npm install @syncrabbit/react   # frontend
npx syncrabbit init
```

## 7. Documentation to write

- [ ] README.md for each package with install + usage
- [ ] "Getting Started" guide (5-minute quickstart)
- [ ] `next.config.ts` `serverExternalPackages` requirement (important — users will hit this)
- [ ] Troubleshooting: `wal_level = logical` requirement, `REPLICATION` privilege

## 8. Things to remember for future releases

- Bump version in **all** package.json files together (they must stay in sync)
- The CI workflow publishes everything on a `v*` tag push
- Platform packages only need republishing when the Rust code changes
- TS packages can be published independently if only JS code changed

## Package overview

| Package | Description |
|---|---|
| `@syncrabbit/engine-darwin-arm64` | Rust binary for macOS ARM64 |
| `@syncrabbit/engine-linux-x64-gnu` | Rust binary for Linux x64 |
| `@syncrabbit/engine-core` | Binary resolver (finds the right platform binary) |
| `@syncrabbit/node` | Engine manager (spawns/stops the Rust binary) |
| `@syncrabbit/react` | React hooks + provider (useTable, useWatch, useMutation) |
| `@syncrabbit/nextjs` | All-in-one for Next.js (bundles react + node) |
| `@syncrabbit/cli` | CLI (init, generate, dev, check) |
