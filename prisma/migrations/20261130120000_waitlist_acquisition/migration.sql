-- Wachtlijst klaar voor acquisitie van dienstverleners. Additive and idempotent.

ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "company_name" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "website" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'NEW';
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "admin_notes" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "source" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Normalise e-mail addresses so repeat sign-ups are recognised.
UPDATE "waitlist_entries" SET "email" = LOWER(TRIM("email")) WHERE "email" <> LOWER(TRIM("email"));

CREATE INDEX IF NOT EXISTS "waitlist_entries_email_idx" ON "waitlist_entries"("email");
CREATE INDEX IF NOT EXISTS "waitlist_entries_status_idx" ON "waitlist_entries"("status");
CREATE INDEX IF NOT EXISTS "waitlist_entries_created_at_idx" ON "waitlist_entries"("created_at");
