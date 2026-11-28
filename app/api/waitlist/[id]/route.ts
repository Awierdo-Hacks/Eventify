import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { STATUS_VALUES } from '@/lib/waitlist';
import { requireWaitlistAdmin } from '@/lib/waitlistAdmin';

export const dynamic = 'force-dynamic';

/** Status en notities bijwerken (acquisitie-opvolging). */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireWaitlistAdmin();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const data: { status?: string; admin_notes?: string | null } = {};

  if (body.status !== undefined) {
    if (typeof body.status !== 'string' || !STATUS_VALUES.includes(body.status)) {
      return NextResponse.json({ error: 'Ongeldige status.' }, { status: 400 });
    }
    data.status = body.status;
  }
  if (body.admin_notes !== undefined) {
    data.admin_notes =
      typeof body.admin_notes === 'string' && body.admin_notes.trim()
        ? body.admin_notes.trim().slice(0, 4000)
        : null;
  }

  try {
    const entry = await prisma.waitlistEntry.update({ where: { id }, data });
    return NextResponse.json({ entry });
  } catch {
    return NextResponse.json({ error: 'Inschrijving niet gevonden.' }, { status: 404 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireWaitlistAdmin();
  if (unauthorized) return unauthorized;

  const { id } = await params;
  try {
    await prisma.waitlistEntry.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Inschrijving niet gevonden.' }, { status: 404 });
  }
}
