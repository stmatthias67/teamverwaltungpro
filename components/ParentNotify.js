'use client';

// components/ParentNotify.js
// Eltern-Benachrichtigung ohne externen Dienst: pro Elternteil ein WhatsApp-Link (wa.me)
// mit vorausgefülltem Text. Der Text ist vor dem Öffnen editierbar.

import { useMemo, useState } from 'react';
import { MessageCircle, AlertTriangle } from 'lucide-react';

const TYPE_LABEL = { TRAINING: 'Training', MATCH: 'Spiel', TOURNAMENT: 'Turnier' };

const fmtDate = (d) => new Date(d).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

// Standardtext aus den Termindaten. Keine Platzhalter: nur gesetzte Felder erscheinen.
export function buildEventMessage(event) {
  const parts = [`Hallo, hier ist eine Info zu: ${TYPE_LABEL[event.type] || 'Termin'} „${event.title}“`];
  parts.push(`am ${fmtDate(event.date)}, ${fmtTime(event.date)} Uhr`);
  if (event.meetTime) parts.push(`Treffpunkt: ${fmtTime(event.meetTime)} Uhr`);
  parts.push(`Ort: ${event.location}`);
  if (event.distanceInfo) parts.push(`Fahrstrecke: ${event.distanceInfo}`);
  return `${parts.join(', ')}.\n\nViele Grüße\nSV Schloßberg`;
}

// Liefert die Ziffern für wa.me oder einen Grund, warum kein Link möglich ist.
export function whatsappTarget(raw) {
  const value = (raw || '').trim();
  if (!value) return { ok: false, reason: 'Keine Nummer hinterlegt' };
  if (value.includes('@') || /[a-zA-Z]/.test(value)) {
    return { ok: false, reason: 'Nur Benutzername hinterlegt – WhatsApp-Link braucht die Telefonnummer' };
  }
  if (!/^\+?[0-9\s()/-]+$/.test(value)) return { ok: false, reason: 'Nummer nicht lesbar' };
  if (!value.startsWith('+') && value.startsWith('0')) {
    return { ok: false, reason: 'Nummer ohne Ländervorwahl (z. B. +49 …) hinterlegen' };
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return { ok: false, reason: 'Nummer hat keine gültige Länge' };
  return { ok: true, digits };
}

export function whatsappLink(digits, message) {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export default function ParentNotify({ event, players, nominatedIds }) {
  const hasNominations = nominatedIds.length > 0;
  const [scope, setScope] = useState(hasNominations ? 'NOMINATED' : 'ALL');
  const [message, setMessage] = useState(() => buildEventMessage(event));

  const list = useMemo(() => {
    const set = new Set(nominatedIds);
    return players
      .filter((p) => scope === 'ALL' || set.has(p.id))
      .map((p) => ({ ...p, target: whatsappTarget(p.parentWhatsapp) }));
  }, [players, nominatedIds, scope]);

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-medium text-fg">Eltern benachrichtigen</h2>
          <p className="text-[13px] text-muted mt-0.5">Öffnet WhatsApp mit vorausgefülltem Text. Senden bestätigst du dort selbst.</p>
        </div>
        <select value={scope} onChange={(e) => setScope(e.target.value)} className="sm:w-56" aria-label="Empfängerkreis">
          <option value="NOMINATED" disabled={!hasNominations}>
            {hasNominations ? 'Nur nominierte Spieler' : 'Nur nominierte (keine vorhanden)'}
          </option>
          <option value="ALL">Alle Spieler</option>
        </select>
      </div>

      <div>
        <label className="block text-sm text-fg2 mb-1.5" htmlFor="notify-text">Nachricht</label>
        <textarea id="notify-text" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
      </div>

      {list.length === 0 ? (
        <p className="text-fg2 text-[14px]">Keine Spieler im gewählten Kreis.</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-[14px] text-fg truncate">
                  {p.firstName} {p.lastName}
                </p>
                <p className="text-[13px] text-muted truncate">{p.parentName || 'Kein Elternteil hinterlegt'}</p>
              </div>
              {p.target.ok ? (
                <a
                  href={whatsappLink(p.target.digits, message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary h-8 px-3 text-[13px] shrink-0"
                >
                  <MessageCircle size={14} strokeWidth={1.5} />
                  WhatsApp
                </a>
              ) : (
                <span className="flex items-center gap-1.5 text-[12px] text-muted text-right max-w-[14rem]">
                  <AlertTriangle size={13} strokeWidth={1.5} className="shrink-0" />
                  {p.target.reason}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
