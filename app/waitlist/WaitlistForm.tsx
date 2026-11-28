'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Container, Section } from '@/components/layout';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  CheckCircle,
  Users,
  Briefcase,
  Sparkles,
  Eye,
  MessageSquare,
  CalendarCheck,
  Copy,
  Check,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { WAITLIST_CATEGORIES, EMAIL_REGEX, type WaitlistType } from '@/lib/waitlist';

const inputClass =
  'w-full h-12 px-4 rounded-xl border-2 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-purple-400 transition-colors bg-white';

const PROVIDER_BENEFITS = [
  { icon: Eye, title: 'Als eerste zichtbaar', text: 'Je profiel staat klaar op het moment dat we lanceren.' },
  { icon: MessageSquare, title: 'Rechtstreeks aanvragen', text: 'Klanten vragen offertes aan zonder tussenpersoon.' },
  { icon: CalendarCheck, title: 'Agenda & beschikbaarheid', text: 'Toon wanneer je vrij bent en vermijd dubbele boekingen.' },
  { icon: Sparkles, title: 'Persoonlijk contact', text: 'We contacteren je zelf om je profiel samen op te zetten.' },
];

const CUSTOMER_BENEFITS = [
  { icon: Eye, title: 'Alles op één plek', text: 'Catering, muziek, fotografie, locatie en meer.' },
  { icon: MessageSquare, title: 'Snel offertes vergelijken', text: 'Vraag meerdere dienstverleners tegelijk aan.' },
  { icon: CalendarCheck, title: 'Meteen beschikbaarheid zien', text: 'Je ziet direct wie vrij is op jouw datum.' },
  { icon: Sparkles, title: 'Als eerste toegang', text: 'Je krijgt een bericht zodra Eventiphy live gaat.' },
];

type FieldErrors = Partial<Record<'type' | 'name' | 'email' | 'phone' | 'company_name' | 'categories' | 'consent', string>>;

interface Props {
  initialType: WaitlistType | null;
  source: string | null;
}

