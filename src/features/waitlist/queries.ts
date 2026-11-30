import 'server-only';
import { db } from '@/lib/db';
import type { WaitlistBackupView, WaitlistEntryView } from '@/features/waitlist/constants';

/** All waitlist entries, newest first, ready to send to the browser. */
export async function getWaitlistEntries(): Promise<WaitlistEntryView[]> {
  const rows = await db.waitlistEntry.findMany({ orderBy: { created_at: 'desc' } });
  return rows.map((row) => ({
    id: row.id,
    type: row.type === 'PROVIDER' ? 'PROVIDER' : 'CUSTOMER',
    name: row.name,
    email: row.email,
    phone: row.phone,
    company_name: row.company_name,
    city: row.city,
    website: row.website,
    categories: row.categories,
    message: row.message,
    status: row.status as WaitlistEntryView['status'],
    admin_notes: row.admin_notes,
    source: row.source,
    earlybird: row.earlybird,
    earlybird_position: row.earlybird_position,
    earlybird_code: row.earlybird_code,
    consent_at: row.consent_at?.toISOString() ?? null,
    created_at: row.created_at.toISOString(),
  }));
}

/** The most recent backups (metadata only). */
export async function getWaitlistBackups(take = 10): Promise<WaitlistBackupView[]> {
  const rows = await db.waitlistBackup.findMany({
    orderBy: { created_at: 'desc' },
    take,
    select: { id: true, created_at: true, entry_count: true, offsite_path: true },
  });
  return rows.map((row) => ({
    id: row.id,
    created_at: row.created_at.toISOString(),
    entry_count: row.entry_count,
    offsite: Boolean(row.offsite_path),
  }));
}
