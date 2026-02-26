# SyncRabbit Release & Publish Runbook

## 1. One-time setup

- [ ] npm org has Trusted Publisher configured for this repository/workflow.
- [ ] GitHub Actions permissions allow `id-token: write` on publish jobs.
- [ ] `main` is the release base branch.

## 2. Normal release flow (Changesets)

1. Add a changeset in feature PRs:

```bash
npx @changesets/cli@2.29.7
```

2. Merge feature PRs into `main`.
3. `.github/workflows/release-pr.yml` opens/updates release PR:
   - Title: `chore(release): version packages`
   - Includes version bumps + changelog updates.
4. Merge that release PR.
5. `release-pr.yml` tags the merge commit as `v<version>`.
6. `.github/workflows/publish.yml` runs on that tag:
   - Builds Rust binaries (macOS ARM64, Linux x64 GNU).
   - Verifies artifacts are executable.
   - Runs `npm ci --force`, build, and typecheck gates.
   - Publishes changed packages only via `changeset publish`.

## 3. Emergency/manual rerun

- Use `workflow_dispatch` on `publish.yml`.
- This does not force version changes; it only publishes versions not yet on npm.

## 4. Rollback procedure

1. If publish fails before any package is published:
   - Fix issue, rerun `publish.yml`.
2. If partially published:
   - Do not unpublish stable versions.
   - Ship a follow-up patch release via a new changeset.
3. If tag was created incorrectly:
   - Create a new corrective changeset and publish a higher version.

## 5. Verify a release

```bash
mkdir /tmp/syncrabbit-verify && cd /tmp/syncrabbit-verify
npm init -y
npm install @syncrabbit/nextjs
node -e "const { getEnginePath } = require('@syncrabbit/engine-core'); console.log(getEnginePath())"
```