export function WaitlistForm({ initialType, source }: Props) {
  const [type, setType] = useState<WaitlistType | null>(initialType);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [city, setCity] = useState('');
  const [website, setWebsite] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<null | { alreadyRegistered: boolean }>(null);

  const isProvider = type === 'PROVIDER';
  const benefits = isProvider || type === null ? PROVIDER_BENEFITS : CUSTOMER_BENEFITS;

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  function toggleCategory(value: string) {
    clearFieldError('categories');
    setCategories((prev) => (prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value]));
  }

  function validate(): FieldErrors {
    const errs: FieldErrors = {};
    if (!type) errs.type = 'Kies of je klant of dienstverlener bent.';
    if (name.trim().length < 2) errs.name = 'Vul je naam in.';
    if (!EMAIL_REGEX.test(email.trim())) errs.email = 'Vul een geldig e-mailadres in.';
    if (phone.trim() && !/^[+()\d\s./-]{6,}$/.test(phone.trim())) errs.phone = 'Dit telefoonnummer lijkt niet te kloppen.';
    if (isProvider && !companyName.trim()) errs.company_name = 'Vul je bedrijfsnaam in.';
    if (isProvider && categories.length === 0) errs.categories = 'Kies minstens één dienst.';
    if (!consent) errs.consent = 'Ga akkoord om op de hoogte gehouden te worden.';
    return errs;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const errs = validate();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      const firstField = Object.keys(errs)[0];
      document.getElementById(`field-${firstField}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          name,
          email,
          phone,
          company_name: companyName,
          city,
          website,
          categories,
          message,
          consent,
          source,
          website_url: honeypot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setError(data.error || 'Er is iets misgegaan. Probeer het opnieuw.');
      } else {
        setResult({ alreadyRegistered: Boolean(data.alreadyRegistered) });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch {
      setError('Geen verbinding. Controleer je internet en probeer opnieuw.');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return <SuccessScreen name={name} type={type!} alreadyRegistered={result.alreadyRegistered} />;
  }

  return (
    <main className="min-h-screen">
      <Section background="gradient-hero" className="py-10 md:py-14">
        <Container className="py-0">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 border border-purple-200 text-purple-700 text-sm font-medium mb-4">
              <Sparkles className="w-4 h-4" /> Binnenkort live
            </span>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold gradient-text mb-3">
              {isProvider ? 'Groei je event-business met Eventiphy' : 'Join de wachtlijst'}
            </h1>
            <p className="text-lg md:text-xl text-gray-600">
              {isProvider
                ? 'Schrijf je gratis in als dienstverlener en wees erbij vanaf dag één.'
                : 'Eventiphy komt eraan. Meld je gratis aan en wees er als eerste bij.'}
            </p>
          </div>
        </Container>
      </Section>

      <Section className="py-8 md:py-12">
        <Container className="py-0">
          <div className="grid lg:grid-cols-[1fr_340px] gap-8 max-w-5xl mx-auto items-start">
            <Card className="p-5 sm:p-8 bg-white border-2 border-gray-100 rounded-3xl shadow-eventiphy-lg">
              <form onSubmit={handleSubmit} noValidate className="space-y-6">
                {/* Type selectie */}
                <fieldset id="field-type">
                  <legend className="text-sm font-semibold text-gray-700 mb-3">Ik ben een...</legend>
                  <div className="grid grid-cols-2 gap-3">
                    <TypeButton
                      active={type === 'PROVIDER'}
                      onClick={() => {
                        setType('PROVIDER');
                        clearFieldError('type');
                      }}
                      icon={Briefcase}
                      title="Dienstverlener"
                      subtitle="Ik bied diensten aan"
                    />
                    <TypeButton
                      active={type === 'CUSTOMER'}
                      onClick={() => {
                        setType('CUSTOMER');
                        clearFieldError('type');
                      }}
                      icon={Users}
                      title="Klant"
                      subtitle="Ik organiseer een event"
                    />
                  </div>
                  <FieldError message={fieldErrors.type} />
                </fieldset>

                {type && (
                  <>
                    {isProvider && (
                      <Field id="company_name" label="Bedrijfsnaam" required error={fieldErrors.company_name}>
                        <input
                          id="input-company_name"
                          type="text"
                          value={companyName}
                          onChange={(e) => {
                            setCompanyName(e.target.value);
                            clearFieldError('company_name');
                          }}
                          placeholder="Bv. DJ Sound Events"
                          autoComplete="organization"
                          maxLength={160}
                          className={`${inputClass} ${fieldErrors.company_name ? 'border-red-300' : 'border-gray-200'}`}
                        />
                      </Field>
                    )}

                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field id="name" label={isProvider ? 'Naam contactpersoon' : 'Naam'} required error={fieldErrors.name}>
                        <input
                          id="input-name"
                          type="text"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            clearFieldError('name');
                          }}
                          placeholder="Voornaam en achternaam"
                          autoComplete="name"
                          maxLength={120}
                          className={`${inputClass} ${fieldErrors.name ? 'border-red-300' : 'border-gray-200'}`}
                        />
                      </Field>
                      <Field id="email" label="E-mailadres" required error={fieldErrors.email}>
                        <input
                          id="input-email"
                          type="email"
                          inputMode="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearFieldError('email');
                          }}
                          placeholder="jouw@email.be"
                          autoComplete="email"
                          maxLength={200}
                          className={`${inputClass} ${fieldErrors.email ? 'border-red-300' : 'border-gray-200'}`}
                        />
                      </Field>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <Field id="phone" label="Telefoonnummer" optional error={fieldErrors.phone}>
                        <input
                          id="input-phone"
                          type="tel"
                          inputMode="tel"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            clearFieldError('phone');
                          }}
                          placeholder="+32 4xx xx xx xx"
                          autoComplete="tel"
                          maxLength={40}
                          className={`${inputClass} ${fieldErrors.phone ? 'border-red-300' : 'border-gray-200'}`}
                        />
                      </Field>
                      <Field id="city" label={isProvider ? 'Gemeente / regio' : 'Gemeente'} optional>
                        <input
                          id="input-city"
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Bv. Antwerpen"
                          autoComplete="address-level2"
                          maxLength={120}
                          className={`${inputClass} border-gray-200`}
                        />
                      </Field>
                    </div>

                    {isProvider && (
                      <>
                        <Field id="categories" label="Welke diensten bied je aan?" required error={fieldErrors.categories}>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {WAITLIST_CATEGORIES.map((cat) => {
                              const active = categories.includes(cat.value);
                              return (
                                <button
                                  key={cat.value}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => toggleCategory(cat.value)}
                                  className={`min-h-11 px-3 py-2 rounded-xl border-2 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
                                    active
                                      ? 'border-purple-500 bg-purple-50 text-purple-800'
                                      : 'border-gray-200 text-gray-600 hover:border-gray-300'
                                  }`}
                                >
                                  {active && <Check className="w-4 h-4 shrink-0" />}
                                  {cat.label}
                                </button>
                              );
                            })}
                          </div>
                        </Field>

                        <Field id="website" label="Website of Instagram" optional>
                          <input
                            id="input-website"
                            type="text"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            placeholder="www.jouwbedrijf.be of @jouwbedrijf"
                            autoComplete="url"
                            maxLength={300}
                            className={`${inputClass} border-gray-200`}
                          />
                        </Field>
                      </>
                    )}

                    <Field id="message" label={isProvider ? 'Iets wat we moeten weten?' : 'Welk event plan je?'} optional>
                      <textarea
                        id="input-message"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={
                          isProvider
                            ? 'Bv. je ervaring, werkgebied of wat je van een platform verwacht...'
                            : 'Bv. een trouw in juni, een verjaardagsfeest, een bedrijfsevent...'
                        }
                        rows={3}
                        maxLength={2000}
                        className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-purple-400 transition-colors resize-none"
                      />
                    </Field>

                    {/* Honeypot tegen spam-bots — onzichtbaar voor bezoekers */}
                    <div aria-hidden="true" className="absolute -left-[10000px] w-px h-px overflow-hidden">
                      <label>
                        Laat dit veld leeg
                        <input
                          type="text"
                          tabIndex={-1}
                          autoComplete="off"
                          value={honeypot}
                          onChange={(e) => setHoneypot(e.target.value)}
                        />
                      </label>
                    </div>

                    <div id="field-consent">
                      <label className="flex items-start gap-3 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={(e) => {
                            setConsent(e.target.checked);
                            clearFieldError('consent');
                          }}
                          className="mt-0.5 w-5 h-5 shrink-0 rounded accent-purple-600"
                        />
                        <span className="text-sm text-gray-600">
                          Ik ga akkoord dat Eventiphy mijn gegevens bewaart om me te contacteren over de lancering.
                          Lees onze{' '}
                          <Link href="/voorwaarden" target="_blank" className="text-purple-700 underline">
                            voorwaarden
                          </Link>
                          . Uitschrijven kan altijd.
                        </span>
                      </label>
                      <FieldError message={fieldErrors.consent} />
                    </div>

                    {error && (
                      <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                        {error}
                      </p>
                    )}

                    <Button
                      type="submit"
                      disabled={loading}
                      className="w-full h-12 rounded-xl gradient-brand text-white font-semibold text-base shadow-eventiphy hover:opacity-90 transition-opacity disabled:opacity-60"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Bezig met inschrijven...
                        </>
                      ) : (
                        <>
                          {isProvider ? 'Schrijf mijn bedrijf in' : 'Schrijf me in'}
                          <ArrowRight className="w-5 h-5 ml-2" />
                        </>
                      )}
                    </Button>
                    <p className="text-xs text-center text-gray-400 -mt-2">Gratis en vrijblijvend · duurt minder dan 1 minuut</p>
                  </>
                )}
              </form>
            </Card>

            <aside className="space-y-3">
              <h2 className="text-lg font-bold text-gray-900">
                {isProvider || type === null ? 'Waarom dienstverleners aansluiten' : 'Waarom Eventiphy'}
              </h2>
              {benefits.map((b) => (
                <div key={b.title} className="flex gap-3 p-4 rounded-2xl bg-white border-2 border-gray-100">
                  <div className="w-10 h-10 rounded-xl gradient-brand flex items-center justify-center shrink-0">
                    <b.icon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900 text-sm">{b.title}</p>
                    <p className="text-sm text-gray-600">{b.text}</p>
                  </div>
                </div>
              ))}
            </aside>
          </div>
        </Container>
      </Section>
    </main>
  );
}

function TypeButton({
  active,
  onClick,
  icon: Icon,
  title,
  subtitle,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-4 rounded-2xl border-2 transition-colors text-left ${
        active ? 'border-purple-500 bg-purple-50 text-purple-800' : 'border-gray-200 text-gray-600 hover:border-gray-300'
      }`}
    >
      <Icon className="w-6 h-6 shrink-0" />
      <div>
        <p className="font-semibold text-sm sm:text-base">{title}</p>
        <p className="text-xs opacity-75">{subtitle}</p>
      </div>
    </button>
  );
}

