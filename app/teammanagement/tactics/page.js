// app/teammanagement/tactics/page.js - Untertab "Kader / Taktik"
// Ablauf pro Spiel:
// 1. Aufteilung: Spieler auf Spielfeld (Slot), Ersatzbank oder nicht dabei (nicht platziert)
// 2. Rückennummer je Spieler vergeben
// 3. Aufstellung: Spieler auf die Positionskästchen ziehen (oder antippen)
// Speichern schreibt alles über PUT /api/nominations (Status, Rückennummer, Position).
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Repeat } from 'lucide-react';

// ---------------------------------------------------------------------------
// Formationen: Reihen von oben (Angriff) nach unten (Torwart). Koordinaten in %
// (x: links→rechts, y: 0 = oben/Gegner, 100 = unten/eigenes Tor).
// Gleiche Kürzel in einer Formation werden nummeriert (IV-1, IV-2 …).
// ---------------------------------------------------------------------------
function buildSlots(rows) {
  const seen = {};
  return rows.flatMap((codes, r) => {
    const y = Math.round(12 + (r * 78) / Math.max(1, rows.length - 1));
    return codes.map((code, i) => {
      seen[code] = (seen[code] || 0) + 1;
      return { id: `${code}-${seen[code]}`, label: code, x: Math.round(((i + 1) * 100) / (codes.length + 1)), y };
    });
  });
}

const FORMATIONS = {
  '5v5-2-1-1': { name: '5 gegen 5 · 2-1-1', slots: buildSlots([['ST'], ['ZM'], ['LV', 'RV'], ['TW']]) },
  '5v5-1-2-1': { name: '5 gegen 5 · 1-2-1', slots: buildSlots([['ST'], ['LM', 'RM'], ['IV'], ['TW']]) },
  '6v6-2-2-1': { name: '6 gegen 6 · 2-2-1', slots: buildSlots([['ST'], ['LM', 'RM'], ['LV', 'RV'], ['TW']]) },
  '6v6-2-1-2': { name: '6 gegen 6 · 2-1-2', slots: buildSlots([['LF', 'RF'], ['ZM'], ['LV', 'RV'], ['TW']]) },
  '7v7-2-3-1': { name: '7 gegen 7 · 2-3-1', slots: buildSlots([['ST'], ['LM', 'ZM', 'RM'], ['LV', 'RV'], ['TW']]) },
  '7v7-3-2-1': { name: '7 gegen 7 · 3-2-1', slots: buildSlots([['ST'], ['ZM', 'DM'], ['LV', 'IV', 'RV'], ['TW']]) },
  '9v9-3-3-2': { name: '9 gegen 9 · 3-3-2', slots: buildSlots([['ST', 'ST'], ['LM', 'ZM', 'RM'], ['LV', 'IV', 'RV'], ['TW']]) },
  '9v9-3-2-3': { name: '9 gegen 9 · 3-2-3', slots: buildSlots([['LF', 'ST', 'RF'], ['DM', 'ZM'], ['LV', 'IV', 'RV'], ['TW']]) },
  '11v11-4-3-3': { name: '11 gegen 11 · 4-3-3', slots: buildSlots([['LF', 'ST', 'RF'], ['LM', 'ZM', 'RM'], ['LV', 'IV', 'IV', 'RV'], ['TW']]) },
  '11v11-4-4-2': { name: '11 gegen 11 · 4-4-2', slots: buildSlots([['ST', 'ST'], ['LM', 'ZM', 'ZM', 'RM'], ['LV', 'IV', 'IV', 'RV'], ['TW']]) },
  '11v11-4-2-3-1': { name: '11 gegen 11 · 4-2-3-1', slots: buildSlots([['ST'], ['LM', 'ZM', 'RM'], ['DM', 'DM'], ['LV', 'IV', 'IV', 'RV'], ['TW']]) },
};
const DEFAULT_FORMATION = '11v11-4-3-3';

// Ansicht und Entwürfe bleiben pro Browser erhalten (Seitenwechsel). Fehler beim Zugriff werden ignoriert.
const VIEW_KEY = 'tm.tactics.view';
const draftKey = (eventId) => `tm.tactics.draft.${eventId}`;
function readJson(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Speicher nicht verfügbar: Ansicht wird dann nicht erhalten */
  }
}
function removeKey(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignorieren */
  }
}

