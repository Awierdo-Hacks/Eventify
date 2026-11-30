import Link from 'next/link';
import { ArrowRight, Award, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EARLYBIRD_LIMIT } from '@/features/waitlist/constants';

const BENEFITS = [
  '1 jaar alle premiumfuncties gratis zodra premium lanceert',
  'Badge "Founding partner" op je profiel',
  'Voorrang op de reservelijst',
  '0% commissie',
];

/** Earlybird offer for providers; only rendered while places are free. */
function EarlybirdOffer({ spotsLeft }: { spotsLeft: number }) {
  const taken = EARLYBIRD_LIMIT - spotsLeft;
  return (
    <section
      aria-labelledby="earlybird-title"
      className="relative overflow-hidden rounded-2xl border border-brand-200 bg-surface p-5 shadow-md sm:p-8"
    >
      <div
        className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-brand-500/10 blur-3xl"
        aria-hidden
      />
      <div className="relative grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-center lg:gap-10">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-700 ring-1 ring-brand-200">
            <Award className="size-3.5" aria-hidden /> Earlybird voor dienstverleners
          </p>
          <h2
            id="earlybird-title"
            className="mt-3 text-2xl font-extrabold text-ink-950 sm:text-3xl"
          >
            Word een van de eerste {EARLYBIRD_LIMIT}{' '}
            <span className="text-brand-gradient pr-1 font-serif font-normal italic tracking-normal">
              founding partners
            </span>
          </h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {BENEFITS.map((benefit) => (
              <li key={benefit} className="flex gap-2.5 text-ink-700">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                  <Check className="size-3.5" aria-hidden />
                </span>
                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-ink-50 p-4 sm:p-5">
          <p className="text-sm font-semibold text-ink-900" aria-live="polite">
            Nog{' '}
            <span className="text-2xl font-extrabold tabular-nums text-brand-700">{spotsLeft}</span>{' '}
            van {EARLYBIRD_LIMIT} earlybird-plaatsen vrij
          </p>
          <div
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink-200"
            role="progressbar"
            aria-label="Ingenomen earlybird-plaatsen"
            aria-valuemin={0}
            aria-valuemax={EARLYBIRD_LIMIT}
            aria-valuenow={taken}
          >
            <span
              className="block h-full rounded-full bg-brand-gradient"
              style={{ width: `${(taken / EARLYBIRD_LIMIT) * 100}%` }}
            />
          </div>
          <Button asChild variant="gradient" className="mt-4 w-full">
            <Link href="/waitlist?type=dienstverlener#inschrijven">
              Claim je plaats <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
      <p className="relative mt-5 text-xs leading-relaxed text-ink-500">
        12 maanden premium gratis vanaf de lancering van premium, daarna aan het normale tarief,
        maandelijks opzegbaar.
      </p>
    </section>
  );
}

export { EarlybirdOffer };
