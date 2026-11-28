// Gedeelde constanten voor de wachtlijst (veilig voor client én server).

export const WAITLIST_CATEGORIES = [
  { value: 'CATERING', label: 'Catering' },
  { value: 'MUSIC', label: 'Muziek / DJ' },
  { value: 'PHOTOGRAPHY', label: 'Fotografie' },
  { value: 'VIDEOGRAPHY', label: 'Videografie' },
  { value: 'DECORATION', label: 'Decoratie' },
  { value: 'VENUE', label: 'Locatie / zaal' },
  { value: 'ENTERTAINMENT', label: 'Entertainment' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'ACCOMMODATION', label: 'Accommodatie' },
  { value: 'SECURITY', label: 'Beveiliging' },
  { value: 'SANITARY', label: 'Sanitair' },
  { value: 'CAKE', label: 'Taart / patisserie' },
  { value: 'FLOWERS', label: 'Bloemen' },
  { value: 'MC', label: 'MC / presentator' },
  { value: 'OTHER', label: 'Overige' },
] as const;

export const CATEGORY_LABELS: Record<string, string> = Object.fromEntries(
  WAITLIST_CATEGORIES.map((c) => [c.value, c.label])
);

export const WAITLIST_STATUSES = [
  { value: 'NEW', label: 'Nieuw', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'CONTACTED', label: 'Gecontacteerd', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  { value: 'INTERESTED', label: 'Geïnteresseerd', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  { value: 'ONBOARDED', label: 'Aangesloten', className: 'bg-green-50 text-green-700 border-green-200' },
  { value: 'NOT_INTERESTED', label: 'Geen interesse', className: 'bg-gray-100 text-gray-600 border-gray-200' },
] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number]['value'];
export type WaitlistType = 'CUSTOMER' | 'PROVIDER';

export const STATUS_VALUES = WAITLIST_STATUSES.map((s) => s.value) as string[];
export const CATEGORY_VALUES = WAITLIST_CATEGORIES.map((c) => c.value) as string[];

export const TYPE_LABELS: Record<string, string> = {
  CUSTOMER: 'Klant',
  PROVIDER: 'Dienstverlener',
};

export interface WaitlistEntryDTO {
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
  marketing_consent: boolean;
  created_at: string;
  updated_at: string;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
