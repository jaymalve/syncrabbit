# Changesets

Use Changesets to declare package version changes in feature PRs.

```bash
npx @changesets/cli@2.29.7
```

Commit the generated markdown file in `.changeset/`. The `release-pr.yml` workflow consumes these files to generate the automated release PR.
