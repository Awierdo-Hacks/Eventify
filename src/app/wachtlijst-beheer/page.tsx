import type { Metadata } from 'next';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { hasWaitlistSession } from '@/features/waitlist/access';
import { getWaitlistBackups, getWaitlistEntries } from '@/features/waitlist/queries';
import { WaitlistDashboard } from '@/features/waitlist/waitlist-dashboard';
import { WaitlistLoginForm } from '@/features/waitlist/waitlist-login-form';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Wachtlijst beheer',
  robots: { index: false, follow: false },
};

/** Waitlist overview for the separate waitlist account (ZAID). */
export default async function WaitlistManagementPage() {
  const signedIn = await hasWaitlistSession();
  const [entries, backups] = signedIn
    ? await Promise.all([getWaitlistEntries(), getWaitlistBackups()])
    : [[], []];

  return (
    <div className="min-h-dvh bg-ink-50">
      <header className="border-b border-ink-200 bg-surface">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" aria-label="Naar de homepage">
            <Logo />
          </Link>
          <Link href="/waitlist" className="text-sm font-semibold text-ink-600 hover:text-ink-950">
            Inschrijfpagina bekijken
          </Link>
        </div>
      </header>
      <main id="inhoud" className="container-page py-8 sm:py-10">
        {signedIn ? (
          <WaitlistDashboard entries={entries} backups={backups} standalone />
        ) : (
          <div className="py-8 sm:py-16">
            <WaitlistLoginForm />
          </div>
        )}
      </main>
    </div>
  );
}
