import type { Metadata } from 'next';
import Link from 'next/link';
import { Bell, CalendarCheck, Gift, Handshake, Lock, MessageSquare, Rocket } from 'lucide-react';
import { EarlybirdOffer } from '@/features/waitlist/earlybird-offer';
import { getEarlybirdSpotsLeft } from '@/features/waitlist/signup';
import { WaitlistForm } from '@/features/waitlist/waitlist-form';

export const metadata: Metadata = {
  title: 'Wachtlijst',
  description:
    'Schrijf je in op de wachtlijst van Eventiphy en hoor als eerste wanneer er nieuwe functies en dienstverleners bijkomen.',
  alternates: { canonical: '/waitlist' },
};

const PERKS = [
  {
    icon: Bell,
    title: 'Als eerste op de hoogte',
    text: 'Je hoort het meteen wanneer we nieuwe regio’s en functies openen.',
  },
  {
    icon: Gift,
    title: 'Vroege toegang',
    text: 'Wachtlijstleden mogen nieuwe mogelijkheden eerder uitproberen.',
  },
  {
    icon: Rocket,
    title: 'Denk mee',
    text: 'Laat weten wat jij nodig hebt; we bouwen het platform samen.',
  },
];

const PROVIDER_PERKS = [
  {
    icon: Rocket,
    title: 'Gevonden worden',
    text: 'Klanten die een event plannen vinden je per dienst en regio.',
  },
  {
    icon: MessageSquare,
    title: 'Rechtstreeks aanvragen',
    text: 'Je ontvangt offerteaanvragen zonder tussenpersoon.',
  },
  {
    icon: CalendarCheck,
    title: 'Agenda en beschikbaarheid',
    text: 'Toon wanneer je vrij bent en vermijd dubbele boekingen.',
  },
  {
    icon: Handshake,
    title: 'Persoonlijke opstart',
    text: 'We contacteren je zelf om je profiel samen klaar te zetten.',
  },
];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function WaitlistPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const typeParam = first(params.type)?.toLowerCase();
  const initialType =
    typeParam && ['provider', 'dienstverlener', 'pro'].includes(typeParam)
      ? 'PROVIDER'
      : typeParam && ['customer', 'klant'].includes(typeParam)
        ? 'CUSTOMER'
        : null;
  const source = (first(params.ref) ?? first(params.utm_source) ?? '').trim().slice(0, 80) || null;
  const forProviders = initialType === 'PROVIDER';
  const perks = forProviders ? PROVIDER_PERKS : PERKS;
  // Live count from the database; if it cannot be read, simply leave the offer out.
  const spotsLeft = await getEarlybirdSpotsLeft().catch((error) => {
    console.error('[waitlist] earlybird count failed', error);
    return 0;
  });

  return (
    <div className="bg-hero-wash">
      {spotsLeft > 0 && (
        <div className="container-page pt-8 sm:pt-12">
          <EarlybirdOffer spotsLeft={spotsLeft} />
        </div>
      )}
      {/* Phones: heading, form, then the benefits. Desktop: text left, form right. */}
      <div className="container-page grid gap-8 py-10 sm:py-16 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-8">
        <div className="lg:col-start-1">
          <p className="text-sm font-bold uppercase tracking-wider text-brand-700">Wachtlijst</p>
          <h1 className="mt-2 text-4xl font-extrabold text-ink-950 sm:text-5xl">
            {forProviders ? 'Laat klanten je' : 'Hoor het als'}{' '}
            <span className="text-brand-gradient pr-1 font-serif font-normal italic tracking-normal">
              {forProviders ? 'vinden' : 'eerste'}
            </span>
          </h1>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-600">
            {forProviders
              ? 'Schrijf je zaak gratis in. We nemen contact op en zetten je profiel samen met jou klaar.'
              : 'Eventiphy groeit stap voor stap. Laat je gegevens achter en we houden je op de hoogte.'}
          </p>
        </div>
        <div
          id="inschrijven"
          className="scroll-mt-24 rounded-2xl border border-ink-200 bg-surface p-5 shadow-md sm:p-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
        >
          <WaitlistForm
            key={initialType ?? 'none'}
            initialType={initialType}
            source={source}
            earlybirdOpen={spotsLeft > 0}
          />
        </div>
        <div className="lg:col-start-1">
          <ul className="space-y-5">
            {perks.map((perk) => (
              <li key={perk.title} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-700 shadow-xs ring-1 ring-ink-200">
                  <perk.icon className="size-5" aria-hidden />
                </span>
                <div>
                  <p className="font-bold text-ink-950">{perk.title}</p>
                  <p className="text-ink-600">{perk.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {/* Discreet way in for the waitlist account. */}
      <div className="container-page flex justify-end pb-6">
        <Link
          href="/wachtlijst-beheer"
          rel="nofollow"
          className="inline-flex items-center gap-1 rounded text-xs text-ink-400 transition-colors hover:text-ink-700"
        >
          <Lock className="size-3" aria-hidden />
          Wachtlijst beheer
        </Link>
      </div>
    </div>
  );
}
