---
"@syncrabbit/react": patch
---

useTable now applies updates and deletes by primary key (new `key` option, default "id") and no longer loses changes written while the initial fetch loads.
