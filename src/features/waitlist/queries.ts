import 'server-only';
import { db } from '@/lib/db';
import type { WaitlistEntryView } from '@/features/waitlist/constants';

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
    created_at: row.created_at.toISOString(),
  }));
}
