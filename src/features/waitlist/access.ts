import 'server-only';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { getCurrentUser } from '@/lib/session';

/**
 * A separate account that can only view and manage the waitlist, at
 * /wachtlijst-beheer. It is not a database user and has no other rights.
 *
 * Default username "ZAID"; the password is stored only as a bcrypt hash.
 * Override both with WAITLIST_ADMIN_USERNAME and WAITLIST_ADMIN_PASSWORD_HASH
 * (create a hash with `node scripts/waitlist-password-hash.mjs "password"`).
 */
const DEFAULT_USERNAME = 'ZAID';
const DEFAULT_PASSWORD_HASH = '$2b$12$/w42pAYmsaN25xL1wN5N/.57hpO8U2tOG7QjcEM0hMU0XSvNhwa/m';

export const WAITLIST_COOKIE = 'waitlist_viewer';
const SESSION_HOURS = 12;
const SCOPE = 'waitlist-viewer';

function secret(): Uint8Array {
  // Derived key: a waitlist token can never pass as a regular session.
  return new TextEncoder().encode(`${env.sessionSecret}:${SCOPE}`);
}

export async function verifyWaitlistCredentials(username: string, password: string) {
  const expected = (process.env.WAITLIST_ADMIN_USERNAME || DEFAULT_USERNAME).trim().toLowerCase();
  const hash = process.env.WAITLIST_ADMIN_PASSWORD_HASH || DEFAULT_PASSWORD_HASH;
  // Always run bcrypt so a wrong username takes as long as a wrong password.
  const passwordOk = await bcrypt.compare(password, hash);
  return passwordOk && username.trim().toLowerCase() === expected;
}

export async function startWaitlistSession() {
  const token = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secret());
  const cookieStore = await cookies();
  cookieStore.set(WAITLIST_COOKIE, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    maxAge: SESSION_HOURS * 60 * 60,
    path: '/',
  });
}

export async function endWaitlistSession() {
  const cookieStore = await cookies();
  cookieStore.delete(WAITLIST_COOKIE);
}

export async function hasWaitlistSession(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(WAITLIST_COOKIE)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    return payload.scope === SCOPE;
  } catch {
    return false;
  }
}

/** True for the waitlist account or a signed-in platform admin. */
export async function canManageWaitlist(): Promise<boolean> {
  if (await hasWaitlistSession()) return true;
  const user = await getCurrentUser();
  return user?.role === 'ADMIN';
}
