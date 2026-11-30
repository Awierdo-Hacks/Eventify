import 'server-only';
import { db } from '@/lib/db';
import { env } from '@/lib/env';

/** Snapshots are kept this long. */
const RETENTION_DAYS = 90;
/** The automatic run skips when a snapshot is younger than this. */
const MIN_INTERVAL_HOURS = 20;

export interface BackupResult {
  created: boolean;
  id?: string;
  entryCount?: number;
  offsitePath?: string | null;
  reason?: string;
}

/**
 * Saves a full copy of the waitlist table:
 * 1. in the database (table waitlist_backups), downloadable from the overview;
 * 2. off-site as a private file in Vercel Blob, when BLOB_READ_WRITE_TOKEN is set.
 *
 * Snapshots older than 90 days are removed. Unless `force` is set, nothing
 * happens when the last snapshot is less than 20 hours old, so calling this
 * repeatedly is harmless.
 */
export async function backupWaitlist({ force = false } = {}): Promise<BackupResult> {
  if (!force) {
    const recent = await db.waitlistBackup.findFirst({
      where: { created_at: { gte: new Date(Date.now() - MIN_INTERVAL_HOURS * 3_600_000) } },
      select: { id: true },
    });
    if (recent) return { created: false, reason: 'Er is al een recente back-up.' };
  }

  const entries = await db.waitlistEntry.findMany({ orderBy: { created_at: 'asc' } });
  const data = JSON.parse(JSON.stringify(entries));
  const now = new Date();

  let offsitePath: string | null = null;
  if (env.blobToken) {
    try {
      const { put } = await import('@vercel/blob');
      const blob = await put(
        `backups/waitlist/waitlist-${now.toISOString().slice(0, 10)}.json`,
        JSON.stringify({ created_at: now.toISOString(), entries: data }),
        {
          access: 'private',
          addRandomSuffix: true,
          contentType: 'application/json',
          token: env.blobToken,
        }
      );
      offsitePath = blob.pathname;
    } catch (error) {
      // Never fall back to a public file: the list holds personal data.
      console.error('[waitlist-backup] off-site copy failed', error);
    }
  }

  const backup = await db.waitlistBackup.create({
    data: { entry_count: entries.length, data, offsite_path: offsitePath, created_at: now },
    select: { id: true },
  });

  await db.waitlistBackup.deleteMany({
    where: { created_at: { lt: new Date(Date.now() - RETENTION_DAYS * 86_400_000) } },
  });

  return { created: true, id: backup.id, entryCount: entries.length, offsitePath };
}
