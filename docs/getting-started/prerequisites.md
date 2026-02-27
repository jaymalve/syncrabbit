# Prerequisites

SyncRabbit requires PostgreSQL with logical replication enabled.

## PostgreSQL Requirements

- **Version**: PostgreSQL 10 or higher
- **WAL Level**: Must be set to `logical`
- **Permissions**: User must have `REPLICATION` privilege

### Check Your Setup

```sql
SHOW wal_level;
-- Should return: logical
```

If it returns `replica` or `minimal`, you need to enable logical replication.

## Cloud Provider Setup

### Supabase

Logical replication is enabled by default. No changes needed.

### Neon

Enable logical replication in your project dashboard under **Settings → Replication**.

### AWS RDS

1. Create a parameter group with `rds.logical_replication = 1`
2. Apply the parameter group to your instance
3. Reboot the instance

### Self-Hosted PostgreSQL

Edit `postgresql.conf`:

```conf
wal_level = logical
```

Then restart PostgreSQL.

## Database Initialization

Once your database is ready, run the init command to create the replication slot and publication:

```bash
npx syncrabbit init
```

This creates:
- A replication slot named `syncrabbit_slot`
- A publication named `syncrabbit_pub` for all tables

You only need to run this once per database.
