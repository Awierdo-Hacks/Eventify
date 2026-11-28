import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { CATEGORY_VALUES, EMAIL_REGEX, STATUS_VALUES } from '@/lib/waitlist';
import { clientIp, isWaitlistAdmin, rateLimit, requireWaitlistAdmin } from '@/lib/waitlistAdmin';

export const dynamic = 'force-dynamic';

function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed ? trimmed.slice(0, max) : null;
}

function cleanMultiline(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/** Publieke inschrijving (en handmatig toevoegen door de beheerder). */
export async function POST(request: NextRequest) {
  try {
    const isAdmin = await isWaitlistAdmin();

    if (!isAdmin && !rateLimit(`waitlist:${clientIp(request.headers)}`, 8, 10 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'Te veel pogingen. Probeer het over enkele minuten opnieuw.' },
        { status: 429 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Ongeldige aanvraag.' }, { status: 400 });
    }

    // Honeypot: echte bezoekers zien dit veld niet. Doe alsof het gelukt is.
    if (!isAdmin && typeof body.website_url === 'string' && body.website_url.trim() !== '') {
      return NextResponse.json({ success: true, alreadyRegistered: false }, { status: 201 });
    }

    const type = body.type;
    const name = clean(body.name, 120);
    const email = clean(body.email, 200)?.toLowerCase() ?? null;
    const phone = clean(body.phone, 40);
    const companyName = clean(body.company_name, 160);
    const city = clean(body.city, 120);
    const website = clean(body.website, 300);
    const message = cleanMultiline(body.message, 2000);
    const categories = Array.isArray(body.categories)
      ? [...new Set(body.categories.filter((c): c is string => typeof c === 'string' && CATEGORY_VALUES.includes(c)))]
      : [];
    const source = clean(body.source, 80);
    const consent = body.consent === true;

    const fieldErrors: Record<string, string> = {};
    if (type !== 'CUSTOMER' && type !== 'PROVIDER') fieldErrors.type = 'Kies of je klant of dienstverlener bent.';
    if (!name || name.length < 2) fieldErrors.name = 'Vul je naam in.';
    if (!email || !EMAIL_REGEX.test(email)) fieldErrors.email = 'Vul een geldig e-mailadres in.';
    if (phone && !/^[+()\d\s./-]{6,}$/.test(phone)) fieldErrors.phone = 'Dit telefoonnummer lijkt niet te kloppen.';
    if (type === 'PROVIDER') {
      if (!companyName) fieldErrors.company_name = 'Vul je bedrijfsnaam in.';
      if (categories.length === 0) fieldErrors.categories = 'Kies minstens één dienst.';
    }
    if (!isAdmin && !consent) fieldErrors.consent = 'Ga akkoord om op de hoogte gehouden te worden.';

    if (Object.keys(fieldErrors).length > 0) {
      return NextResponse.json(
        { error: Object.values(fieldErrors)[0], fieldErrors },
        { status: 400 }
      );
    }

    const isProvider = type === 'PROVIDER';
    const data = {
      type: type as string,
      name: name!,
      email: email!,
      phone,
      company_name: isProvider ? companyName : null,
      city,
      website: isProvider ? website : null,
      categories: isProvider ? categories : [],
      message,
    };

    const existing = await prisma.waitlistEntry.findFirst({
      where: { email: email! },
      orderBy: { created_at: 'asc' },
    });

    if (existing) {
      // Gegevens bijwerken, maar niets wissen wat al gekend was en de
      // acquisitiestatus/notities van de beheerder ongemoeid laten.
      await prisma.waitlistEntry.update({
        where: { id: existing.id },
        data: {
          type: data.type,
          name: data.name,
          phone: data.phone ?? existing.phone,
          company_name: data.company_name ?? existing.company_name,
          city: data.city ?? existing.city,
          website: data.website ?? existing.website,
          categories: data.categories.length > 0 ? data.categories : existing.categories,
          message: data.message ?? existing.message,
          marketing_consent: existing.marketing_consent || consent,
        },
      });
      return NextResponse.json({ success: true, alreadyRegistered: true, id: existing.id });
    }

    const status = isAdmin && typeof body.status === 'string' && STATUS_VALUES.includes(body.status) ? body.status : 'NEW';

    const entry = await prisma.waitlistEntry.create({
      data: {
        ...data,
        marketing_consent: consent,
        source: isAdmin ? source || 'handmatig' : source,
        status,
        admin_notes: isAdmin ? cleanMultiline(body.admin_notes, 4000) : null,
      },
    });

    return NextResponse.json({ success: true, alreadyRegistered: false, id: entry.id }, { status: 201 });
  } catch (error) {
    console.error('Waitlist POST error:', error);
    return NextResponse.json(
      { error: 'Er is iets misgegaan bij het opslaan. Probeer het opnieuw.' },
      { status: 500 }
    );
  }
}

/** Volledige lijst — enkel voor de wachtlijstbeheerder. */
export async function GET() {
  const unauthorized = await requireWaitlistAdmin();
  if (unauthorized) return unauthorized;

  try {
    const entries = await prisma.waitlistEntry.findMany({ orderBy: { created_at: 'desc' } });
    return NextResponse.json({ entries });
  } catch (error) {
    console.error('Waitlist GET error:', error);
    return NextResponse.json({ error: 'Er is iets misgegaan.' }, { status: 500 });
  }
}