function Field({
  id,
  label,
  required,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div id={`field-${id}`}>
      <label htmlFor={`input-${id}`} className="block text-sm font-semibold text-gray-700 mb-1.5">
        {label} {required && <span className="text-red-500">*</span>}
        {optional && <span className="text-gray-400 font-normal text-xs">(optioneel)</span>}
      </label>
      {children}
      <FieldError message={error} />
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-sm text-red-600">{message}</p>;
}

function SuccessScreen({
  name,
  type,
  alreadyRegistered,
}: {
  name: string;
  type: WaitlistType;
  alreadyRegistered: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const firstName = name.trim().split(' ')[0];
  const isProvider = type === 'PROVIDER';
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/waitlist${isProvider ? '?type=dienstverlener' : ''}`
      : 'https://eventiphy.be/waitlist';
  const shareText = isProvider
    ? 'Ik heb mijn bedrijf ingeschreven op Eventiphy, het nieuwe platform voor events. Doe jij ook mee?'
    : 'Ik sta op de wachtlijst van Eventiphy, het nieuwe platform om je event te plannen!';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* negeren */
    }
  }

  const steps = isProvider
    ? [
        'We bekijken je inschrijving.',
        'We nemen persoonlijk contact met je op om je profiel klaar te zetten.',
        'Bij de lancering sta je meteen online voor klanten.',
      ]
    : [
        'Je staat op de lijst.',
        'We houden je via e-mail op de hoogte van de lancering.',
        'Je krijgt als een van de eersten toegang.',
      ];

  return (
    <main className="min-h-screen">
      <Section background="gradient-hero" className="py-12 md:py-16">
        <Container className="py-0">
          <div className="max-w-xl mx-auto text-center">
            <div className="w-16 h-16 rounded-2xl gradient-brand flex items-center justify-center mx-auto mb-6 shadow-eventiphy">
              <CheckCircle className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-3xl md:text-4xl font-bold gradient-text mb-3">
              {alreadyRegistered ? `Je stond er al op, ${firstName}!` : `Je staat op de lijst, ${firstName}!`}
            </h1>
            <p className="text-gray-600 text-lg">
              {alreadyRegistered
                ? 'We hebben je gegevens bijgewerkt. Je hoeft verder niets te doen.'
                : 'Bedankt voor je inschrijving. We houden je op de hoogte zodra Eventiphy live gaat.'}
            </p>
          </div>
        </Container>
      </Section>

      <Section className="py-8 md:py-12">
        <Container className="py-0">
          <div className="max-w-xl mx-auto space-y-6">
            <Card className="p-6 bg-white border-2 border-gray-100 rounded-3xl">
              <h2 className="font-bold text-gray-900 mb-4">Wat gebeurt er nu?</h2>
              <ol className="space-y-3">
                {steps.map((step, i) => (
                  <li key={step} className="flex gap-3 items-start">
                    <span className="w-7 h-7 rounded-full gradient-brand text-white text-sm font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-gray-700 pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>
            </Card>

            <Card className="p-6 bg-white border-2 border-gray-100 rounded-3xl">
              <h2 className="font-bold text-gray-900 mb-1">
                {isProvider ? 'Ken je collega-dienstverleners?' : 'Ken je iemand die een event plant?'}
              </h2>
              <p className="text-sm text-gray-600 mb-4">Deel Eventiphy en help ons groeien.</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center h-11 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700 transition-colors"
                >
                  Delen via WhatsApp
                </a>
                <button
                  type="button"
                  onClick={copyLink}
                  className="flex-1 inline-flex items-center justify-center gap-2 h-11 rounded-xl border-2 border-gray-200 text-gray-700 font-semibold hover:bg-gray-50 transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Link gekopieerd' : 'Kopieer link'}
                </button>
              </div>
            </Card>

            <div className="text-center">
              <Link href="/" className="text-purple-700 font-semibold hover:underline">
                Terug naar de homepage
              </Link>
            </div>
          </div>
        </Container>
      </Section>
    </main>
  );
}
