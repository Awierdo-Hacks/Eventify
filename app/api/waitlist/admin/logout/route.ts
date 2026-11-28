import { NextResponse } from 'next/server';
import { WAITLIST_ADMIN_COOKIE, waitlistAdminCookieOptions } from '@/lib/waitlistAdmin';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set(WAITLIST_ADMIN_COOKIE, '', { ...waitlistAdminCookieOptions(), maxAge: 0 });
  return response;
}
