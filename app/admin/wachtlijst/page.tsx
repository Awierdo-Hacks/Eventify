import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import { isWaitlistAdmin } from '@/lib/waitlistAdmin';
import type { WaitlistEntryDTO } from '@/lib/waitlist';
import { WaitlistAdminLogin } from './WaitlistAdminLogin';
import { WaitlistAdminDashboard } from './WaitlistAdminDashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Wachtlijst beheer',
  robots: { index: false, follow: false },
};

export default async function WaitlistAdminPage() {
  if (!(await isWaitlistAdmin())) {
    return <WaitlistAdminLogin />;
  }

  const rows = await prisma.waitlistEntry.findMany({ orderBy: { created_at: 'desc' } });
  const entries = rows.map((r: (typeof rows)[number]) => ({
    ...r,
    created_at: r.created_at.toISOString(),
    updated_at: r.updated_at.toISOString(),
  })) as WaitlistEntryDTO[];

  return <WaitlistAdminDashboard initialEntries={entries} />;
}
