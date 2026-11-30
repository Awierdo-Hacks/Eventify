'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Archive,
  Award,
  Briefcase,
  Check,
  Copy,
  Download,
  Globe,
  Link2,
  ListChecks,
  LogOut,
  Mail,
  MapPin,
  PartyPopper,
  Phone,
  Plus,
  Presentation,
  Search,
  StickyNote,
  Trash2,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, fieldProps } from '@/components/ui/field';
import { Input, Select, Textarea } from '@/components/ui/input';
import { StatCard } from '@/components/ui/stat-card';
import { useAction } from '@/hooks/use-action';
import { cn } from '@/lib/utils';
import {
  addWaitlistEntryAction,
  backupWaitlistNowAction,
  deleteWaitlistEntryAction,
  updateWaitlistEntryAction,
  waitlistLogoutAction,
} from '@/features/waitlist/actions';
import {
  EARLYBIRD_LIMIT,
  WAITLIST_CATEGORIES,
  WAITLIST_STATUSES,
  statusMeta,
  type WaitlistBackupView,
  type WaitlistEntryView,
  type WaitlistStatus,
  type WaitlistType,
} from '@/features/waitlist/constants';

const CATEGORY_LABEL = new Map(WAITLIST_CATEGORIES.map((c) => [c.value, c.label]));
const categoryLabel = (value: string) => CATEGORY_LABEL.get(value) ?? value;

type TypeFilter = 'ALL' | 'EARLYBIRD' | WaitlistType;

const dateFormat = new Intl.DateTimeFormat('nl-BE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Brussels',
});

