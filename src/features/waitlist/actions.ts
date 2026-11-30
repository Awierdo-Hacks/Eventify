'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { fail, invalid, ok, GENERIC_ERROR, type ActionResult } from '@/lib/action';
import { limitByIp, TOO_MANY_REQUESTS } from '@/lib/rate-limit';
import {
  canManageWaitlist,
  endWaitlistSession,
  startWaitlistSession,
  verifyWaitlistCredentials,
} from '@/features/waitlist/access';
import { STATUS_VALUES, WAITLIST_CATEGORIES } from '@/features/waitlist/constants';

const categoryValues = WAITLIST_CATEGORIES.map((category) => category.value);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => value || null);

const entrySchema = z
  .object({
    type: z.enum(['CUSTOMER', 'PROVIDER'], { message: 'Kies of je klant of dienstverlener bent.' }),
    name: z.string().trim().min(2, 'Vul je naam in.').max(120),
    email: z.string().trim().toLowerCase().email('Vul een geldig e-mailadres in.').max(254),
    phone: z
      .string()
      .trim()
      .max(30)
      .refine((value) => !value || /^[+()\d\s./-]{6,}$/.test(value), {
        message: 'Dit telefoonnummer lijkt niet te kloppen.',
      })
      .optional()
      .transform((value) => value || null),
    company_name: optionalText(160),
    city: optionalText(120),
    website: optionalText(300),
    categories: z.array(z.string()).max(20).default([]),
    message: z.string().trim().max(1000, 'Houd je bericht onder de 1000 tekens.').optional(),
    source: optionalText(80),
  })
  .refine((data) => data.type !== 'PROVIDER' || Boolean(data.company_name), {
    path: ['company_name'],
    message: 'Vul je bedrijfsnaam in.',
  })
  .refine((data) => data.type !== 'PROVIDER' || data.categories.length > 0, {
    path: ['categories'],
    message: 'Kies minstens één dienst.',
  });

export type WaitlistInput = z.input<typeof entrySchema> & {
  /** Honeypot: real visitors never fill this in. */
  hp_field?: string;
};

type Entry = z.output<typeof entrySchema>;

function toRecord(data: Entry) {
  const isProvider = data.type === 'PROVIDER';
  return {
    type: data.type,
    name: data.name,
    email: data.email,
    phone: data.phone,
    company_name: isProvider ? data.company_name : null,
    city: data.city,
    website: isProvider ? data.website : null,
    categories: isProvider ? data.categories.filter((value) => categoryValues.includes(value)) : [],
    message: data.message || null,
  };
}

/**
 * Saves a sign-up. A repeat sign-up with the same e-mail address updates the
 * existing entry (keeping what was already known and the follow-up status)
 * instead of creating a duplicate.
 */
async function saveEntry(
  data: Entry,
  extra: { source?: string | null; status?: string; admin_notes?: string | null } = {}
): Promise<{ alreadyRegistered: boolean }> {
  const record = toRecord(data);
  const existing = await db.waitlistEntry.findFirst({
    where: { email: record.email },
    orderBy: { created_at: 'asc' },
  });

  if (existing) {
    await db.waitlistEntry.update({
      where: { id: existing.id },
      data: {
        type: record.type,
        name: record.name,
        phone: record.phone ?? existing.phone,
        company_name: record.company_name ?? existing.company_name,
        city: record.city ?? existing.city,
        website: record.website ?? existing.website,
        categories: [...new Set([...existing.categories, ...record.categories])],
        message: record.message ?? existing.message,
        ...(extra.admin_notes ? { admin_notes: extra.admin_notes } : {}),
      },
    });
    return { alreadyRegistered: true };
  }

  await db.waitlistEntry.create({
    data: {
      ...record,
      source: extra.source ?? data.source,
      status: extra.status ?? 'NEW',
      admin_notes: extra.admin_notes ?? null,
    },
  });
  return { alreadyRegistered: false };
}

function refreshViews() {
  revalidatePath('/wachtlijst-beheer');
  revalidatePath('/admin/waitlist');
}

