// app/teammanagement/page.js - Untertab "Spielberechtigungsliste"
'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, Pencil, Trash2, Phone, MessageCircle, Plus, AlertTriangle, ArrowUp, ArrowDown, ArrowUpDown } from 'lucide-react';

const EMPTY = {
  firstName: '',
  lastName: '',
  birthYear: '',
  strongFoot: '',
  performanceGroup: '',
  nationality: '',
  parentName: '',
  parentPhone: '',
  parentWhatsapp: '',
};

// Spalten der Spielberechtigungsliste: Sortierung (value) und Filter (text oder Auswahl)
const NAME_VALUE = (p) => `${p.lastName || ''} ${p.firstName || ''}`.toLowerCase();
const COLUMNS = [
  { key: 'name', label: 'Name', value: NAME_VALUE, filter: 'text', match: (p) => `${p.firstName} ${p.lastName}` },
  { key: 'birthYear', label: 'Jahrgang', value: (p) => p.birthYear, filter: 'text', match: (p) => String(p.birthYear ?? '') },
  { key: 'strongFoot', label: 'Fuß', value: (p) => p.strongFoot, filter: 'select', options: [['R', 'Rechtsfuß'], ['L', 'Linksfuß']] },
  { key: 'performanceGroup', label: 'Gruppe', value: (p) => p.performanceGroup, filter: 'select', options: [['A', 'Gruppe A'], ['B', 'Gruppe B'], ['C', 'Gruppe C'], ['D', 'Gruppe D']] },
  { key: 'nationality', label: 'Nationalität', value: (p) => p.nationality, filter: 'text', match: (p) => p.nationality || '' },
  { key: 'parentName', label: 'Eltern', value: (p) => p.parentName, filter: 'text', match: (p) => p.parentName || '' },
];
const EMPTY_FILTERS = { name: '', birthYear: '', strongFoot: '', performanceGroup: '', nationality: '', parentName: '' };

// Leere Werte stehen immer am Ende, Texte deutsch sortiert, Zahlen numerisch
function compareValues(a, b) {
  const aEmpty = a === null || a === undefined || a === '';
  const bEmpty = b === null || b === undefined || b === '';
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'de', { numeric: true, sensitivity: 'base' });
}

// Gruppe A hebt sich über die Akzentfarbe ab, die übrigen bleiben ruhig
const GROUP_STYLE = {
  A: 'bg-accent/15 text-accent',
  B: 'bg-raised text-fg2',
  C: 'bg-raised text-fg2',
  D: 'bg-raised text-muted',
};

