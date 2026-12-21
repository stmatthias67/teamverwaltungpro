// lib/nomination-validation.js
// Validierung der Aufstellung (PUT /api/nominations). Alles wird vor dem Schreiben geprüft,
// damit nie ein halb geschriebener Stand entsteht.

const STATUSES = ['FIELD', 'BENCH', 'NOT_NOMINATED'];
const POSITION_RE = /^[A-Z]{1,3}-\d{1,2}$/;
const MAX_NOMINATIONS = 200;

export class NominationValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NominationValidationError';
  }
}

export function normalizeNominations(nominations) {
  if (!Array.isArray(nominations)) throw new NominationValidationError('nominations muss ein Array sein');
  if (nominations.length > MAX_NOMINATIONS) throw new NominationValidationError('Zu viele Einträge');

  const seenPlayers = new Set();
  const jerseys = new Map();
  const positions = new Set();

  return nominations.map((nom, i) => {
    const label = `Eintrag ${i + 1}`;
    if (!nom || typeof nom !== 'object') throw new NominationValidationError(`${label}: ungültig`);

    const playerId = typeof nom.playerId === 'string' ? nom.playerId.trim() : '';
    if (!playerId || playerId.length > 64) throw new NominationValidationError(`${label}: ungültige Spieler-ID`);
    if (seenPlayers.has(playerId)) throw new NominationValidationError('Ein Spieler ist mehrfach aufgeführt');
    seenPlayers.add(playerId);

    if (!STATUSES.includes(nom.status)) throw new NominationValidationError(`${label}: ungültiger Status`);

    let jerseyNumber = null;
    if (nom.status !== 'NOT_NOMINATED' && nom.jerseyNumber != null && nom.jerseyNumber !== '') {
      const n = Number(nom.jerseyNumber);
      if (!Number.isInteger(n) || n < 1 || n > 99) throw new NominationValidationError('Rückennummer muss zwischen 1 und 99 liegen');
      if (jerseys.has(n)) throw new NominationValidationError(`Rückennummer ${n} ist mehrfach vergeben`);
      jerseys.set(n, playerId);
      jerseyNumber = n;
    }

    let position = null;
    if (nom.status === 'FIELD' && nom.position != null && nom.position !== '') {
      if (typeof nom.position !== 'string' || !POSITION_RE.test(nom.position)) {
        throw new NominationValidationError(`${label}: ungültige Position`);
      }
      if (positions.has(nom.position)) throw new NominationValidationError(`Position ${nom.position} ist mehrfach belegt`);
      positions.add(nom.position);
      position = nom.position;
    }

    return { playerId, status: nom.status, jerseyNumber, position };
  });
}
