import { NextRequest, NextResponse } from 'next/server';
import {
  WAITLIST_ADMIN_COOKIE,
  clientIp,
  createWaitlistAdminToken,
  rateLimit,
  verifyWaitlistCredentials,
  waitlistAdminCookieOptions,
} from '@/lib/waitlistAdmin';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (!rateLimit(`waitlist-login:${clientIp(request.headers)}`, 10, 15 * 60 * 1000)) {
    return NextResponse.json(
      { error: 'Te veel inlogpogingen. Probeer het over 15 minuten opnieuw.' },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const username = typeof body.username === 'string' ? body.username : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password || !(await verifyWaitlistCredentials(username, password))) {
    return NextResponse.json({ error: 'Onjuiste gebruikersnaam of wachtwoord.' }, { status: 401 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set(WAITLIST_ADMIN_COOKIE, await createWaitlistAdminToken(), waitlistAdminCookieOptions());
  return response;
}