// Vergleichswert eines Aufstellungszustands (unabhängig von der Schlüssel-Reihenfolge)
function snapshotOf({ slots, bench, jerseys }) {
  const sortObj = (o) => Object.keys(o).sort().map((k) => [k, o[k]]);
  return JSON.stringify({ slots: sortObj(slots), bench: [...bench].sort(), jerseys: sortObj(jerseys) });
}

// Gespeicherte Positionen, die es in der aktuellen Formation nicht gibt, werden verworfen
function keepValidSlots(slots, formationKey) {
  const def = FORMATIONS[formationKey] || FORMATIONS[DEFAULT_FORMATION];
  const valid = new Set(def.slots.map((x) => x.id));
  const out = {};
  Object.entries(slots).forEach(([slotId, pid]) => {
    if (valid.has(slotId)) out[slotId] = pid;
  });
  return out;
}

const GROUPS = ['A', 'B', 'C', 'D'];

// Das Spielfeld ist der eine helle Moment: ruhiges Moosgrün, weiße Kreidelinien
const FIELD_CLASS = 'bg-[#24422f]';
const CHALK = 'rgba(255, 255, 255, 0.7)';

export default function KaderTaktikPage() {
  const [players, setPlayers] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [formationKey, setFormationKey] = useState(DEFAULT_FORMATION);
  const [draftRestored, setDraftRestored] = useState(false);
  const loadedRef = useRef(false);
  const savedRef = useRef(null); // Vergleichswert des zuletzt geladenen/gespeicherten Stands
  const [slots, setSlots] = useState({});          // slotId -> playerId
  const [bench, setBench] = useState([]);          // playerId[]
  const [jerseys, setJerseys] = useState({});      // playerId -> number
  const [selected, setSelected] = useState(null);  // playerId (Tap-Auswahl für Mobile)
  const [dragging, setDragging] = useState(null);  // playerId (Drag-Auswahl Desktop)
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  const formationDef = FORMATIONS[formationKey];

  useEffect(() => {
    (async () => {
      try {
        const [pRes, eRes] = await Promise.all([fetch('/api/players'), fetch('/api/events')]);
        const [pJson, eJson] = await Promise.all([pRes.json(), eRes.json()]);
        setPlayers(pJson.data || []);
        const games = (eJson.data || [])
          .filter((e) => e.type === 'MATCH' || e.type === 'TOURNAMENT')
          .sort((a, b) => new Date(a.date) - new Date(b.date));
        setEvents(games);
        const view = readJson(VIEW_KEY);
        if (view?.formationKey && FORMATIONS[view.formationKey]) setFormationKey(view.formationKey);
        const remembered = games.find((g) => g.id === view?.eventId);
        if (remembered) setEventId(remembered.id);
        else if (games.length > 0) setEventId(games[0].id);
      } catch (err) {
        setError('Daten konnten nicht geladen werden');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Nominierung des gewählten Spiels laden. Ein nicht gespeicherter Entwurf hat Vorrang.
  useEffect(() => {
    if (!eventId) return;
    loadedRef.current = false;
    (async () => {
      try {
        const res = await fetch(`/api/nominations?eventId=${eventId}`);
        const json = await res.json();
        if (!res.ok || json.success === false) throw new Error(json.message || 'Nominierung konnte nicht geladen werden');
        const noms = json.data || [];
        const j = {};
        const b = [];
        const s = {};
        noms.forEach((n) => {
          if (n.jerseyNumber != null) j[n.playerId] = n.jerseyNumber;
          if (n.status === 'BENCH') b.push(n.playerId);
          if (n.status === 'FIELD' && n.position) s[n.position] = n.playerId;
        });
        const server = { slots: keepValidSlots(s, formationKey), bench: b, jerseys: j };
        savedRef.current = snapshotOf(server);
        const draft = readJson(draftKey(eventId));
        if (draft?.slots && draft.bench && draft.jerseys) {
          const draftFormation = FORMATIONS[draft.formationKey] ? draft.formationKey : formationKey;
          setFormationKey(draftFormation);
          setSlots(keepValidSlots(draft.slots, draftFormation));
          setBench(draft.bench);
          setJerseys(draft.jerseys);
          setDraftRestored(true);
        } else {
          setSlots(server.slots);
          setBench(server.bench);
          setJerseys(server.jerseys);
          setDraftRestored(false);
        }
        setSelected(null);
        setError(null);
      } catch (err) {
        setError(err.message || 'Nominierung konnte nicht geladen werden');
      } finally {
        loadedRef.current = true;
      }
    })();
  }, [eventId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ansicht und Entwurf merken. Entwurf nur, wenn er vom gespeicherten Stand abweicht.
  useEffect(() => {
    if (!eventId) return;
    writeJson(VIEW_KEY, { eventId, formationKey });
    if (!loadedRef.current) return;
    const current = { slots, bench, jerseys };
    if (snapshotOf(current) === savedRef.current) removeKey(draftKey(eventId));
    else writeJson(draftKey(eventId), { formationKey, ...current });
  }, [eventId, formationKey, slots, bench, jerseys]);

  // Wenn Formation wechselt: Spieler auf Feldslots bleiben nur erhalten, wenn ihr Slot existiert
  useEffect(() => {
    if (!formationDef) return;
    const valid = new Set(formationDef.slots.map((s) => s.id));
    setSlots((prev) => {
      const next = {};
      Object.entries(prev).forEach(([slotId, playerId]) => {
        if (valid.has(slotId)) next[slotId] = playerId;
      });
      return next;
    });
  }, [formationKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-Torwart: Spieler mit Rückennummer 1 steht automatisch im TW-Kasten (wenn frei)
  useEffect(() => {
    const keeper = players.find((p) => Number(jerseys[p.id]) === 1);
    if (!keeper) return;
    const alreadyPlaced = Object.values(slots).includes(keeper.id);
    if (alreadyPlaced) return;
    if (slots['TW-1']) return;
    setSlots((prev) => ({ ...prev, 'TW-1': keeper.id }));
    setBench((prev) => prev.filter((id) => id !== keeper.id));
  }, [jerseys, players]); // eslint-disable-line react-hooks/exhaustive-deps

  const placedIds = useMemo(() => new Set([...Object.values(slots), ...bench]), [slots, bench]);
  const notNominated = useMemo(() => players.filter((p) => !placedIds.has(p.id)), [players, placedIds]);

  const currentEvent = useMemo(() => events.find((e) => e.id === eventId) || null, [events, eventId]);


  const groupedPlayers = useMemo(() => {
    const groups = { A: [], B: [], C: [], D: [], none: [] };
    players.forEach((p) => {
      const g = GROUPS.includes(p.performanceGroup) ? p.performanceGroup : 'none';
      groups[g].push(p);
    });
    return groups;
  }, [players]);

  const nameOf = (id) => {
    const p = players.find((x) => x.id === id);
    return p ? `${p.firstName} ${p.lastName}` : '?';
  };

  // Startelf in Positionsreihenfolge der Formation
  const starters = useMemo(
    () =>
      formationDef.slots
        .filter((slot) => slots[slot.id])
        .map((slot) => ({
          slotId: slot.id,
          label: slot.label,
          number: jerseys[slots[slot.id]] ?? null,
          name: nameOf(slots[slot.id]),
        })),
    [formationDef, slots, jerseys, players] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Spieler aus allen Zielen entfernen, dann an Ziel setzen
  function place(playerId, target) {
    setSlots((prev) => {
      const next = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (v !== playerId) next[k] = v;
      });
      if (target.type === 'slot') next[target.id] = playerId;
      return next;
    });
    setBench((prev) => {
      const without = prev.filter((id) => id !== playerId);
      return target.type === 'bench' ? [...without, playerId] : without;
    });
    setSelected(null);
  }

  function removeFromBoard(playerId) {
    place(playerId, { type: 'none' });
  }

  // Firefox startet Drag nur, wenn im dragstart Daten gesetzt werden
  function startDrag(e, playerId) {
    e.dataTransfer.setData('text/plain', playerId);
    e.dataTransfer.effectAllowed = 'move';
    setDragging(playerId);
  }

  function handleSlotTap(slotId) {
    const occupant = slots[slotId];
    if (selected) {
      // Falls Zielslot belegt: Besetzer zurück auf "nicht dabei"
      if (occupant && occupant !== selected) {
        setSlots((prev) => {
          const next = { ...prev };
          delete next[slotId];
          return next;
        });
      }
      place(selected, { type: 'slot', id: slotId });
    } else if (occupant) {
      setSelected(occupant);
    }
  }

  function handleBenchTap() {
    if (selected) place(selected, { type: 'bench' });
  }

  function handleDropSlot(e, slotId) {
    e.preventDefault();
    const pid = dragging || e.dataTransfer.getData('text/plain');
    if (!pid) return;
    const occupant = slots[slotId];
    if (occupant && occupant !== pid) {
      setSlots((prev) => {
        const next = { ...prev };
        delete next[slotId];
        return next;
      });
    }
    place(pid, { type: 'slot', id: slotId });
    setDragging(null);
  }

  function handleDropBench(e) {
    e.preventDefault();
    const pid = dragging || e.dataTransfer.getData('text/plain');
    if (!pid) return;
    place(pid, { type: 'bench' });
    setDragging(null);
  }

  function handleDropPool(e) {
    e.preventDefault();
    const pid = dragging || e.dataTransfer.getData('text/plain');
    if (!pid) return;
    removeFromBoard(pid);
    setDragging(null);
  }

  function setJersey(playerId, value) {
    const n = value === '' ? null : Number(value);
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 99)) return;
    if (n !== null) {
      const holder = Object.entries(jerseys).find(([pid, num]) => num === n && pid !== playerId);
      if (holder) {
        setError(`Rückennummer ${n} ist bereits an ${nameOf(holder[0])} vergeben`);
        return;
      }
    }
    setError(null);
    setJerseys((prev) => {
      const next = { ...prev };
      if (n === null) delete next[playerId];
      else next[playerId] = n;
      return next;
    });
  }

  async function save() {
    if (!eventId) return;
    const numbers = Object.values(jerseys).filter((n) => n != null);
    if (new Set(numbers).size !== numbers.length) {
      setError('Rückennummern müssen eindeutig sein');
      return;
    }
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const slotOf = {};
      Object.entries(slots).forEach(([slotId, pid]) => (slotOf[pid] = slotId));
      const payload = players.map((p) => {
        if (slotOf[p.id]) {
          return { playerId: p.id, status: 'FIELD', jerseyNumber: jerseys[p.id] ?? null, position: slotOf[p.id] };
        }
        if (bench.includes(p.id)) {
          return { playerId: p.id, status: 'BENCH', jerseyNumber: jerseys[p.id] ?? null, position: null };
        }
        return { playerId: p.id, status: 'NOT_NOMINATED', jerseyNumber: null, position: null };
      });
      const res = await fetch('/api/nominations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId, nominations: payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Speichern fehlgeschlagen');
      savedRef.current = snapshotOf({ slots, bench, jerseys });
      removeKey(draftKey(eventId));
      setDraftRestored(false);
      setMessage('Aufstellung gespeichert');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-muted">Lädt …</p>;
  }

  if (events.length === 0) {
    return (
      <div className="card text-center text-fg2 py-10">
        Noch kein Spiel oder Turnier angelegt. Lege zuerst einen Termin unter Events an.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Kopf: Spiel + Formation + Speichern */}
      <div className="card grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
        <label className="block">
          <span className="block text-[13px] text-fg2 mb-1.5">Spiel</span>
          <select value={eventId} onChange={(e) => setEventId(e.target.value)}>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {new Date(ev.date).toLocaleDateString('de-DE')} · {ev.title}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="block text-[13px] text-fg2 mb-1.5">Formation / Spielfeld</span>
          <select value={formationKey} onChange={(e) => setFormationKey(e.target.value)}>
            {Object.entries(FORMATIONS).map(([k, f]) => (
              <option key={k} value={k}>{f.name}</option>
            ))}
          </select>
        </label>
        <button onClick={save} disabled={saving} className="btn btn-primary w-full">
          {saving ? 'Speichert …' : 'Aufstellung speichern'}
        </button>
      </div>

      {draftRestored && (
        <div className="flex items-center gap-2 rounded-lg bg-raised px-3 py-2.5 text-[13px] text-fg2">
          Ungespeicherter Entwurf wiederhergestellt. Mit „Aufstellung speichern“ übernehmen.
        </div>
      )}
      {message && (
        <div className="flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2.5 text-[13px] text-accent">
          <Check size={16} strokeWidth={1.5} className="shrink-0" />
          {message}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-neg/10 px-3 py-2.5 text-[13px] text-neg">
          <AlertTriangle size={16} strokeWidth={1.5} className="shrink-0" />
          {error}
        </div>
      )}

      <p className="text-[13px] text-muted">
        Tipp: Spieler anklicken (oder ziehen), dann Kasten oder Ersatzbank antippen. Spieler mit Rückennummer 1 steht automatisch im Tor.
        Ohne Platz auf dem Board = nicht dabei.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Links: Spielfeld + Ersatzbank oben */}
        <div className="lg:col-span-2 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 text-fg2 self-center">
              Spielfeld · {formationDef.name}
            </div>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDropBench}
              onClick={handleBenchTap}
              className={`rounded-lg border border-dashed p-3 min-h-[72px] transition-colors duration-150 ease-ui ${
                selected ? 'border-accent cursor-pointer' : 'border-line-strong'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted mb-2">
                <Repeat size={14} strokeWidth={1.5} />
                Ersatzbank ({bench.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {bench.map((pid) => (
                  <Chip
                    key={pid}
                    label={nameOf(pid)}
                    number={jerseys[pid]}
                    onDragStart={(e) => startDrag(e, pid)}
                    onClick={(e) => { e.stopPropagation(); setSelected(selected === pid ? null : pid); }}
                    active={selected === pid}
                  />
                ))}
                {bench.length === 0 && <span className="text-[12px] text-muted">leer</span>}
              </div>
            </div>
          </div>

          {/* Spielfeld */}
          <div className={`relative w-full aspect-[3/4] sm:aspect-[4/3] rounded-xl ${FIELD_CLASS} overflow-hidden`}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full pointer-events-none">
              <rect x="3" y="3" width="94" height="94" fill="none" stroke={CHALK} strokeWidth="0.4" />
              <line x1="3" y1="50" x2="97" y2="50" stroke={CHALK} strokeWidth="0.4" />
              <circle cx="50" cy="50" r="9" fill="none" stroke={CHALK} strokeWidth="0.4" />
              <rect x="30" y="3" width="40" height="14" fill="none" stroke={CHALK} strokeWidth="0.4" />
              <rect x="30" y="83" width="40" height="14" fill="none" stroke={CHALK} strokeWidth="0.4" />
            </svg>

            {formationDef.slots.map((slot) => {
              const pid = slots[slot.id];
              return (
                <div
                  key={slot.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDropSlot(e, slot.id)}
                  onClick={() => handleSlotTap(slot.id)}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%`, transform: 'translate(-50%, -50%)' }}
                  className={`absolute w-14 h-14 sm:w-16 sm:h-16 rounded-full flex flex-col items-center justify-center text-center cursor-pointer transition-colors duration-150 ease-ui border ${
                    pid
                      ? 'bg-fg text-bg border-transparent'
                      : selected
                        ? 'bg-transparent border-white text-white'
                        : 'bg-transparent border-dashed border-white/40 text-white/70'
                  }`}
                >
                  {pid ? (
                    <div
                      draggable
                      onDragStart={(e) => startDrag(e, pid)}
                      className="w-full h-full flex flex-col items-center justify-center"
                    >
                      <span className="num text-[12px] font-medium leading-none">{jerseys[pid] ?? '–'}</span>
                      <span className="text-[10px] leading-tight px-1 truncate w-full">{nameOf(pid).split(' ')[0]}</span>
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium">{slot.label}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Rechts: Spielerliste nach Gruppen, mit Rückennummer */}
        <div
          className="space-y-3"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDropPool}
        >
          <div className="text-fg2">
            Kader · <span className="num">{notNominated.length}</span> nicht dabei
          </div>
          {[...GROUPS, 'none'].map((g) => {
            const list = groupedPlayers[g];
            if (!list || list.length === 0) return null;
            return (
              <div key={g} className="card !p-3">
                <div className="text-[12px] font-medium text-muted mb-2">
                  {g === 'none' ? 'Ohne Gruppe' : `Gruppe ${g}`}
                </div>
                <div className="space-y-1">
                  {list.map((p) => {
                    const onBoard = placedIds.has(p.id);
                    const isSlot = Object.values(slots).includes(p.id);
                    return (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={(e) => startDrag(e, p.id)}
                        onClick={() => setSelected(selected === p.id ? null : p.id)}
                        className={`flex items-center gap-2 px-2 h-9 rounded-lg border cursor-grab transition-colors duration-150 ease-ui ${
                          selected === p.id
                            ? 'border-accent bg-accent/10'
                            : isSlot
                              ? 'border-transparent bg-raised'
                              : 'border-transparent hover:bg-raised'
                        }`}
                      >
                        <input
                          type="number"
                          min="1"
                          max="99"
                          placeholder="#"
                          value={jerseys[p.id] ?? ''}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setJersey(p.id, e.target.value)}
                          className="!w-12 !h-7 !p-1 text-center text-[13px] num"
                        />
                        <span className="flex-1 truncate text-fg">{p.firstName} {p.lastName}</span>
                        <span className="text-[12px] text-muted">
                          {isSlot ? 'Feld' : bench.includes(p.id) ? 'Bank' : onBoard ? '' : 'nein'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {players.length === 0 && <div className="text-fg2">Noch keine Spieler im Kader.</div>}
        </div>
      </div>

      {/* Kaderübersicht: Termin, Treffpunkt, Ort, Startelf in Positionsreihenfolge, Bank, nicht dabei */}
      {currentEvent && (
        <section className="card space-y-5">
          <div>
            <h2 className="text-[15px] font-medium text-fg">Kaderübersicht</h2>
            <p className="text-[13px] text-muted mt-0.5">Stand dieser Ansicht – ungespeicherte Änderungen sind schon enthalten.</p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-[14px]">
            <div>
              <dt className="text-[12px] text-muted">Datum und Anstoß</dt>
              <dd className="num text-fg">
                {new Date(currentEvent.date).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })},{' '}
                {new Date(currentEvent.date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Treffpunkt</dt>
              <dd className="num text-fg">
                {currentEvent.meetTime
                  ? `${new Date(currentEvent.meetTime).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`
                  : '–'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Ort</dt>
              <dd className="text-fg">{currentEvent.location}</dd>
            </div>
            <div>
              <dt className="text-[12px] text-muted">Formation</dt>
              <dd className="text-fg">{formationDef.name}</dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-[14px]">
            <div>
              <h3 className="text-[12px] font-medium text-muted mb-2">Startelf ({starters.length}/{formationDef.slots.length})</h3>
              {starters.length === 0 ? (
                <p className="text-fg2">Noch niemand auf dem Feld</p>
              ) : (
                <ul className="space-y-1.5">
                  {starters.map((st) => (
                    <li key={st.slotId} className="flex items-center gap-3">
                      <span className="num text-muted w-10 shrink-0">{st.label}</span>
                      <span className="num text-muted w-8 shrink-0">{st.number != null ? `#${st.number}` : '–'}</span>
                      <span className="text-fg truncate">{st.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-[12px] font-medium text-muted mb-2">Ersatzbank ({bench.length})</h3>
              {bench.length === 0 ? (
                <p className="text-fg2">Keine Spieler auf der Bank</p>
              ) : (
                <ul className="space-y-1.5">
                  {bench.map((pid) => (
                    <li key={pid} className="flex items-center gap-3">
                      <span className="num text-muted w-8 shrink-0">{jerseys[pid] != null ? `#${jerseys[pid]}` : '–'}</span>
                      <span className="text-fg truncate">{nameOf(pid)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-[12px] font-medium text-muted mb-2">Nicht dabei ({notNominated.length})</h3>
              {notNominated.length === 0 ? (
                <p className="text-fg2">Alle Spieler sind eingeplant</p>
              ) : (
                <ul className="space-y-1.5">
                  {notNominated.map((p) => (
                    <li key={p.id} className="text-fg2 truncate">{p.firstName} {p.lastName}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function Chip({ label, number, onClick, onDragStart, active }) {
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onClick={onClick}
      className={`flex items-center h-8 px-2.5 rounded-lg text-[13px] text-fg cursor-grab border transition-colors duration-150 ease-ui ${
        active ? 'border-accent bg-accent/10' : 'border-line bg-raised'
      }`}
    >
      {number != null && <span className="num text-muted mr-1.5">#{number}</span>}
      {label}
    </div>
  );
}
