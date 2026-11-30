import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { canManageWaitlist } from '@/features/waitlist/access';
import { csvResponseHeaders, waitlistCsv, type CsvEntry } from '@/features/waitlist/csv';

/** Download one backup: CSV for Excel, or the raw JSON with ?format=json. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await canManageWaitlist()))
    return NextResponse.json({ error: 'Geen toegang.' }, { status: 403 });

  const { id } = await params;
  const backup = await db.waitlistBackup.findUnique({ where: { id } });
  if (!backup) return NextResponse.json({ error: 'Back-up niet gevonden.' }, { status: 404 });

  const stamp = backup.created_at.toISOString().slice(0, 16).replace(':', 'u');
  if (new URL(request.url).searchParams.get('format') === 'json') {
    return new NextResponse(JSON.stringify(backup.data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="wachtlijst-backup-${stamp}.json"`,
        'Cache-Control': 'private, no-store',
      },
    });
  }
  const entries = (Array.isArray(backup.data) ? backup.data : []) as unknown as CsvEntry[];
  return new NextResponse(waitlistCsv(entries), {
    headers: csvResponseHeaders(`wachtlijst-backup-${stamp}.csv`),
  });
}
