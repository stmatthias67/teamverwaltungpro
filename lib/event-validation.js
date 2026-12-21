// lib/event-validation.js
// Validierung und Normalisierung von Event-Updates (PATCH /api/events/[id]).
// Nur explizit erlaubte Felder werden übernommen (keine Mass Assignment über den Request-Body).

const TYPES = ['TRAINING', 'MATCH', 'TOURNAMENT'];
const MAX_SCORE = 99;

export class EventValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EventValidationError';
  }
}

function text(value, field, { required = false, max = 200 } = {}) {
  if (value === undefined) return undefined;
  if (value === null) {
    if (required) throw new EventValidationError(`${field} ist erforderlich`);
    return null;
  }
  if (typeof value !== 'string') throw new EventValidationError(`${field} muss Text sein`);
  const s = value.trim();
  if (s === '') {
    if (required) throw new EventValidationError(`${field} ist erforderlich`);
    return null;
  }
  if (s.length > max) throw new EventValidationError(`${field} ist zu lang (max. ${max} Zeichen)`);
  return s;
}

function date(value, field) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new EventValidationError(`${field} ist kein gültiges Datum`);
  return d;
}

function score(value, field) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > MAX_SCORE) {
    throw new EventValidationError(`${field} muss eine ganze Zahl von 0 bis ${MAX_SCORE} sein`);
  }
  return n;
}

export function normalizeEventUpdate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new EventValidationError('Ungültiger Request-Body');
  }

  const data = {};
  const set = (key, value) => {
    if (value !== undefined) data[key] = value;
  };

  if ('title' in body) set('title', text(body.title, 'Titel', { required: true, max: 120 }));
  if ('location' in body) set('location', text(body.location, 'Ort', { required: true, max: 120 }));
  if ('distanceInfo' in body) set('distanceInfo', text(body.distanceInfo, 'Fahrstrecke', { max: 120 }));
  if ('notes' in body) set('notes', text(body.notes, 'Notizen', { max: 5000 }));

  if ('type' in body) {
    const t = typeof body.type === 'string' ? body.type.toUpperCase() : '';
    if (!TYPES.includes(t)) throw new EventValidationError('Typ muss TRAINING, MATCH oder TOURNAMENT sein');
    data.type = t;
  }

  if ('isAway' in body) {
    if (typeof body.isAway !== 'boolean') throw new EventValidationError('isAway muss true oder false sein');
    data.isAway = body.isAway;
  }

  if ('date' in body) {
    const d = date(body.date, 'Datum');
    if (d === null) throw new EventValidationError('Datum ist erforderlich');
    set('date', d);
  }
  if ('meetTime' in body) set('meetTime', date(body.meetTime, 'Treffzeit'));

  if ('scoreHome' in body) set('scoreHome', score(body.scoreHome, 'Ergebnis Heim'));
  if ('scoreAway' in body) set('scoreAway', score(body.scoreAway, 'Ergebnis Auswärts'));

  if (Object.keys(data).length === 0) {
    throw new EventValidationError('Keine änderbaren Felder übermittelt');
  }
  return data;
}