function websiteHref(value: string) {
  if (value.startsWith('@')) return `https://instagram.com/${value.slice(1)}`;
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value}`;
}

function whatsappHref(phone: string) {
  let digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  else if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `32${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

interface WaitlistDashboardProps {
  entries: WaitlistEntryView[];
  backups?: WaitlistBackupView[];
  /** Shows a log-out button for the separate waitlist account. */
  standalone?: boolean;
}

function WaitlistDashboard({
  entries: serverEntries,
  backups = [],
  standalone,
}: WaitlistDashboardProps) {
  const router = useRouter();
  // Local copy for instant feedback; replaced whenever the server sends fresh data.
  const [entries, setEntries] = React.useState(serverEntries);
  const [lastServerEntries, setLastServerEntries] = React.useState(serverEntries);
  if (serverEntries !== lastServerEntries) {
    setLastServerEntries(serverEntries);
    setEntries(serverEntries);
  }
  const [now] = React.useState(() => Date.now());

  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<WaitlistStatus | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = React.useState('ALL');
  const [query, setQuery] = React.useState('');
  const [presentation, setPresentation] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const [copied, setCopied] = React.useState<'link' | 'emails' | null>(null);

  const providers = entries.filter((entry) => entry.type === 'PROVIDER');
  const customers = entries.length - providers.length;
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const lastWeek = entries.filter((entry) => Date.parse(entry.created_at) >= weekAgo).length;
  const onboarded = providers.filter((entry) => entry.status === 'ONBOARDED').length;
  const earlybirds = entries.filter((entry) => entry.earlybird).length;

  const statusCounts = new Map<string, number>();
  for (const entry of entries)
    statusCounts.set(entry.status, (statusCounts.get(entry.status) ?? 0) + 1);

  const perCategory = new Map<string, number>();
  for (const entry of providers)
    for (const category of entry.categories)
      perCategory.set(category, (perCategory.get(category) ?? 0) + 1);
  const breakdown = [...perCategory.entries()].sort((a, b) => b[1] - a[1]);
  const maxCategory = breakdown[0]?.[1] ?? 1;

  const needle = query.trim().toLowerCase();
  const filtered = entries.filter((entry) => {
    if (
      typeFilter === 'EARLYBIRD'
        ? !entry.earlybird
        : typeFilter !== 'ALL' && entry.type !== typeFilter
    )
      return false;
    if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
    if (categoryFilter !== 'ALL' && !entry.categories.includes(categoryFilter)) return false;
    if (!needle) return true;
    return [
      entry.name,
      entry.email,
      entry.company_name,
      entry.city,
      entry.phone,
      entry.website,
      entry.message,
      entry.admin_notes,
      entry.earlybird_code,
    ].some((value) => value?.toLowerCase().includes(needle));
  });
  const filtersActive =
    typeFilter !== 'ALL' || statusFilter !== 'ALL' || categoryFilter !== 'ALL' || needle !== '';

  const flash = (what: 'link' | 'emails') => {
    setCopied(what);
    setTimeout(() => setCopied(null), 2000);
  };

  const copyAcquisitionLink = async () => {
    await navigator.clipboard
      .writeText(`${window.location.origin}/waitlist?type=dienstverlener&ref=acquisitie`)
      .catch(() => {});
    flash('link');
  };

  const copyEmails = async () => {
    await navigator.clipboard
      .writeText([...new Set(filtered.map((entry) => entry.email))].join('; '))
      .catch(() => {});
    flash('emails');
  };

  const logout = useAction(waitlistLogoutAction, { onSuccess: () => router.refresh() });

  const patchLocal = (id: string, patch: Partial<WaitlistEntryView>) =>
    setEntries((list) => list.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)));

  const resetFilters = () => {
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setQuery('');
  };

  return (
    <div>
      <header className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-ink-950 sm:text-3xl">Wachtlijst</h1>
          <p className="mt-1 text-ink-600">
            {entries.length} aanmeldingen, waarvan {providers.length} dienstverleners.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={presentation ? 'primary' : 'outline'}
            onClick={() => setPresentation((value) => !value)}
            aria-pressed={presentation}
            title="Verbergt contactgegevens en notities, zodat je de lijst veilig kan tonen"
          >
            <Presentation aria-hidden />
            {presentation ? 'Presentatie aan' : 'Presentatiemodus'}
          </Button>
          {!presentation && (
            <>
              <Button variant="gradient" onClick={() => setAdding(true)}>
                <Plus aria-hidden /> Toevoegen
              </Button>
              <Button
                variant="outline"
                onClick={copyAcquisitionLink}
                title="Link naar het inschrijfformulier, meteen ingesteld op dienstverlener"
              >
                {copied === 'link' ? <Check aria-hidden /> : <Link2 aria-hidden />}
                {copied === 'link' ? 'Gekopieerd' : 'Acquisitielink'}
              </Button>
              {entries.length > 0 && (
                <Button asChild variant="outline">
                  <a href="/api/admin/waitlist/export" download>
                    <Download aria-hidden /> Excel
                  </a>
                </Button>
              )}
              {standalone && (
                <Button
                  variant="ghost"
                  onClick={() => logout.run(undefined)}
                  loading={logout.pending}
                  aria-label="Uitloggen"
                  title="Uitloggen"
                >
                  <LogOut aria-hidden />
                </Button>
              )}
            </>
          )}
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-6">
        <StatCard label="Totaal" value={entries.length} icon={ListChecks} />
        <StatCard label="Dienstverleners" value={providers.length} icon={Briefcase} />
        <StatCard
          label="Founding partners"
          value={`${earlybirds}/${EARLYBIRD_LIMIT}`}
          icon={Award}
          hint={`Nog ${Math.max(0, EARLYBIRD_LIMIT - earlybirds)} vrij`}
          highlight
        />
        <StatCard label="Klanten" value={customers} icon={PartyPopper} />
        <StatCard label="Laatste 7 dagen" value={lastWeek} icon={TrendingUp} />
        <StatCard label="Aangesloten" value={onboarded} icon={UserCheck} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section
          className="rounded-xl border border-ink-200 bg-surface p-5 shadow-xs sm:p-6"
          aria-labelledby="pipeline-title"
        >
          <h2 id="pipeline-title" className="font-bold text-ink-950">
            Opvolging
          </h2>
          <ul className="mt-4 space-y-1.5">
            {WAITLIST_STATUSES.map((status) => {
              const count = statusCounts.get(status.value) ?? 0;
              const active = statusFilter === status.value;
              return (
                <li key={status.value}>
                  <button
                    type="button"
                    onClick={() => setStatusFilter(active ? 'ALL' : status.value)}
                    aria-pressed={active}
                    className={cn(
                      'grid w-full grid-cols-[8.5rem_1fr_2rem] items-center gap-3 rounded-lg p-1.5 text-left text-sm transition-colors',
                      active ? 'bg-brand-50 ring-1 ring-brand-300' : 'hover:bg-ink-50'
                    )}
                  >
                    <Badge tone={status.tone} className="justify-center">
                      {status.label}
                    </Badge>
                    <span className="h-2.5 overflow-hidden rounded-full bg-ink-100" aria-hidden>
                      <span
                        className="block h-full rounded-full bg-brand-500"
                        style={{
                          width: `${entries.length ? (count / entries.length) * 100 : 0}%`,
                        }}
                      />
                    </span>
                    <span className="text-right font-bold tabular-nums text-ink-950">{count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          className="rounded-xl border border-ink-200 bg-surface p-5 shadow-xs sm:p-6"
          aria-labelledby="categories-title"
        >
          <h2 id="categories-title" className="font-bold text-ink-950">
            Diensten van dienstverleners
          </h2>
          {breakdown.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">Nog geen dienstverleners ingeschreven.</p>
          ) : (
            <ul className="mt-4 space-y-1.5">
              {breakdown.map(([category, count]) => {
                const active = categoryFilter === category;
                return (
                  <li key={category}>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter(active ? 'ALL' : category)}
                      aria-pressed={active}
                      className={cn(
                        'grid w-full grid-cols-[8.5rem_1fr_2rem] items-center gap-3 rounded-lg p-1.5 text-left text-sm transition-colors sm:grid-cols-[11rem_1fr_2rem]',
                        active ? 'bg-brand-50 ring-1 ring-brand-300' : 'hover:bg-ink-50'
                      )}
                    >
                      <span className="truncate font-medium text-ink-800">
                        {categoryLabel(category)}
                      </span>
                      <span className="h-2.5 overflow-hidden rounded-full bg-ink-100" aria-hidden>
                        <span
                          className="block h-full rounded-full bg-brand-500"
                          style={{ width: `${(count / maxCategory) * 100}%` }}
                        />
                      </span>
                      <span className="text-right font-bold tabular-nums text-ink-950">
                        {count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-ink-200 bg-surface p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-400"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Zoek op naam, bedrijf, e-mail, gemeente…"
              aria-label="Zoeken"
              className="pl-10"
            />
          </div>
          <div className="flex gap-1 rounded-lg bg-ink-100 p-1" role="group" aria-label="Type">
            {(
              [
                ['ALL', 'Alle'],
                ['PROVIDER', 'Dienstverleners'],
                ['EARLYBIRD', 'Earlybird'],
                ['CUSTOMER', 'Klanten'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTypeFilter(value)}
                aria-pressed={typeFilter === value}
                className={cn(
                  'h-9 flex-1 whitespace-nowrap rounded-md px-3 text-sm font-semibold transition-colors',
                  typeFilter === value
                    ? 'bg-surface text-brand-700 shadow-xs'
                    : 'text-ink-600 hover:text-ink-950'
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as WaitlistStatus | 'ALL')}
            aria-label="Status"
            className="sm:w-48"
          >
            <option value="ALL">Alle statussen</option>
            {WAITLIST_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </Select>
          <Select
            value={categoryFilter}
            onChange={(event) => setCategoryFilter(event.target.value)}
            aria-label="Dienst"
            className="sm:w-56"
          >
            <option value="ALL">Alle diensten</option>
            {WAITLIST_CATEGORIES.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </Select>
          <div className="hidden flex-1 sm:block" />
          {!presentation && filtered.length > 0 && (
            <Button variant="outline" onClick={copyEmails}>
              {copied === 'emails' ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied === 'emails'
                ? 'Gekopieerd'
                : `Kopieer ${filtered.length} e-mailadres${filtered.length === 1 ? '' : 'sen'}`}
            </Button>
          )}
          {filtersActive && (
            <Button variant="ghost" onClick={resetFilters}>
              <X aria-hidden /> Filters wissen
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-ink-500" aria-live="polite">
          {filtered.length} van {entries.length} getoond
        </p>
      </section>

      <div className="mt-4 space-y-3">
        {filtered.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            title={entries.length === 0 ? 'Nog geen aanmeldingen' : 'Geen resultaten'}
            description={
              entries.length === 0
                ? 'Deel de acquisitielink of voeg zelf iemand toe.'
                : 'Pas de filters aan om meer te zien.'
            }
          />
        ) : (
          filtered.map((entry) => (
            <EntryCard
              key={entry.id}
              entry={entry}
              presentation={presentation}
              onChange={(patch) => patchLocal(entry.id, patch)}
              onDeleted={() => setEntries((list) => list.filter((item) => item.id !== entry.id))}
            />
          ))
        )}
      </div>

      {!presentation && <BackupPanel backups={backups} />}

      <AddEntryDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}

function EntryCard({
  entry,
  presentation,
  onChange,
  onDeleted,
}: {
  entry: WaitlistEntryView;
  presentation: boolean;
  onChange: (patch: Partial<WaitlistEntryView>) => void;
  onDeleted: () => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [notes, setNotes] = React.useState(entry.admin_notes ?? '');
  const [confirming, setConfirming] = React.useState(false);
  const isProvider = entry.type === 'PROVIDER';
  const status = statusMeta(entry.status);
  const hidden = presentation ? 'select-none blur-sm pointer-events-none' : '';

  const saveNotes = useAction(updateWaitlistEntryAction, {
    successMessage: 'Notitie opgeslagen.',
    onSuccess: () => {
      onChange({ admin_notes: notes.trim() || null });
      setEditing(false);
    },
  });
  const remove = useAction(deleteWaitlistEntryAction, {
    onSuccess: () => {
      setConfirming(false);
      onDeleted();
    },
  });

  // Optimistic: show the new status at once, roll back if saving fails.
  const changeStatus = async (value: WaitlistStatus) => {
    const previous = entry.status;
    onChange({ status: value });
    const result = await updateWaitlistEntryAction({ id: entry.id, status: value }).catch(() => ({
      ok: false as const,
      error: 'Opslaan mislukt. Probeer opnieuw.',
    }));
    if (!result.ok) {
      onChange({ status: previous });
      toast.error(result.error);
    }
  };

  return (
    <article className="rounded-xl border border-ink-200 bg-surface p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-ink-950">
              {isProvider && entry.company_name ? entry.company_name : entry.name}
            </h3>
            <Badge tone={isProvider ? 'brand' : 'neutral'}>
              {isProvider ? 'Dienstverlener' : 'Klant'}
            </Badge>
            {entry.earlybird && (
              <Badge tone="success">
                <Award aria-hidden /> Founding partner #{entry.earlybird_position}
              </Badge>
            )}
            {entry.earlybird_code && (
              <span
                className={cn(
                  'rounded-md bg-ink-100 px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-ink-800',
                  hidden
                )}
                title="Earlybird-code"
              >
                {entry.earlybird_code}
              </span>
            )}
            {presentation && <Badge tone={status.tone}>{status.label}</Badge>}
          </div>
          {isProvider && entry.company_name && <p className="text-sm text-ink-600">{entry.name}</p>}

          {entry.categories.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {entry.categories.map((category) => (
                <Badge key={category} tone="outline">
                  {categoryLabel(category)}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-600">
            <a
              href={`mailto:${entry.email}`}
              className={cn(
                'inline-flex items-center gap-1.5 break-all hover:text-brand-700',
                hidden
              )}
            >
              <Mail className="size-3.5 shrink-0" aria-hidden /> {entry.email}
            </a>
            {entry.phone && (
              <span className={cn('inline-flex items-center gap-1.5', hidden)}>
                <Phone className="size-3.5 shrink-0" aria-hidden />
                <a href={`tel:${entry.phone.replace(/\s/g, '')}`} className="hover:text-brand-700">
                  {entry.phone}
                </a>
                <a
                  href={whatsappHref(entry.phone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-success-700 hover:underline"
                >
                  WhatsApp
                </a>
              </span>
            )}
            {entry.city && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5 shrink-0" aria-hidden /> {entry.city}
              </span>
            )}
            {entry.website && (
              <a
                href={websiteHref(entry.website)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 break-all hover:text-brand-700"
              >
                <Globe className="size-3.5 shrink-0" aria-hidden /> {entry.website}
              </a>
            )}
          </div>

          {entry.message && (
            <p className="whitespace-pre-line rounded-lg bg-ink-50 px-3 py-2 text-sm text-ink-700">
              “{entry.message}”
            </p>
          )}

          {!presentation &&
            (editing ? (
              <div className="space-y-2">
                <Textarea
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  autoFocus
                  aria-label="Notitie"
                  placeholder="Bv. gebeld op 3/12, terugbellen na de feestdagen."
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => saveNotes.run({ id: entry.id, admin_notes: notes })}
                    loading={saveNotes.pending}
                  >
                    Opslaan
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNotes(entry.admin_notes ?? '');
                      setEditing(false);
                    }}
                  >
                    Annuleren
                  </Button>
                </div>
              </div>
            ) : entry.admin_notes ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="flex w-full gap-2 whitespace-pre-line rounded-lg border border-sun-200 bg-sun-50 px-3 py-2 text-left text-sm text-sun-900 hover:bg-sun-100"
              >
                <StickyNote className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {entry.admin_notes}
              </button>
            ) : null)}
        </div>

        <div className="flex items-center gap-2 md:w-48 md:flex-col md:items-end">
          {!presentation && (
            <Select
              value={entry.status}
              onChange={(event) => changeStatus(event.target.value as WaitlistStatus)}
              aria-label={`Status van ${entry.company_name || entry.name}`}
              className="h-9 flex-1 text-sm md:w-full md:flex-none"
            >
              {WAITLIST_STATUSES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          )}
          <p className="whitespace-nowrap text-right text-xs text-ink-500">
            {dateFormat.format(new Date(entry.created_at))}
            {entry.source && !presentation && <span className="block">via {entry.source}</span>}
          </p>
          {!presentation && (
            <div className="flex gap-1">
              {!editing && (
                <Button
                  size="icon-sm"
                  variant="outline"
                  onClick={() => setEditing(true)}
                  aria-label={entry.admin_notes ? 'Notitie bewerken' : 'Notitie toevoegen'}
                  title={entry.admin_notes ? 'Notitie bewerken' : 'Notitie toevoegen'}
                >
                  <StickyNote aria-hidden />
                </Button>
              )}
              <Button
                size="icon-sm"
                variant="danger-outline"
                onClick={() => setConfirming(true)}
                aria-label="Verwijderen"
                title="Verwijderen"
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Aanmelding verwijderen?"
        description={
          entry.earlybird
            ? `${entry.company_name || entry.name} wordt definitief verwijderd. Earlybird-plaats #${entry.earlybird_position} komt dan weer vrij; de code ${entry.earlybird_code} wordt nooit opnieuw uitgegeven.`
            : `${entry.company_name || entry.name} wordt definitief van de wachtlijst verwijderd.`
        }
        confirmLabel="Verwijderen"
        tone="danger"
        pending={remove.pending}
        onConfirm={() => remove.run({ id: entry.id })}
      />
    </article>
  );
}

function BackupPanel({ backups }: { backups: WaitlistBackupView[] }) {
  const backup = useAction(backupWaitlistNowAction);
  const latest = backups[0];
  return (
    <section
      className="mt-8 rounded-xl border border-ink-200 bg-surface p-5 shadow-xs sm:p-6"
      aria-labelledby="backups-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="backups-title" className="flex items-center gap-2 font-bold text-ink-950">
            <Archive className="size-4 text-ink-500" aria-hidden /> Back-ups
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Elke nacht wordt automatisch een volledige kopie van de wachtlijst bewaard (90 dagen).
            {latest
              ? ` Laatste: ${dateFormat.format(new Date(latest.created_at))}.`
              : ' Er is nog geen back-up.'}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => backup.run(undefined)}
          loading={backup.pending}
        >
          Nu back-up maken
        </Button>
      </div>
      {backups.length > 0 && (
        <ul className="mt-4 divide-y divide-ink-100 text-sm">
          {backups.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="text-ink-700">
                {dateFormat.format(new Date(item.created_at))} · {item.entry_count} aanmeldingen
                {item.offsite && <span className="text-ink-500"> · ook extern bewaard</span>}
              </span>
              <span className="flex gap-3">
                <a
                  href={`/api/admin/waitlist/backups/${item.id}`}
                  className="font-semibold text-brand-700 hover:underline"
                  download
                >
                  Excel
                </a>
                <a
                  href={`/api/admin/waitlist/backups/${item.id}?format=json`}
                  className="font-semibold text-brand-700 hover:underline"
                  download
                >
                  JSON
                </a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function AddEntryDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [type, setType] = React.useState<WaitlistType>('PROVIDER');
  const [categories, setCategories] = React.useState<string[]>([]);
  const formRef = React.useRef<HTMLFormElement>(null);
  const add = useAction(addWaitlistEntryAction, {
    onSuccess: () => {
      formRef.current?.reset();
      setCategories([]);
      onOpenChange(false);
    },
  });
  const errors = add.fieldErrors;
  const isProvider = type === 'PROVIDER';

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? '');
    add.run({
      type,
      company_name: value('add-company'),
      name: value('add-name'),
      email: value('add-email'),
      phone: value('add-phone'),
      city: value('add-city'),
      website: value('add-website'),
      categories,
      status: value('add-status') as WaitlistStatus,
      admin_notes: value('add-notes'),
    });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !add.pending && onOpenChange(next)}>
      <DialogContent size="lg">
        <form ref={formRef} onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <DialogHeader>
            <DialogTitle>Aanmelding toevoegen</DialogTitle>
            <DialogDescription>
              Bijvoorbeeld een dienstverlener die je op een beurs of aan de telefoon sprak.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div
              className="flex w-fit gap-1 rounded-lg bg-ink-100 p-1"
              role="group"
              aria-label="Type"
            >
              {(['PROVIDER', 'CUSTOMER'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setType(value)}
                  aria-pressed={type === value}
                  className={cn(
                    'h-9 rounded-md px-4 text-sm font-semibold',
                    type === value ? 'bg-surface text-brand-700 shadow-xs' : 'text-ink-600'
                  )}
                >
                  {value === 'PROVIDER' ? 'Dienstverlener' : 'Klant'}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {isProvider && (
                <Field label="Bedrijfsnaam" htmlFor="add-company" error={errors.company_name}>
                  <Input {...fieldProps('add-company', errors.company_name)} />
                </Field>
              )}
              <Field label="Naam contactpersoon" htmlFor="add-name" error={errors.name}>
                <Input {...fieldProps('add-name', errors.name)} />
              </Field>
              <Field label="E-mailadres" htmlFor="add-email" error={errors.email}>
                <Input {...fieldProps('add-email', errors.email)} type="email" />
              </Field>
              <Field label="Telefoon" htmlFor="add-phone" optional error={errors.phone}>
                <Input {...fieldProps('add-phone', errors.phone)} type="tel" />
              </Field>
              <Field label="Gemeente of regio" htmlFor="add-city" optional>
                <Input {...fieldProps('add-city')} />
              </Field>
              {isProvider && (
                <Field label="Website of Instagram" htmlFor="add-website" optional>
                  <Input {...fieldProps('add-website')} />
                </Field>
              )}
              <Field label="Status" htmlFor="add-status">
                <Select id="add-status" name="add-status" defaultValue="CONTACTED">
                  {WAITLIST_STATUSES.map((status) => (
                    <option key={status.value} value={status.value}>
                      {status.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            {isProvider && (
              <fieldset>
                <legend className="text-sm font-semibold text-ink-900">Diensten</legend>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {WAITLIST_CATEGORIES.map((category) => {
                    const selected = categories.includes(category.value);
                    return (
                      <button
                        key={category.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setCategories((current) =>
                            selected
                              ? current.filter((item) => item !== category.value)
                              : [...current, category.value]
                          )
                        }
                        className={cn(
                          'rounded-full border px-3 py-1 text-xs font-semibold',
                          selected
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-ink-200 text-ink-700 hover:border-ink-300'
                        )}
                      >
                        {category.label}
                      </button>
                    );
                  })}
                </div>
                {errors.categories && (
                  <p role="alert" className="mt-2 text-sm font-medium text-danger-700">
                    {errors.categories}
                  </p>
                )}
              </fieldset>
            )}
            <Field
              label="Notitie"
              htmlFor="add-notes"
              optional
              hint="Alleen zichtbaar voor beheer."
            >
              <Textarea {...fieldProps('add-notes', undefined, true)} rows={2} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuleren
            </Button>
            <Button type="submit" loading={add.pending}>
              Opslaan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { WaitlistDashboard };
