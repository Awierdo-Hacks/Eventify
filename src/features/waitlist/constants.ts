import { CATEGORIES } from '@/lib/catalog';

/** Category values stored on waitlist entries (the ProviderCategory enum). */
export const WAITLIST_CATEGORIES = CATEGORIES.map((category) => ({
  value: category.key ?? category.slug.toUpperCase(),
  label: category.label,
}));

/** Number of earlybird ("founding partner") places for providers. */
export const EARLYBIRD_LIMIT = 100;

export const WAITLIST_STATUSES = [
  { value: 'NEW', label: 'Nieuw', tone: 'info' },
  { value: 'CONTACTED', label: 'Gecontacteerd', tone: 'warning' },
  { value: 'INTERESTED', label: 'Geïnteresseerd', tone: 'brand' },
  { value: 'ONBOARDED', label: 'Aangesloten', tone: 'success' },
  { value: 'NOT_INTERESTED', label: 'Geen interesse', tone: 'neutral' },
] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number]['value'];
export type WaitlistType = 'CUSTOMER' | 'PROVIDER';

export const STATUS_VALUES = WAITLIST_STATUSES.map((status) => status.value) as [
  WaitlistStatus,
  ...WaitlistStatus[],
];

export function statusMeta(value: string) {
  return WAITLIST_STATUSES.find((status) => status.value === value) ?? WAITLIST_STATUSES[0];
}

/** A waitlist entry as sent to the browser. */
export interface WaitlistEntryView {
  id: string;
  type: WaitlistType;
  name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  city: string | null;
  website: string | null;
  categories: string[];
  message: string | null;
  status: WaitlistStatus;
  admin_notes: string | null;
  source: string | null;
  earlybird: boolean;
  earlybird_position: number | null;
  earlybird_code: string | null;
  consent_at: string | null;
  created_at: string;
}

/** A daily backup as listed in the overview (the data itself is downloaded). */
export interface WaitlistBackupView {
  id: string;
  created_at: string;
  entry_count: number;
  offsite: boolean;
}
