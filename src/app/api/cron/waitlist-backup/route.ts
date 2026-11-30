import { NextResponse } from 'next/server';
import { backupWaitlist } from '@/features/waitlist/backup';

export const dynamic = 'force-dynamic';

/**
 * Daily backup of the waitlist, called by Vercel Cron (see vercel.json).
 *
 * When CRON_SECRET is set, Vercel sends it as a bearer token and only that
 * request is accepted. Without it the endpoint still only does one thing:
 * make a backup if the last one is older than 20 hours. It never returns data.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const result = await backupWaitlist();
    return NextResponse.json({
      created: result.created,
      entries: result.entryCount ?? null,
      offsite: Boolean(result.offsitePath),
      reason: result.reason ?? null,
    });
  } catch (error) {
    console.error('[waitlist-backup] failed', error);
    return NextResponse.json({ error: 'Backup failed' }, { status: 500 });
  }
}
