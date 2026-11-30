import 'server-only';
import { randomInt } from 'node:crypto';
import { db } from '@/lib/db';
import { EARLYBIRD_LIMIT } from '@/features/waitlist/constants';

/** Arbitrary constant: the Postgres advisory-lock key for waitlist sign-ups. */
const SIGNUP_LOCK = 4_726_115;

export class DuplicateEmailError extends Error {
  constructor() {
    super('Dit e-mailadres staat al op de wachtlijst.');
  }
}

export interface NewWaitlistEntry {
  type: 'CUSTOMER' | 'PROVIDER';
  name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  city: string | null;
  website: string | null;
  categories: string[];
  message: string | null;
  source: string | null;
  status?: string;
  admin_notes?: string | null;
  consent_at?: Date | null;
}

export interface SignupResult {
  earlybird: boolean;
  position: number | null;
  code: string | null;
}

/**
 * Adds someone to the waitlist. Providers get an earlybird place while there
 * are any left: the lowest free position (1–100) and a fresh 6-digit code.
 *
 * Everything happens in one transaction that first takes a Postgres advisory
 * lock, so concurrent sign-ups are handled one after the other: two people can
 * never get the same position or code, and the same e-mail address can never
 * be added twice. Unique indexes on position and code back this up.
 */
export async function createWaitlistEntry(entry: NewWaitlistEntry): Promise<SignupResult> {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${SIGNUP_LOCK})::text`;

      const duplicate = await tx.waitlistEntry.findFirst({
        where: { email: { equals: entry.email, mode: 'insensitive' } },
        select: { id: true },
      });
      if (duplicate) throw new DuplicateEmailError();

      let position: number | null = null;
      let code: string | null = null;

      if (entry.type === 'PROVIDER') {
        const taken = await tx.waitlistEntry.findMany({
          where: { earlybird: true },
          select: { earlybird_position: true },
        });
        const used = new Set(taken.map((row) => row.earlybird_position));
        for (let candidate = 1; candidate <= EARLYBIRD_LIMIT; candidate++) {
          if (!used.has(candidate)) {
            position = candidate;
            break;
          }
        }

        if (position !== null) {
          // 900,000 possible codes; the lock means nobody else issues one
          // between this check and the insert.
          for (let attempt = 0; attempt < 50 && code === null; attempt++) {
            const candidate = String(randomInt(100_000, 1_000_000));
            const exists = await tx.waitlistIssuedCode.findUnique({
              where: { code: candidate },
              select: { code: true },
            });
            if (!exists) code = candidate;
          }
          if (code === null) throw new Error('Could not find a free earlybird code');
          await tx.waitlistIssuedCode.create({ data: { code } });
        }
      }

      await tx.waitlistEntry.create({
        data: {
          type: entry.type,
          name: entry.name,
          email: entry.email,
          phone: entry.phone,
          company_name: entry.company_name,
          city: entry.city,
          website: entry.website,
          categories: entry.categories,
          message: entry.message,
          source: entry.source,
          status: entry.status ?? 'NEW',
          admin_notes: entry.admin_notes ?? null,
          consent_at: entry.consent_at ?? null,
          earlybird: position !== null,
          earlybird_position: position,
          earlybird_code: code,
        },
      });

      return { earlybird: position !== null, position, code };
    },
    // Others wait for the lock inside their own transaction; give them room.
    { maxWait: 10_000, timeout: 20_000 }
  );
}

/** Free earlybird places right now (never negative). */
export async function getEarlybirdSpotsLeft(): Promise<number> {
  const taken = await db.waitlistEntry.count({ where: { earlybird: true } });
  return Math.max(0, EARLYBIRD_LIMIT - taken);
}
