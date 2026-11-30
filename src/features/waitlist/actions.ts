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
import { backupWaitlist } from '@/features/waitlist/backup';
import { STATUS_VALUES, WAITLIST_CATEGORIES } from '@/features/waitlist/constants';
import {
  createWaitlistEntry,
  DuplicateEmailError,
  type SignupResult,
} from '@/features/waitlist/signup';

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
    consent: z.boolean().optional(),
  })
  .refine((data) => data.type !== 'PROVIDER' || Boolean(data.company_name), {
    path: ['company_name'],
    message: 'Vul je bedrijfsnaam in.',
  })
  .refine((data) => data.type !== 'PROVIDER' || data.categories.length > 0, {
    path: ['categories'],
    message: 'Kies minstens één dienst.',
  });

/** The public form asks a little more than the admin's "add" dialog. */
const publicSchema = entrySchema.superRefine((data, ctx) => {
  if (data.type === 'PROVIDER' && !data.phone)
    ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Vul je telefoonnummer in.' });
  if (data.type === 'PROVIDER' && !data.city)
    ctx.addIssue({ code: 'custom', path: ['city'], message: 'Vul je gemeente in.' });
  if (data.consent !== true)
    ctx.addIssue({
      code: 'custom',
      path: ['consent'],
      message: 'Vink aan dat we je mogen contacteren over de lancering.',
    });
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
    source: data.source,
  };
}

const ALREADY_ON_LIST = 'Je staat al op de lijst.';

function refreshViews() {
  revalidatePath('/waitlist');
  revalidatePath('/wachtlijst-beheer');
  revalidatePath('/admin/waitlist');
}

/** Public sign-up from /waitlist. */
export async function joinWaitlistAction(
  input: WaitlistInput
): Promise<ActionResult<SignupResult>> {
  // A filled honeypot gets a silent "success" so bots learn nothing.
  if (input?.hp_field) return ok({ earlybird: false, position: null, code: null });

  const parsed = publicSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);

  // Generous enough for several sign-ups on one shared network (a fair, an
  // office), strict enough to stop a script flooding the list.
  const limit = await limitByIp('waitlist', 20, 10 * 60_000);
  if (!limit.allowed) return fail(TOO_MANY_REQUESTS);

  try {
    const result = await createWaitlistEntry({
      ...toRecord(parsed.data),
      consent_at: new Date(),
    });
    refreshViews();
    return ok(result);
  } catch (error) {
    if (error instanceof DuplicateEmailError) return fail(ALREADY_ON_LIST);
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
): Promise<ActionResult<SignupResult>> {
  if (!(await canManageWaitlist())) return fail(NOT_ALLOWED);
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const extra = manualSchema.safeParse(input);
  if (!extra.success) return invalid(extra.error);
  try {
    const record = toRecord(parsed.data);
    const result = await createWaitlistEntry({
      ...record,
      source: record.source ?? 'handmatig',
      status: extra.data.status,
      admin_notes: extra.data.admin_notes,
    });
    refreshViews();
    return ok(
      result,
      result.earlybird
        ? `Toegevoegd als founding partner #${result.position}, code ${result.code}.`
        : 'Toegevoegd aan de wachtlijst.'
    );
  } catch (error) {
    if (error instanceof DuplicateEmailError) return fail('Dit e-mailadres staat al op de lijst.');
    console.error('[waitlist] manual add failed', error);
    return fail(GENERIC_ERROR);
  }
}

/** Make a backup right now (the daily one runs automatically). */
export async function backupWaitlistNowAction(): Promise<ActionResult> {
  if (!(await canManageWaitlist())) return fail(NOT_ALLOWED);
  try {
    const result = await backupWaitlist({ force: true });
    refreshViews();
    return ok(undefined, `Back-up gemaakt (${result.entryCount} aanmeldingen).`);
  } catch (error) {
    console.error('[waitlist] manual backup failed', error);
    return fail('Back-up maken is mislukt.');
  }
}
