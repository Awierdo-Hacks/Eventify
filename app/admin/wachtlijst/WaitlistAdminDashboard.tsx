'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Download,
  LogOut,
  Users,
  Briefcase,
  List,
  Search,
  Plus,
  X,
  Mail,
  Phone,
  MapPin,
  Globe,
  Trash2,
  Link2,
  Check,
  Presentation,
  RefreshCw,
  TrendingUp,
  StickyNote,
  Loader2,
  Copy,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  TYPE_LABELS,
  WAITLIST_CATEGORIES,
  WAITLIST_STATUSES,
  type WaitlistEntryDTO,
  type WaitlistStatus,
} from '@/lib/waitlist';

const STATUS_MAP = Object.fromEntries(WAITLIST_STATUSES.map((s) => [s.value, s]));

type TypeFilter = 'ALL' | 'PROVIDER' | 'CUSTOMER';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('nl-BE', { day: 'numeric', month: 'short', year: 'numeric' });
}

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

function exportCSV(entries: WaitlistEntryDTO[]) {
  const headers = [
    'Datum', 'Type', 'Bedrijf', 'Naam', 'E-mail', 'Telefoon', 'Gemeente', 'Website',
    'Diensten', 'Status', 'Bericht', 'Notities', 'Bron', 'Toestemming',
  ];
  const rows = entries.map((e) => [
    new Date(e.created_at).toLocaleString('nl-BE'),
    TYPE_LABELS[e.type] ?? e.type,
    e.company_name ?? '',
    e.name,
    e.email,
    e.phone ?? '',
    e.city ?? '',
    e.website ?? '',
    e.categories.map((c) => CATEGORY_LABELS[c] ?? c).join(', '),
    STATUS_MAP[e.status]?.label ?? e.status,
    e.message ?? '',
    e.admin_notes ?? '',
    e.source ?? '',
    e.marketing_consent ? 'Ja' : 'Nee',
  ]);
  // Puntkomma + BOM: opent correct in Excel met Belgische/Nederlandse instellingen.
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `eventiphy-wachtlijst-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function WaitlistAdminDashboard({ initialEntries }: { initialEntries: WaitlistEntryDTO[] }) {
  const router = useRouter();
  const [entries, setEntries] = useState(initialEntries);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<WaitlistStatus | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');
  const [presentation, setPresentation] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [emailsCopied, setEmailsCopied] = useState(false);
  const [actionError, setActionError] = useState('');

  const providers = entries.filter((e) => e.type === 'PROVIDER');
  const customers = entries.filter((e) => e.type === 'CUSTOMER');
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const lastWeek = entries.filter((e) => new Date(e.created_at).getTime() >= weekAgo).length;
  const onboarded = providers.filter((e) => e.status === 'ONBOARDED').length;

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const e of entries) counts[e.status] = (counts[e.status] ?? 0) + 1;
    return counts;
  }, [entries]);

  const sortedCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    providers.forEach((p) => p.categories.forEach((c) => (counts[c] = (counts[c] ?? 0) + 1)));
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [providers]);
  const maxCategory = sortedCategories[0]?.[1] ?? 1;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (typeFilter !== 'ALL' && e.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
      if (categoryFilter !== 'ALL' && !e.categories.includes(categoryFilter)) return false;
      if (!q) return true;
      return [e.name, e.email, e.company_name, e.city, e.phone, e.website, e.message, e.admin_notes]
        .some((v) => v?.toLowerCase().includes(q));
    });
  }, [entries, typeFilter, statusFilter, categoryFilter, query]);

  const filtersActive = typeFilter !== 'ALL' || statusFilter !== 'ALL' || categoryFilter !== 'ALL' || query !== '';

  async function refresh() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/waitlist', { cache: 'no-store' });
      if (res.status === 401) return router.refresh();
      const data = await res.json();
      if (data.entries) setEntries(data.entries);
    } finally {
      setRefreshing(false);
    }
  }

  async function logout() {
    await fetch('/api/waitlist/admin/logout', { method: 'POST' });
    router.refresh();
  }

  async function updateEntry(
    id: string,
    patch: Partial<Pick<WaitlistEntryDTO, 'status' | 'admin_notes'>>
  ): Promise<boolean> {
    setActionError('');
    const previous = entries;
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    const res = await fetch(`/api/waitlist/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setEntries(previous);
      if (res.status === 401) {
        router.refresh();
        return false;
      }
      setActionError('Opslaan mislukt. Probeer opnieuw.');
      return false;
    }
    return true;
  }

  async function deleteEntry(entry: WaitlistEntryDTO) {
    if (!window.confirm(`${entry.company_name || entry.name} definitief verwijderen van de wachtlijst?`)) return;
    setActionError('');
    const res = await fetch(`/api/waitlist/${entry.id}`, { method: 'DELETE' });
    if (res.ok) setEntries((list) => list.filter((e) => e.id !== entry.id));
    else if (res.status === 401) router.refresh();
    else setActionError('Verwijderen mislukt.');
  }

  async function copyAcquisitionLink() {
    const url = `${window.location.origin}/waitlist?type=dienstverlener&ref=acquisitie`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
  }

  async function copyEmails() {
    const emails = [...new Set(filtered.map((e) => e.email))].join('; ');
    await navigator.clipboard.writeText(emails).catch(() => {});
    setEmailsCopied(true);
    setTimeout(() => setEmailsCopied(false), 2000);
  }

  function resetFilters() {
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setCategoryFilter('ALL');
    setQuery('');
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold gradient-text">Wachtlijst</h1>
            <p className="text-sm text-gray-500">
              {entries.length} inschrijvingen · {providers.length} dienstverleners
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <HeaderButton
              onClick={() => setPresentation((p) => !p)}
              active={presentation}
              icon={Presentation}
              label={presentation ? 'Presentatie aan' : 'Presentatiemodus'}
              title="Verbergt contactgegevens en notities zodat je de lijst veilig kan tonen"
            />
            {!presentation && (
              <>
                <HeaderButton onClick={() => setShowAdd((s) => !s)} icon={Plus} label="Toevoegen" primary />
                <HeaderButton
                  onClick={copyAcquisitionLink}
                  icon={linkCopied ? Check : Link2}
                  label={linkCopied ? 'Gekopieerd' : 'Acquisitielink'}
                  title="Link naar het inschrijfformulier, al ingesteld op dienstverlener"
                />
                <HeaderButton
                  onClick={() => exportCSV(filtered)}
                  icon={Download}
                  label="Excel"
                  title="Exporteer de (gefilterde) lijst als CSV voor Excel"
                />
              </>
            )}
            <HeaderButton onClick={refresh} icon={RefreshCw} label="" title="Vernieuwen" spinning={refreshing} />
            {!presentation && <HeaderButton onClick={logout} icon={LogOut} label="" title="Uitloggen" />}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {showAdd && !presentation && (
          <AddEntryForm
            onClose={() => setShowAdd(false)}
            onCreated={() => {
              setShowAdd(false);
              refresh();
            }}
          />
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
          <StatCard icon={List} label="Totaal" value={entries.length} />
          <StatCard icon={Briefcase} label="Dienstverleners" value={providers.length} highlight />
          <StatCard icon={Users} label="Klanten" value={customers.length} />
          <StatCard icon={TrendingUp} label="Laatste 7 dagen" value={lastWeek} />
          <StatCard icon={Check} label="Aangesloten" value={onboarded} className="col-span-2 lg:col-span-1" />
        </div>

        <div className="grid lg:grid-cols-2 gap-4">
          {/* Pipeline */}
          <div className="bg-white rounded-2xl border-2 border-gray-100 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">Acquisitie-opvolging</h2>
            <div className="space-y-2">
              {WAITLIST_STATUSES.map((s) => {
                const count = statusCounts[s.value] ?? 0;
                const active = statusFilter === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setStatusFilter(active ? 'ALL' : s.value)}
                    className={`w-full flex items-center gap-3 p-2 rounded-xl transition-colors text-left ${
                      active ? 'bg-purple-50 ring-2 ring-purple-300' : 'hover:bg-gray-50'
                    }`}
                  >
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full border w-32 text-center ${s.className}`}>
                      {s.label}
                    </span>
                    <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="h-full rounded-full gradient-brand"
                        style={{ width: `${entries.length ? (count / entries.length) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-sm font-semibold text-gray-700 w-8 text-right">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Categorieën */}
          <div className="bg-white rounded-2xl border-2 border-gray-100 p-5">
            <h2 className="font-semibold text-gray-900 mb-4">Diensten van dienstverleners</h2>
            {sortedCategories.length === 0 ? (
              <p className="text-sm text-gray-400">Nog geen dienstverleners ingeschreven.</p>
            ) : (
              <div className="space-y-2">
                {sortedCategories.map(([cat, count]) => {
                  const active = categoryFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(active ? 'ALL' : cat)}
                      className={`w-full flex items-center gap-3 p-1.5 rounded-lg transition-colors text-left ${
                        active ? 'bg-purple-50 ring-2 ring-purple-300' : 'hover:bg-gray-50'
                      }`}
                    >
                      <span className="text-sm text-gray-700 w-36 shrink-0 truncate">{CATEGORY_LABELS[cat] ?? cat}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-2.5 overflow-hidden">
                        <div className="h-full rounded-full gradient-brand" style={{ width: `${(count / maxCategory) * 100}%` }} />
                      </div>
                      <span className="text-sm font-semibold text-gray-700 w-6 text-right">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-2xl border-2 border-gray-100 p-4 space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek op naam, bedrijf, e-mail, gemeente..."
                className="w-full h-11 pl-10 pr-4 rounded-xl border-2 border-gray-200 text-gray-900 focus:outline-none focus:border-purple-400"
              />
            </div>
            <div className="flex gap-1 p-1 bg-gray-100 rounded-xl">
              {(
                [
                  ['ALL', 'Alle'],
                  ['PROVIDER', 'Dienstverleners'],
                  ['CUSTOMER', 'Klanten'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTypeFilter(value)}
                  className={`flex-1 px-3 h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    typeFilter === value ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as WaitlistStatus | 'ALL')}
              className="h-10 px-3 rounded-xl border-2 border-gray-200 text-sm text-gray-700 bg-white"
            >
              <option value="ALL">Alle statussen</option>
              {WAITLIST_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 px-3 rounded-xl border-2 border-gray-200 text-sm text-gray-700 bg-white"
            >
              <option value="ALL">Alle diensten</option>
              {WAITLIST_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
            <div className="flex-1" />
            {!presentation && filtered.length > 0 && (
              <button
                type="button"
                onClick={copyEmails}
                className="h-10 px-3 rounded-xl border-2 border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 inline-flex items-center gap-2 justify-center"
              >
                {emailsCopied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                {emailsCopied ? 'Gekopieerd' : `Kopieer ${filtered.length} e-mailadressen`}
              </button>
            )}
            {filtersActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="h-10 px-3 rounded-xl text-sm font-medium text-purple-700 hover:bg-purple-50 inline-flex items-center gap-1 justify-center"
              >
                <X className="w-4 h-4" /> Filters wissen
              </button>
            )}
          </div>
          <p className="text-xs text-gray-500">{filtered.length} van {entries.length} getoond</p>
        </div>

        {actionError && (
          <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            {actionError}
          </p>
        )}

        {/* Lijst */}
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border-2 border-dashed border-gray-200 py-16 text-center">
            <p className="text-gray-500">
              {entries.length === 0 ? 'Nog geen inschrijvingen. Deel de acquisitielink om te starten.' : 'Geen resultaten voor deze filters.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                presentation={presentation}
                onStatusChange={(status) => updateEntry(entry.id, { status })}
                onNotesSave={(admin_notes) => updateEntry(entry.id, { admin_notes })}
                onDelete={() => deleteEntry(entry)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HeaderButton({
  onClick,
  icon: Icon,
  label,
  title,
  primary,
  active,
  spinning,
}: {
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  title?: string;
  primary?: boolean;
  active?: boolean;
  spinning?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={label || title}
      className={`inline-flex items-center gap-2 h-10 px-3 sm:px-4 rounded-xl text-sm font-medium transition-colors ${
        primary
          ? 'gradient-brand text-white hover:opacity-90'
          : active
            ? 'bg-purple-600 text-white'
            : 'border-2 border-gray-200 text-gray-700 hover:bg-gray-50'
      }`}
    >
      <Icon className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
      {label && <span>{label}</span>}
    </button>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  highlight,
  className = '',
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  highlight?: boolean;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl p-4 sm:p-5 border-2 ${highlight ? 'gradient-brand text-white border-transparent' : 'bg-white border-gray-100'} ${className}`}>
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${highlight ? 'text-white/80' : 'text-purple-600'}`} />
        <span className={`text-sm ${highlight ? 'text-white/90' : 'text-gray-500'}`}>{label}</span>
      </div>
      <p className={`text-3xl font-bold ${highlight ? 'text-white' : 'text-gray-900'}`}>{value}</p>
    </div>
  );
}

function EntryCard({
  entry,
  presentation,
  onStatusChange,
  onNotesSave,
  onDelete,
}: {
  entry: WaitlistEntryDTO;
  presentation: boolean;
  onStatusChange: (status: WaitlistStatus) => void;
  onNotesSave: (notes: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState(entry.admin_notes ?? '');
  const [saving, setSaving] = useState(false);
  const status = STATUS_MAP[entry.status] ?? WAITLIST_STATUSES[0];
  const isProvider = entry.type === 'PROVIDER';
  const hidden = presentation ? 'blur-sm select-none pointer-events-none' : '';

  async function saveNotes() {
    setSaving(true);
    const ok = await onNotesSave(notes);
    setSaving(false);
    if (ok) setEditingNotes(false);
  }

  return (
    <div className="bg-white rounded-2xl border-2 border-gray-100 p-4 sm:p-5">
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-gray-900 text-base">
              {isProvider && entry.company_name ? entry.company_name : entry.name}
            </h3>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${
                isProvider ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
              }`}
            >
              {isProvider ? <Briefcase className="w-3 h-3" /> : <Users className="w-3 h-3" />}
              {TYPE_LABELS[entry.type]}
            </span>
            {presentation && (
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${status.className}`}>{status.label}</span>
            )}
          </div>
          {isProvider && entry.company_name && <p className="text-sm text-gray-600">{entry.name}</p>}

          {entry.categories.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {entry.categories.map((c) => (
                <span key={c} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                  {CATEGORY_LABELS[c] ?? c}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
            <a href={`mailto:${entry.email}`} className={`inline-flex items-center gap-1.5 hover:text-purple-700 break-all ${hidden}`}>
              <Mail className="w-3.5 h-3.5 shrink-0" /> {entry.email}
            </a>
            {entry.phone && (
              <span className={`inline-flex items-center gap-1.5 ${hidden}`}>
                <Phone className="w-3.5 h-3.5 shrink-0" />
                <a href={`tel:${entry.phone.replace(/\s/g, '')}`} className="hover:text-purple-700">{entry.phone}</a>
                <a href={whatsappHref(entry.phone)} target="_blank" rel="noopener noreferrer" className="text-green-700 text-xs font-medium hover:underline">
                  WhatsApp
                </a>
              </span>
            )}
            {entry.city && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" /> {entry.city}
              </span>
            )}
            {entry.website && (
              <a
                href={websiteHref(entry.website)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-purple-700 break-all"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" /> {entry.website}
              </a>
            )}
          </div>

          {entry.message && (
            <p className="text-sm text-gray-700 bg-gray-50 rounded-xl px-3 py-2 whitespace-pre-line">“{entry.message}”</p>
          )}

          {!presentation && (
            editingNotes ? (
              <div className="space-y-2">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  autoFocus
                  placeholder="Bv. gebeld op 3/12, terugbellen na de feestdagen..."
                  className="w-full px-3 py-2 rounded-xl border-2 border-purple-200 text-sm text-gray-900 focus:outline-none focus:border-purple-400"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={saveNotes}
                    disabled={saving}
                    className="h-9 px-4 rounded-lg gradient-brand text-white text-sm font-medium inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Opslaan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotes(entry.admin_notes ?? '');
                      setEditingNotes(false);
                    }}
                    className="h-9 px-4 rounded-lg border-2 border-gray-200 text-sm text-gray-700"
                  >
                    Annuleren
                  </button>
                </div>
              </div>
            ) : entry.admin_notes ? (
              <button
                type="button"
                onClick={() => setEditingNotes(true)}
                className="w-full text-left text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 whitespace-pre-line hover:bg-amber-100"
              >
                <StickyNote className="w-3.5 h-3.5 inline mr-1.5 -mt-0.5" />
                {entry.admin_notes}
              </button>
            ) : null
          )}
        </div>

        <div className="flex md:flex-col items-center md:items-end gap-2 md:w-44 shrink-0">
          {!presentation && (
            <select
              value={entry.status}
              onChange={(e) => onStatusChange(e.target.value as WaitlistStatus)}
              aria-label="Status"
              className={`h-9 px-2 rounded-lg border text-sm font-medium flex-1 md:flex-none md:w-full ${status.className}`}
            >
              {WAITLIST_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          )}
          <div className="text-xs text-gray-400 text-right whitespace-nowrap">
            {formatDate(entry.created_at)}
            {entry.source && !presentation && <div>via {entry.source}</div>}
          </div>
          {!presentation && (
            <div className="flex gap-1">
              {!editingNotes && (
                <button
                  type="button"
                  onClick={() => setEditingNotes(true)}
                  title={entry.admin_notes ? 'Notitie bewerken' : 'Notitie toevoegen'}
                  className="w-9 h-9 rounded-lg border-2 border-gray-200 text-gray-500 hover:text-purple-700 hover:border-purple-200 inline-flex items-center justify-center"
                >
                  <StickyNote className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onDelete}
                title="Verwijderen"
                className="w-9 h-9 rounded-lg border-2 border-gray-200 text-gray-500 hover:text-red-600 hover:border-red-200 inline-flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AddEntryForm({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [type, setType] = useState<'PROVIDER' | 'CUSTOMER'>('PROVIDER');
  const [form, setForm] = useState({
    company_name: '',
    name: '',
    email: '',
    phone: '',
    city: '',
    website: '',
    admin_notes: '',
    status: 'CONTACTED' as WaitlistStatus,
  });
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    const res = await fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, type, categories, source: 'handmatig' }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(data.error || 'Opslaan mislukt.');
    if (data.alreadyRegistered) window.alert('Dit e-mailadres stond al op de wachtlijst; de gegevens zijn bijgewerkt.');
    onCreated();
  }

  const input = 'w-full h-10 px-3 rounded-xl border-2 border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-purple-400';

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border-2 border-purple-200 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">Inschrijving toevoegen</h2>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100" aria-label="Sluiten">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex gap-1 p-1 bg-gray-100 rounded-xl w-fit">
        {(['PROVIDER', 'CUSTOMER'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setType(t)}
            className={`px-4 h-9 rounded-lg text-sm font-medium ${type === t ? 'bg-white text-purple-700 shadow-sm' : 'text-gray-600'}`}
          >
            {TYPE_LABELS[t]}
          </button>
        ))}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {type === 'PROVIDER' && <input className={input} placeholder="Bedrijfsnaam *" value={form.company_name} onChange={set('company_name')} />}
        <input className={input} placeholder="Naam contactpersoon *" value={form.name} onChange={set('name')} />
        <input className={input} type="email" placeholder="E-mailadres *" value={form.email} onChange={set('email')} />
        <input className={input} type="tel" placeholder="Telefoon" value={form.phone} onChange={set('phone')} />
        <input className={input} placeholder="Gemeente / regio" value={form.city} onChange={set('city')} />
        {type === 'PROVIDER' && <input className={input} placeholder="Website of @instagram" value={form.website} onChange={set('website')} />}
        <select className={input} value={form.status} onChange={set('status')}>
          {WAITLIST_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </div>
      {type === 'PROVIDER' && (
        <div className="flex flex-wrap gap-2">
          {WAITLIST_CATEGORIES.map((c) => {
            const active = categories.includes(c.value);
            return (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategories((prev) => (active ? prev.filter((x) => x !== c.value) : [...prev, c.value]))}
                className={`px-3 h-8 rounded-lg border-2 text-xs font-medium ${
                  active ? 'border-purple-500 bg-purple-50 text-purple-800' : 'border-gray-200 text-gray-600'
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      )}
      <textarea
        className="w-full px-3 py-2 rounded-xl border-2 border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-purple-400"
        rows={2}
        placeholder="Notities (enkel zichtbaar voor jou)"
        value={form.admin_notes}
        onChange={set('admin_notes')}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={saving}
        className="h-10 px-5 rounded-xl gradient-brand text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
      >
        {saving && <Loader2 className="w-4 h-4 animate-spin" />} Opslaan
      </button>
    </form>
  );
}
