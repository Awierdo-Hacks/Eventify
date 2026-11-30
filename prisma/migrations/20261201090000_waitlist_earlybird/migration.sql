-- Earlybird / founding partners + daily backups of the waitlist. Additive and idempotent.

ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "earlybird" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "earlybird_position" INTEGER;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "earlybird_code" TEXT;
ALTER TABLE "waitlist_entries" ADD COLUMN IF NOT EXISTS "consent_at" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "waitlist_entries_earlybird_position_key" ON "waitlist_entries"("earlybird_position");
CREATE UNIQUE INDEX IF NOT EXISTS "waitlist_entries_earlybird_code_key" ON "waitlist_entries"("earlybird_code");

-- Database-level guarantees on top of the application logic.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'waitlist_entries_earlybird_check') THEN
    ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_earlybird_check" CHECK (
      ("earlybird" = false AND "earlybird_position" IS NULL AND "earlybird_code" IS NULL)
      OR ("earlybird" = true AND "earlybird_position" BETWEEN 1 AND 100 AND "earlybird_code" ~ '^[0-9]{6}$')
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "waitlist_issued_codes" (
    "code" TEXT NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "waitlist_issued_codes_pkey" PRIMARY KEY ("code")
);

CREATE TABLE IF NOT EXISTS "waitlist_backups" (
    "id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entry_count" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "offsite_path" TEXT,
    CONSTRAINT "waitlist_backups_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "waitlist_backups_created_at_idx" ON "waitlist_backups"("created_at");
