import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

/**
 * Afzonderlijk beheeraccount voor de wachtlijst.
 *
 * Dit account staat los van de gewone gebruikers/admins in de database: het
 * geeft enkel toegang tot /admin/wachtlijst en de bijhorende API's.
 *
 * Standaard: gebruikersnaam "ZAID". Het wachtwoord wordt nooit in platte tekst
 * opgeslagen, enkel als bcrypt-hash. Beide zijn te overschrijven met de
 * omgevingsvariabelen WAITLIST_ADMIN_USERNAME en WAITLIST_ADMIN_PASSWORD_HASH
 * (genereer een nieuwe hash met `node scripts/waitlist-admin-hash.mjs`).
 */
const DEFAULT_USERNAME = 'ZAID';
const DEFAULT_PASSWORD_HASH = '$2b$12$/w42pAYmsaN25xL1wN5N/.57hpO8U2tOG7QjcEM0hMU0XSvNhwa/m';

export const WAITLIST_ADMIN_COOKIE = 'waitlist_admin';
const SESSION_HOURS = 12;
const SCOPE = 'waitlist-admin';

function getUsername() {
  return (process.env.WAITLIST_ADMIN_USERNAME || DEFAULT_USERNAME).trim();
}

function getPasswordHash() {
  return process.env.WAITLIST_ADMIN_PASSWORD_HASH || DEFAULT_PASSWORD_HASH;
}

function getSecret(): Uint8Array {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('NEXTAUTH_SECRET environment variable is not set');
    }
    return new TextEncoder().encode('development-secret-waitlist');
  }
  // Afgeleid geheim zodat dit token nooit als gewone sessie bruikbaar is.
  return new TextEncoder().encode(`${secret}:${SCOPE}`);
}

export async function verifyWaitlistCredentials(username: string, password: string): Promise<boolean> {
  const usernameOk = username.trim().toLowerCase() === getUsername().toLowerCase();
  // Altijd bcrypt uitvoeren, ook bij een foute gebruikersnaam (geen timing-lek).
  const passwordOk = await bcrypt.compare(password, getPasswordHash());
  return usernameOk && passwordOk;
}

export async function createWaitlistAdminToken(): Promise<string> {
  return new SignJWT({ scope: SCOPE, sub: getUsername() })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(getSecret());
}

export function waitlistAdminCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    maxAge: 60 * 60 * SESSION_HOURS,
    path: '/',
  };
}

export async function isWaitlistAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(WAITLIST_ADMIN_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload.scope === SCOPE;
  } catch {
    return false;
  }
}

/** Geeft een 401-response terug als de bezoeker niet ingelogd is als wachtlijstbeheerder. */
export async function requireWaitlistAdmin(): Promise<NextResponse | null> {
  if (await isWaitlistAdmin()) return null;
  return NextResponse.json({ error: 'Niet ingelogd' }, { status: 401 });
}

// ---------------------------------------------------------------------------
// Eenvoudige rate limiter (in-memory, per serverinstantie). Voldoende om
// brute-force en spam af te remmen zonder extra infrastructuur.
// ---------------------------------------------------------------------------
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (v.resetAt < now) buckets.delete(k);
    }
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function clientIp(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip') ||
    'unknown'
  );
}