export default function SpielberechtigungPage() {
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // Standard: Nachname, dann Vorname
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });
  const [modal, setModal] = useState(null); // null | { mode: 'create' | 'edit', id? }
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/players');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Spieler konnten nicht geladen werden');
      setPlayers(json.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = players.filter((p) => {
      if (q && !`${p.firstName} ${p.lastName} ${p.parentName || ''} ${p.nationality || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return COLUMNS.every((col) => {
        const raw = filters[col.key].trim();
        if (!raw) return true;
        // Auswahlfilter vergleichen exakt (Codes wie "A" oder "R"), Textfilter ohne Groß-/Kleinschreibung
        if (col.filter === 'select') return String(col.value(p) ?? '') === raw;
        const text = col.match ? col.match(p) : String(col.value(p) ?? '');
        return text.toLowerCase().includes(raw.toLowerCase());
      });
    });
    const column = COLUMNS.find((c) => c.key === sort.key);
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const cmp = compareValues(column.value(a), column.value(b));
      if (cmp !== 0) return cmp * dir;
      // Gleichstand: immer Nachname, dann Vorname
      return compareValues(NAME_VALUE(a), NAME_VALUE(b));
    });
  }, [players, search, filters, sort]);

  function toggleSort(key) {
    setSort((prev) => (prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  }

  const setFilter = (key) => (e) => setFilters((prev) => ({ ...prev, [key]: e.target.value }));
  const activeFilterCount = Object.values(filters).filter((v) => v !== '').length + (search.trim() ? 1 : 0);

  function openCreate() {
    setForm(EMPTY);
    setFormError(null);
    setModal({ mode: 'create' });
  }

  function openEdit(p) {
    setForm({
      firstName: p.firstName || '',
      lastName: p.lastName || '',
      birthYear: p.birthYear ?? '',
      strongFoot: p.strongFoot || '',
      performanceGroup: p.performanceGroup || '',
      nationality: p.nationality || '',
      parentName: p.parentName || '',
      parentPhone: p.parentPhone || '',
      parentWhatsapp: p.parentWhatsapp || '',
    });
    setFormError(null);
    setModal({ mode: 'edit', id: p.id });
  }

  async function save(e) {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      setFormError('Vor- und Nachname sind Pflicht');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const isEdit = modal.mode === 'edit';
      const res = await fetch(isEdit ? `/api/players/${modal.id}` : '/api/players', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Speichern fehlgeschlagen');
      setModal(null);
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    try {
      const res = await fetch(`/api/players/${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Löschen fehlgeschlagen');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    }
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <div className="text-fg2 num">{players.length} Spieler im Kader</div>
        <button onClick={openCreate} className="btn btn-primary">
          <Plus size={16} strokeWidth={1.5} />
          Spieler hinzufügen
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <input
          type="text"
          placeholder="Suche: Name, Eltern, Nationalität"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1"
        />
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilters(EMPTY_FILTERS);
            }}
            className="btn btn-secondary h-10 px-3 text-[13px] shrink-0"
          >
            Filter zurücksetzen ({activeFilterCount})
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-neg/10 px-3 py-2.5 text-[13px] text-neg">
          <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-muted">Lädt …</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-card text-left">
              <tr>
                {COLUMNS.map((col) => {
                  const active = sort.key === col.key;
                  const Arrow = !active ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
                  return (
                    <th
                      key={col.key}
                      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      className="p-3 font-medium text-[12px] text-muted whitespace-nowrap"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-fg transition-colors duration-150 ease-ui ${active ? 'text-fg' : ''}`}
                      >
                        {col.label}
                        <Arrow size={13} strokeWidth={1.5} className={active ? 'text-accent' : 'opacity-50'} />
                      </button>
                    </th>
                  );
                })}
                <th className="p-3 font-medium text-[12px] text-muted text-right">Aktionen</th>
              </tr>
              <tr className="border-t border-line">
                {COLUMNS.map((col) => (
                  <th key={col.key} className="p-2 font-normal">
                    {col.filter === 'select' ? (
                      <select
                        aria-label={`Filter ${col.label}`}
                        value={filters[col.key]}
                        onChange={setFilter(col.key)}
                        className="h-8 w-full text-[13px] py-0 px-2"
                      >
                        <option value="">Alle</option>
                        {col.options.map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        aria-label={`Filter ${col.label}`}
                        placeholder="Filtern"
                        value={filters[col.key]}
                        onChange={setFilter(col.key)}
                        className="h-8 w-full text-[13px] py-0 px-2 min-w-[6rem]"
                      />
                    )}
                  </th>
                ))}
                <th className="p-2" />
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 1} className="p-10 text-center text-fg2">
                    {players.length === 0 ? 'Noch keine Spieler angelegt' : 'Keine Treffer – Filter anpassen oder zurücksetzen'}
                  </td>
                </tr>
              )}
              {visible.map((p) => (
                <tr key={p.id} className="border-t border-line hover:bg-raised/40 transition-colors duration-150 ease-ui">
                  <td className="p-3 text-fg">{p.firstName} {p.lastName}</td>
                  <td className="p-3 num text-fg2">{p.birthYear ?? '–'}</td>
                  <td className="p-3 text-fg2">{p.strongFoot ?? '–'}</td>
                  <td className="p-3">
                    {p.performanceGroup ? (
                      <span className={`inline-flex rounded-md px-2 py-0.5 text-[12px] font-medium ${GROUP_STYLE[p.performanceGroup]}`}>
                        {p.performanceGroup}
                      </span>
                    ) : (
                      <span className="text-muted">–</span>
                    )}
                  </td>
                  <td className="p-3 text-fg2">{p.nationality || '–'}</td>
                  <td className="p-3 text-fg2">
                    <div>{p.parentName || '–'}</div>
                    <div className="flex flex-wrap gap-3 mt-1">
                      {p.parentPhone && (
                        <a href={`tel:${p.parentPhone}`} className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-fg transition-colors duration-150 ease-ui">
                          <Phone size={14} strokeWidth={1.5} /> {p.parentPhone}
                        </a>
                      )}
                      {p.parentWhatsapp && /^\+?[0-9\s]+$/.test(p.parentWhatsapp) && (
                        <a
                          href={`https://wa.me/${p.parentWhatsapp.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-fg transition-colors duration-150 ease-ui"
                        >
                          <MessageCircle size={14} strokeWidth={1.5} /> WhatsApp
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEdit(p)} className="btn btn-secondary h-8 w-8 px-0" aria-label="Bearbeiten">
                        <Pencil size={16} strokeWidth={1.5} />
                      </button>
                      <button onClick={() => setDeleteTarget(p)} className="btn btn-danger h-8 w-8 px-0" aria-label="Löschen">
                        <Trash2 size={16} strokeWidth={1.5} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Formular: anlegen / bearbeiten */}
      {modal && (
        <div className="modal-overlay" onClick={() => !saving && setModal(null)}>
          <div className="modal max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[22px] font-medium text-fg">
                {modal.mode === 'edit' ? 'Spieler bearbeiten' : 'Spieler hinzufügen'}
              </h2>
              <button onClick={() => setModal(null)} className="text-muted hover:text-fg transition-colors duration-150 ease-ui" aria-label="Schließen">
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={save} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Vorname *"><input value={form.firstName} onChange={set('firstName')} required /></Field>
                <Field label="Nachname *"><input value={form.lastName} onChange={set('lastName')} required /></Field>
                <Field label="Geburtsjahrgang">
                  <input type="number" min="2000" max="2030" placeholder="z.B. 2013" value={form.birthYear} onChange={set('birthYear')} />
                </Field>
                <Field label="Starker Fuß">
                  <select value={form.strongFoot} onChange={set('strongFoot')}>
                    <option value="">–</option>
                    <option value="R">R = Rechtsfuß</option>
                    <option value="L">L = Linksfuß</option>
                  </select>
                </Field>
                <Field label="Leistungsgruppe">
                  <select value={form.performanceGroup} onChange={set('performanceGroup')}>
                    <option value="">–</option>
                    <option value="A">Gruppe A</option>
                    <option value="B">Gruppe B</option>
                    <option value="C">Gruppe C</option>
                    <option value="D">Gruppe D</option>
                  </select>
                </Field>
                <Field label="Staatsangehörigkeit"><input value={form.nationality} onChange={set('nationality')} placeholder="z.B. deutsch" /></Field>
                <Field label="Elternteil / Erziehungsberechtigte"><input value={form.parentName} onChange={set('parentName')} /></Field>
                <Field label="Telefon"><input type="tel" value={form.parentPhone} onChange={set('parentPhone')} /></Field>
                <Field label="WhatsApp (Nummer)">
                  <input type="tel" placeholder="+49 170 1234567" value={form.parentWhatsapp} onChange={set('parentWhatsapp')} />
                </Field>
              </div>

              {formError && (
                <div className="flex items-center gap-2 rounded-lg bg-neg/10 px-3 py-2.5 text-[13px] text-neg">
                  <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0" />
                  {formError}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setModal(null)} className="flex-1 btn btn-secondary" disabled={saving}>Abbrechen</button>
                <button type="submit" className="flex-1 btn btn-primary" disabled={saving}>
                  {saving ? 'Speichert …' : 'Speichern'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Löschen bestätigen */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-[20px] font-medium text-fg mb-2">Spieler löschen?</h2>
            <p className="text-fg2 mb-6">
              {deleteTarget.firstName} {deleteTarget.lastName} wird samt Anwesenheit und Nominierungen entfernt.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 btn btn-secondary">Abbrechen</button>
              <button onClick={confirmDelete} className="flex-1 btn btn-danger">Löschen</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-[13px] text-fg2 mb-1.5">{label}</span>
      {children}
    </label>
  );
}