/** Public sign-up from /waitlist. */
export async function joinWaitlistAction(
  input: WaitlistInput
): Promise<ActionResult<{ alreadyRegistered: boolean }>> {
  // A filled honeypot gets a silent "success" so bots learn nothing.
  if (input?.hp_field) return ok({ alreadyRegistered: false });

  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  // Generous enough for several sign-ups on one shared network (a fair, an
  // office), strict enough to stop a script flooding the list.
  const limit = await limitByIp('waitlist', 20, 10 * 60_000);
  if (!limit.allowed) return fail(TOO_MANY_REQUESTS);

  try {
    const result = await saveEntry(parsed.data);
    refreshViews();
    return ok(result);
  } catch (error) {
    console.error('[waitlist] join failed', error);
    return fail(GENERIC_ERROR);
  }
}

// ─── Waitlist account (ZAID) ────────────────────────────────────────────────

export async function waitlistLoginAction(input: {
  username: string;
  password: string;
}): Promise<ActionResult> {
  const limit = await limitByIp('waitlist-login', 10, 15 * 60_000);
  if (!limit.allowed) return fail('Te veel inlogpogingen. Probeer het over 15 minuten opnieuw.');

  const username = typeof input?.username === 'string' ? input.username : '';
  const password = typeof input?.password === 'string' ? input.password : '';
  if (!username || !password || !(await verifyWaitlistCredentials(username, password))) {
    return fail('Onjuiste gebruikersnaam of wachtwoord.');
  }
  await startWaitlistSession();
  revalidatePath('/wachtlijst-beheer');
  return ok();
}

export async function waitlistLogoutAction(): Promise<ActionResult> {
  await endWaitlistSession();
  revalidatePath('/wachtlijst-beheer');
  return ok();
}

// ─── Management (waitlist account or platform admin) ────────────────────────

const NOT_ALLOWED = 'Je sessie is verlopen. Log opnieuw in.';

const updateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(STATUS_VALUES).optional(),
  admin_notes: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null)),
});

export async function updateWaitlistEntryAction(
  input: z.input<typeof updateSchema>
): Promise<ActionResult> {
  if (!(await canManageWaitlist())) return fail(NOT_ALLOWED);
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...data } = parsed.data;
  try {
    await db.waitlistEntry.update({ where: { id }, data });
  } catch (error) {
    console.error('[waitlist] update failed', error);
    return fail('Deze aanmelding bestaat niet meer.');
  }
  refreshViews();
  return ok();
}

export async function deleteWaitlistEntryAction(input: { id: string }): Promise<ActionResult> {
  if (!(await canManageWaitlist())) return fail(NOT_ALLOWED);
  try {
    await db.waitlistEntry.delete({ where: { id: String(input?.id) } });
  } catch (error) {
    console.error('[waitlist] delete failed', error);
    return fail('Deze aanmelding bestaat niet meer.');
  }
  refreshViews();
  return ok(undefined, 'Aanmelding verwijderd.');
}

const manualSchema = z.object({
  status: z.enum(STATUS_VALUES).default('CONTACTED'),
  admin_notes: optionalText(4000),
});

/** Add someone yourself, e.g. a provider you spoke to at a fair. */
export async function addWaitlistEntryAction(
  input: z.input<typeof entrySchema> & z.input<typeof manualSchema>
): Promise<ActionResult<{ alreadyRegistered: boolean }>> {
  if (!(await canManageWaitlist())) return fail(NOT_ALLOWED);
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const extra = manualSchema.safeParse(input);
  if (!extra.success) return invalid(extra.error);
  try {
    const result = await saveEntry(parsed.data, {
      source: parsed.data.source ?? 'handmatig',
      status: extra.data.status,
      admin_notes: extra.data.admin_notes,
    });
    refreshViews();
    return ok(
      result,
      result.alreadyRegistered
        ? 'Dit e-mailadres stond al op de lijst; de gegevens zijn bijgewerkt.'
        : 'Toegevoegd aan de wachtlijst.'
    );
  } catch (error) {
    console.error('[waitlist] manual add failed', error);
    return fail(GENERIC_ERROR);
  }
}
