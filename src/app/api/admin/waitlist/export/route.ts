import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { canManageWaitlist } from '@/features/waitlist/access';
import { csvResponseHeaders, waitlistCsv } from '@/features/waitlist/csv';

/** Waitlist as CSV that opens directly in Excel (waitlist account or admin). */
export async function GET() {
  if (!(await canManageWaitlist()))
    return NextResponse.json({ error: 'Geen toegang.' }, { status: 403 });

  const entries = await db.waitlistEntry.findMany({
    orderBy: [{ earlybird_position: { sort: 'asc', nulls: 'last' } }, { created_at: 'asc' }],
  });
  return new NextResponse(waitlistCsv(entries), {
    headers: csvResponseHeaders(
      `eventiphy-wachtlijst-${new Date().toISOString().slice(0, 10)}.csv`
    ),
  });
}
