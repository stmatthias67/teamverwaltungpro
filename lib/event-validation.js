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

const MAX_MINUTE = 130;
const MAX_LIST = 50;
const MAX_ID_LEN = 64;

function minute(value, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > MAX_MINUTE) {
    throw new EventValidationError(`${field}: Minute muss eine ganze Zahl von 0 bis ${MAX_MINUTE} sein`);
  }
  return n;
}

function playerId(value, field) {
  if (typeof value !== 'string' || value.trim() === '' || value.length > MAX_ID_LEN) {
    throw new EventValidationError(`${field}: ungültige Spieler-ID`);
  }
  return value.trim();
}

function list(value, field) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new EventValidationError(`${field} muss eine Liste sein`);
  if (value.length > MAX_LIST) throw new EventValidationError(`${field}: maximal ${MAX_LIST} Einträge`);
  return value;
}

// Berichtsdaten: nur bekannte Schlüssel, feste Grenzen. Unbekannte Felder werden verworfen.
export function normalizeReport(report) {
  if (report === null || report === undefined) return {};
  if (typeof report !== 'object' || Array.isArray(report)) throw new EventValidationError('Bericht muss ein Objekt sein');

  const out = {
    scorers: list(report.scorers, 'Torschützen').map((s, i) => ({
      playerId: playerId(s?.playerId, `Tor ${i + 1}`),
      minute: minute(s?.minute, `Tor ${i + 1}`),
    })),
    cards: list(report.cards, 'Karten').map((c, i) => {
      if (c?.type !== 'YELLOW' && c?.type !== 'RED') throw new EventValidationError(`Karte ${i + 1}: Typ muss YELLOW oder RED sein`);
      return { playerId: playerId(c?.playerId, `Karte ${i + 1}`), type: c.type, minute: minute(c?.minute, `Karte ${i + 1}`) };
    }),
    trainingExercises: list(report.trainingExercises, 'Übungen')
      .map((x) => (typeof x === 'string' ? x.trim() : ''))
      .filter(Boolean)
      .map((x) => {
        if (x.length > 200) throw new EventValidationError('Übung ist zu lang (max. 200 Zeichen)');
        return x;
      }),
  };

  const str = (v, field, max) => {
    if (v === undefined || v === null) return '';
    if (typeof v !== 'string') throw new EventValidationError(`${field} muss Text sein`);
    if (v.length > max) throw new EventValidationError(`${field} ist zu lang (max. ${max} Zeichen)`);
    return v.trim();
  };
  out.postMatchAnalysis = str(report.postMatchAnalysis, 'Analyse', 5000);
  out.trainingFocus = str(report.trainingFocus, 'Trainingsfokus', 300);
  out.videoLink = str(report.videoLink, 'Videolink', 500);
  if (out.videoLink && !/^https?:\/\//i.test(out.videoLink)) {
    throw new EventValidationError('Videolink muss mit http:// oder https:// beginnen');
  }

  const ratings = {};
  if (report.ratings !== undefined && report.ratings !== null) {
    if (typeof report.ratings !== 'object' || Array.isArray(report.ratings)) {
      throw new EventValidationError('Bewertungen müssen ein Objekt sein');
    }
    const entries = Object.entries(report.ratings);
    if (entries.length > 100) throw new EventValidationError('Zu viele Bewertungen');
    for (const [id, value] of entries) {
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 5) throw new EventValidationError('Bewertung muss eine Zahl von 1 bis 5 sein');
      ratings[playerId(id, 'Bewertung')] = n;
    }
  }
  out.ratings = ratings;
  return out;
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

  if ('report' in body) data.report = normalizeReport(body.report);

  if ('scoreHome' in body) set('scoreHome', score(body.scoreHome, 'Ergebnis Heim'));
  if ('scoreAway' in body) set('scoreAway', score(body.scoreAway, 'Ergebnis Auswärts'));

  if (Object.keys(data).length === 0) {
    throw new EventValidationError('Keine änderbaren Felder übermittelt');
  }
  return data;
}
