// lib/dashboard-tasks.js
// Reine Auswertungslogik für das Dashboard (ohne React, damit sie testbar bleibt).
// Alle Aufgaben stammen aus echten Termin-Daten – es gibt keine Beispiel- oder Fake-Einträge.

export const GAME_TYPES = ['MATCH', 'TOURNAMENT'];

const DAY_MS = 24 * 60 * 60 * 1000;
export const EVENTBOX_SIZE = 3;
export const TASK_LOOKAHEAD_DAYS = 14; // Anwesenheit/Kader für Termine in den nächsten 14 Tagen
export const TASK_LOOKBACK_DAYS = 60; // fehlende Ergebnisse für Spiele der letzten 60 Tage
export const MAX_TASKS = 8;

// Kommende Trainings und Spiele/Turniere, jeweils chronologisch und begrenzt.
export function splitUpcoming(events, now = new Date()) {
  const upcoming = events
    .filter((e) => new Date(e.date) >= now)
    .sort((a, b) => new Date(a.date) - new Date(b.date));

  return {
    trainings: upcoming.filter((e) => e.type === 'TRAINING').slice(0, EVENTBOX_SIZE),
    games: upcoming.filter((e) => GAME_TYPES.includes(e.type)).slice(0, EVENTBOX_SIZE),
  };
}

// Offene Aufgaben aus dem Terminstand:
// - Anwesenheit fehlt (kommende 14 Tage, noch keine Zu-/Absage erfasst)
// - Kader fehlt (kommendes Spiel/Turnier ohne Nominierung)
// - Ergebnis fehlt (Spiel/Turnier der letzten 60 Tage ohne Ergebnis)
// Erwartet `_count.attendances` und `_count.nominations` aus GET /api/events.
export function deriveOpenTasks(events, now = new Date()) {
  const tasks = [];
  const nowMs = now.getTime();

  for (const e of events) {
    const dateMs = new Date(e.date).getTime();
    const diffDays = (dateMs - nowMs) / DAY_MS;
    const isGame = GAME_TYPES.includes(e.type);
    const attendanceCount = e._count?.attendances ?? 0;
    const nominationCount = e._count?.nominations ?? 0;

    if (diffDays >= 0 && diffDays <= TASK_LOOKAHEAD_DAYS) {
      if (attendanceCount === 0) {
        tasks.push({ key: `att-${e.id}`, eventId: e.id, kind: 'ATTENDANCE', title: 'Anwesenheit erfassen', event: e, dateMs });
      }
      if (isGame && nominationCount === 0) {
        tasks.push({ key: `nom-${e.id}`, eventId: e.id, kind: 'NOMINATION', title: 'Kader nominieren', event: e, dateMs });
      }
    }

    if (isGame && diffDays < 0 && diffDays >= -TASK_LOOKBACK_DAYS && e.scoreHome == null) {
      tasks.push({ key: `score-${e.id}`, eventId: e.id, kind: 'SCORE', title: 'Ergebnis eintragen', event: e, dateMs });
    }
  }

  return tasks.sort((a, b) => a.dateMs - b.dateMs).slice(0, MAX_TASKS);
}
