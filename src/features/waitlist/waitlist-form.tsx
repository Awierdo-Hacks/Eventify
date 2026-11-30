'use client';

import * as React from 'react';
import Link from 'next/link';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, fieldProps } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { useAction } from '@/hooks/use-action';
import { cn } from '@/lib/utils';
import { joinWaitlistAction } from '@/features/waitlist/actions';
import { WAITLIST_CATEGORIES, type WaitlistType } from '@/features/waitlist/constants';

const TYPES = [
  { value: 'PROVIDER', label: 'Ik bied diensten aan', hint: 'Als dienstverlener' },
  { value: 'CUSTOMER', label: 'Ik plan een event', hint: 'Als klant' },
] as const;

interface WaitlistFormProps {
  initialType?: WaitlistType | null;
  /** Where the visitor came from (?ref= / utm_source), stored with the entry. */
  source?: string | null;
}

function WaitlistForm({ initialType = null, source = null }: WaitlistFormProps) {
  const [type, setType] = React.useState<WaitlistType | null>(initialType);
  const [categories, setCategories] = React.useState<string[]>([]);
  const [done, setDone] = React.useState<null | { name: string; alreadyRegistered: boolean }>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const submittedName = React.useRef('');

  const { run, pending, error, fieldErrors, clearErrors } = useAction(joinWaitlistAction, {
    onSuccess: (data) =>
      setDone({ name: submittedName.current, alreadyRegistered: data.alreadyRegistered }),
    toastError: false,
  });

  // Bring the first problem into view (matters on phones with long forms).
  React.useEffect(() => {
    const first = Object.keys(fieldErrors)[0];
    if (!first) return;
    const target = formRef.current?.querySelector<HTMLElement>(`#${first}, #${first}-group`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (target instanceof HTMLInputElement) target.focus({ preventScroll: true });
  }, [fieldErrors]);

  if (done) {
    return <WaitlistSuccess type={type ?? 'CUSTOMER'} {...done} />;
  }

  const isProvider = type === 'PROVIDER';

  const toggleCategory = (value: string) =>
    setCategories((current) =>
      current.includes(value) ? current.filter((item) => item !== value) : [...current, value]
    );

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!type) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '');
    submittedName.current = value('name');
    run({
      type,
      name: value('name'),
      email: value('email'),
      phone: value('phone'),
      company_name: value('company_name'),
      city: value('city'),
      website: value('website'),
      message: value('message'),
      hp_field: value('hp_field'),
      categories,
      source: source ?? undefined,
    });
  };

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-5" noValidate>
      <fieldset id="type-group">
        <legend className="text-sm font-semibold text-ink-900">Ik schrijf me in als</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {TYPES.map((option) => (
            <label
              key={option.value}
              className={cn(
                'flex cursor-pointer flex-col rounded-xl border p-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600 sm:p-4',
                type === option.value
                  ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600'
                  : 'border-ink-200 hover:border-ink-300'
              )}
            >
              <input
                type="radio"
                name="type"
                value={option.value}
                checked={type === option.value}
                onChange={() => {
                  setType(option.value);
                  clearErrors();
                }}
                className="sr-only"
              />
              <span className="text-xs font-medium text-ink-500">{option.hint}</span>
              <span className="font-bold text-ink-950">{option.label}</span>
            </label>
          ))}
        </div>
        {!type && <p className="mt-3 text-sm text-ink-500">Kies hierboven om verder te gaan.</p>}
      </fieldset>

      {type && (
        <>
          {isProvider && (
            <Field label="Bedrijfsnaam" htmlFor="company_name" error={fieldErrors.company_name}>
              <Input
                {...fieldProps('company_name', fieldErrors.company_name)}
                autoComplete="organization"
                placeholder="Bv. DJ Sound Events"
                maxLength={160}
                required
              />
            </Field>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <Field
              label={isProvider ? 'Naam contactpersoon' : 'Naam'}
              htmlFor="name"
              error={fieldErrors.name}
            >
              <Input
                {...fieldProps('name', fieldErrors.name)}
                autoComplete="name"
                maxLength={120}
                required
              />
            </Field>
            <Field label="E-mailadres" htmlFor="email" error={fieldErrors.email}>
              <Input
                {...fieldProps('email', fieldErrors.email)}
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={254}
                required
              />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Telefoonnummer" htmlFor="phone" optional error={fieldErrors.phone}>
              <Input
                {...fieldProps('phone', fieldErrors.phone)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+32 4xx xx xx xx"
                maxLength={30}
              />
            </Field>
            <Field
              label={isProvider ? 'Gemeente of regio' : 'Gemeente'}
              htmlFor="city"
              optional
              error={fieldErrors.city}
            >
              <Input
                {...fieldProps('city', fieldErrors.city)}
                autoComplete="address-level2"
                placeholder="Bv. Antwerpen"
                maxLength={120}
              />
            </Field>
          </div>

          {isProvider && (
            <>
              <fieldset id="categories-group">
                <legend className="text-sm font-semibold text-ink-900">
                  Welke diensten bied je aan?
                </legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {WAITLIST_CATEGORIES.map((category) => {
                    const selected = categories.includes(category.value);
                    return (
                      <label
                        key={category.value}
                        className={cn(
                          'inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600',
                          selected
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-ink-200 text-ink-700 hover:border-ink-300'
                        )}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          onChange={() => toggleCategory(category.value)}
                        />
                        {selected && <Check className="size-4" aria-hidden />}
                        {category.label}
                      </label>
                    );
                  })}
                </div>
                {fieldErrors.categories && (
                  <p role="alert" className="mt-2 text-sm font-medium text-danger-700">
                    {fieldErrors.categories}
                  </p>
                )}
              </fieldset>

              <Field
                label="Website of Instagram"
                htmlFor="website"
                optional
                error={fieldErrors.website}
              >
                <Input
                  {...fieldProps('website', fieldErrors.website)}
                  autoComplete="url"
                  placeholder="www.jouwbedrijf.be of @jouwbedrijf"
                  maxLength={300}
                />
              </Field>
            </>
          )}

          <Field
            label={isProvider ? 'Iets wat we moeten weten?' : 'Welk event plan je?'}
            htmlFor="message"
            optional
            error={fieldErrors.message}
          >
            <Textarea
              {...fieldProps('message', fieldErrors.message)}
              rows={3}
              maxLength={1000}
              placeholder={
                isProvider
                  ? 'Bv. je werkgebied, ervaring of wat je van een platform verwacht.'
                  : 'Bv. een trouw in juni, een verjaardag of een bedrijfsevent.'
              }
            />
          </Field>

          {/* Honeypot — hidden from people and assistive technology. */}
          <div className="hidden" aria-hidden>
            <label>
              Laat dit veld leeg
              <input name="hp_field" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          {error && Object.keys(fieldErrors).length === 0 && <Alert tone="danger">{error}</Alert>}

          <Button type="submit" size="lg" className="w-full" loading={pending}>
            {isProvider ? 'Schrijf mijn bedrijf in' : 'Zet me op de wachtlijst'}
          </Button>
          <p className="text-center text-xs leading-relaxed text-ink-500">
            Gratis en vrijblijvend. We gebruiken je gegevens alleen om je op de hoogte te houden
            over Eventiphy. Lees onze{' '}
            <Link href="/privacy" className="font-semibold underline underline-offset-2">
              privacyverklaring
            </Link>
            .
          </p>
        </>
      )}
    </form>
  );
}

function WaitlistSuccess({
  type,
  name,
  alreadyRegistered,
}: {
  type: WaitlistType;
  name: string;
  alreadyRegistered: boolean;
}) {
  const [copied, setCopied] = React.useState(false);
  const isProvider = type === 'PROVIDER';
  const firstName = name.trim().split(/\s+/)[0] ?? '';
  const shareUrl = () =>
    `${window.location.origin}/waitlist${isProvider ? '?type=dienstverlener' : ''}`;

  const shareText = isProvider
    ? 'Ik heb mijn zaak ingeschreven op Eventiphy, het platform voor events. Doe jij ook mee?'
    : 'Ik sta op de wachtlijst van Eventiphy, het platform om je event te plannen!';

  const steps = isProvider
    ? [
        'We bekijken je inschrijving.',
        'We nemen persoonlijk contact met je op om je profiel samen klaar te zetten.',
        'Daarna kunnen klanten je vinden en offertes aanvragen.',
      ]
    : [
        'Je staat op de lijst.',
        'We laten je per e-mail weten wanneer er nieuws is.',
        'Uitschrijven kan altijd, met een berichtje naar ons.',
      ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard not available */
    }
  };

  return (
    <div role="status" className="py-2">
      <div className="flex flex-col items-center text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-success-100 text-success-700">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink-950">
          {alreadyRegistered ? 'Je stond er al op' : 'Je staat op de lijst'}
          {firstName && `, ${firstName}`}!
        </h2>
        <p className="mt-2 max-w-sm text-ink-600">
          {alreadyRegistered
            ? 'We hebben je gegevens bijgewerkt. Je hoeft verder niets te doen.'
            : 'Bedankt voor je inschrijving.'}
        </p>
      </div>

      <div className="mt-6 rounded-xl bg-ink-50 p-4 sm:p-5">
        <p className="font-bold text-ink-950">Wat gebeurt er nu?</p>
        <ol className="mt-3 space-y-2.5">
          {steps.map((step, index) => (
            <li key={step} className="flex gap-3 text-sm text-ink-700">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-6">
        <p className="text-sm font-semibold text-ink-900">
          {isProvider ? 'Ken je collega-dienstverleners?' : 'Ken je iemand die een event plant?'}
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Button
            variant="outline"
            onClick={() =>
              window.open(
                `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl()}`)}`,
                '_blank',
                'noopener,noreferrer'
              )
            }
          >
            Delen via WhatsApp
          </Button>
          <Button variant="outline" onClick={copy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? 'Link gekopieerd' : 'Kopieer link'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export { WaitlistForm };
