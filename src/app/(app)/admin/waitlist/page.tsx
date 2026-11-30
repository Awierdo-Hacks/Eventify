import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/session';
import { getWaitlistBackups, getWaitlistEntries } from '@/features/waitlist/queries';
import { WaitlistDashboard } from '@/features/waitlist/waitlist-dashboard';

export const metadata: Metadata = { title: 'Wachtlijst' };

export default async function AdminWaitlistPage() {
  await requireAdmin();
  const [entries, backups] = await Promise.all([getWaitlistEntries(), getWaitlistBackups()]);
  return <WaitlistDashboard entries={entries} backups={backups} />;
}
