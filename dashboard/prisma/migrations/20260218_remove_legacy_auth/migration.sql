BEGIN;

DROP TABLE IF EXISTS "sessions";
ALTER TABLE "users" DROP COLUMN IF EXISTS "password_hash";
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "clerk_user_id" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "users_clerk_user_id_key" ON "users"("clerk_user_id");

COMMIT;
