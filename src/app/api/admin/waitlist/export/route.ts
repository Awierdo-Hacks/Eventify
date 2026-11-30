import { NextResponse } from 'next/server';
import { categoryLabel } from '@/lib/catalog';
import { db } from '@/lib/db';
import { canManageWaitlist } from '@/features/waitlist/access';
import { statusMeta } from '@/features/waitlist/constants';

/** Quote a CSV cell and defuse spreadsheet formulas (cells starting with = + - @). */
function cell(value: string | null | undefined): string {
  let text = value ?? '';
  // A phone number such as "+32 470 …" is written as a text formula, so Excel
  // shows it exactly as typed (no stray apostrophe, no calculation).
  if (/^\+[\d\s()./-]+$/.test(text)) return `"=""${text}"""`;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

/** Waitlist as CSV that opens directly in Excel (waitlist account or admin). */
export async function GET() {
  if (!(await canManageWaitlist()))
    return NextResponse.json({ error: 'Geen toegang.' }, { status: 403 });

  const entries = await db.waitlistEntry.findMany({ orderBy: { created_at: 'desc' } });
  const rows = [
    [
      'Aangemeld op',
      'Type',
      'Bedrijf',
      'Naam',
      'E-mail',
      'Telefoon',
      'Gemeente',
      'Website',
      'Diensten',
      'Status',
      'Bericht',
      'Notities',
      'Bron',
    ]
      .map(cell)
      .join(';'),
    ...entries.map((entry) =>
      [
        entry.created_at.toISOString().slice(0, 10),
        entry.type === 'PROVIDER' ? 'Dienstverlener' : 'Klant',
        entry.company_name,
        entry.name,
        entry.email,
        entry.phone,
        entry.city,
        entry.website,
        entry.categories.map((category) => categoryLabel(category)).join(', '),
        statusMeta(entry.status).label,
        entry.message,
        entry.admin_notes,
        entry.source,
      ]
        .map(cell)
        .join(';')
    ),
  ];

  // BOM + semicolons: Excel with Belgian/Dutch settings opens this correctly.
  return new NextResponse(`﻿${rows.join('\r\n')}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="eventiphy-wachtlijst-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
