import 'server-only';
import { categoryLabel } from '@/lib/catalog';
import { statusMeta } from '@/features/waitlist/constants';

/** The fields a CSV row needs; dates may be Date objects or ISO strings (backups). */
export interface CsvEntry {
  created_at: Date | string;
  type: string;
  company_name: string | null;
  name: string;
  email: string;
  phone: string | null;
  categories: string[];
  city: string | null;
  earlybird?: boolean | null;
  earlybird_position?: number | null;
  earlybird_code?: string | null;
  status: string;
  consent_at?: Date | string | null;
  website: string | null;
  message: string | null;
  admin_notes: string | null;
  source: string | null;
}

/** Quote a CSV cell and defuse spreadsheet formulas (cells starting with = + - @). */
function cell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? '' : String(value);
  // A phone number such as "+32 470 …" is written as a text formula, so Excel
  // shows it exactly as typed (no stray apostrophe, no calculation).
  if (/^\+[\d\s()./-]+$/.test(text)) return `"=""${text}"""`;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

const dateTime = new Intl.DateTimeFormat('nl-BE', {
  timeZone: 'Europe/Brussels',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const formatDate = (value: Date | string | null | undefined) =>
  value ? dateTime.format(new Date(value)).replace(',', '') : '';

const HEADERS = [
  'Datum en tijd',
  'Type',
  'Bedrijf',
  'Contactpersoon',
  'E-mail',
  'Telefoon',
  'Categorie',
  'Gemeente',
  'Earlybird',
  'Positie',
  'Code',
  'Status',
  'Toestemming contact',
  'Website',
  'Bericht',
  'Notities',
  'Bron',
];

/** Waitlist as CSV that opens directly in Excel with Belgian/Dutch settings. */
export function waitlistCsv(entries: CsvEntry[]): string {
  const rows = [
    HEADERS.map(cell).join(';'),
    ...entries.map((entry) =>
      [
        formatDate(entry.created_at),
        entry.type === 'PROVIDER' ? 'Dienstverlener' : 'Klant',
        entry.company_name,
        entry.name,
        entry.email,
        entry.phone,
        entry.categories.map((category) => categoryLabel(category)).join(', '),
        entry.city,
        entry.earlybird ? 'Ja' : 'Nee',
        entry.earlybird_position ?? '',
        entry.earlybird_code ?? '',
        statusMeta(entry.status).label,
        entry.consent_at ? `Ja (${formatDate(entry.consent_at)})` : 'Nee',
        entry.website,
        entry.message,
        entry.admin_notes,
        entry.source,
      ]
        .map(cell)
        .join(';')
    ),
  ];
  // BOM + semicolons: Excel with Belgian/Dutch settings opens this correctly.
  return `﻿${rows.join('\r\n')}`;
}

export function csvResponseHeaders(filename: string) {
  return {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'private, no-store',
  };
}
