-- Wachtlijst: tabel aanmaken (bestond nog niet in de migraties) en uitbreiden
-- voor acquisitie van dienstverleners. Idempotent geschreven zodat het ook werkt
-- op databases waar de tabel al via `prisma db push` werd aangemaakt.

CREATE TABLE IF NOT EXISTS "waitlist_entries" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "categories" TEXT[],
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "company_name" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "website" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'NEW';
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "admin_notes" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "source" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "marketing_consent" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- E-mailadressen normaliseren zodat dubbele inschrijvingen herkend worden
UPDATE "waitlist_entries" SET "email" = LOWER(TRIM("email")) WHERE "email" <> LOWER(TRIM("email"));

CREATE INDEX IF NOT EXISTS "waitlist_entries_email_idx" ON "waitlist_entries"("email");
CREATE INDEX IF NOT EXISTS "waitlist_entries_type_idx" ON "waitlist_entries"("type");
CREATE INDEX IF NOT EXISTS "waitlist_entries_status_idx" ON "waitlist_entries"("status");
CREATE INDEX IF NOT EXISTS "waitlist_entries_created_at_idx" ON "waitlist_entries"("created_at");
