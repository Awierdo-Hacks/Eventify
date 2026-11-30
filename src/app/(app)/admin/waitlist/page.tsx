import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/session';
import { getWaitlistEntries } from '@/features/waitlist/queries';
import { WaitlistDashboard } from '@/features/waitlist/waitlist-dashboard';

export const metadata: Metadata = { title: 'Wachtlijst' };

export default async function AdminWaitlistPage() {
  await requireAdmin();
  const entries = await getWaitlistEntries();
  return <WaitlistDashboard entries={entries} />;
}
