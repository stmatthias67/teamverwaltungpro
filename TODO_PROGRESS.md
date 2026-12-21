# TODO_PROGRESS – TeamverwaltungPro

Zentrale Fortschrittsliste. Ein Haken (✅ / `[x]`) steht nur, wenn die Funktion umgesetzt **und** geprüft ist (Build + Code-Verifikation bzw. Test). `BLOCKED` = nicht selbst lösbar, Grund steht daneben.

Stand der Analyse: Commit `75c0eaf` (Branch `ccr-da7c3d53-youxmo`). Baseline-Build (`npm ci`, `prisma generate`, `next build`): ✅ erfolgreich.

---

## Analyse-Befunde (Kurzfassung)

**Bugs / Fehler**
- `app/tactics/page.js`: greift auf `player.name` und `player.jerseyNumber` zu. Beides existiert im Schema nicht → `player.name.split` wirft, sobald Spieler vorhanden sind (Seite stürzt ab). Die Seite ist außerdem ein Duplikat von `teammanagement/tactics`.
- Event-Detailseite (`app/events/[eventId]/page.js`): Spielstand, Torschützen, Karten, Wechsel, Spielbericht, Analyse, Bewertungen, Video, Trainingsfokus liegen nur im React-State und werden **nie gespeichert**. Der Spielstand ist vom Spielstand in der Beteiligungsübersicht (`ParticipationGrid`, `Event.scoreHome/scoreAway`) entkoppelt → zwei Wahrheiten.
- Torschützen-/Kartenmodale: Minuten-Eingabe ist nicht verdrahtet.
- `PATCH /api/events/[id]` übernimmt den Body ungeprüft (`data: body`) → Mass Assignment, kein Typ- oder Enum-Check.
- `GET /api/players` sortiert nach Gruppe zuerst, nicht nach Nachname → Vorgabe „Nachname, dann Vorname“ nicht erfüllt.
- Mobile Bottom-Navigation (`app/layout.js`) enthält nur Teammanagement, Organisation, Einstellungen. Dashboard und Events sind auf Mobilgeräten nicht erreichbar (Sidebar ist `hidden md:flex`).
- `components/ParticipationGrid.js` nutzt `scoreHome/scoreAway` korrekt, aber der Kommentar im Schema (`Format "00:00"`) ist veraltet.

**Duplikate (gegen Vorgabe „keine doppelten Funktionen“)**
- `app/squad/page.js` ↔ `app/teammanagement/page.js` (Spielerverwaltung doppelt, Squad ohne Bearbeiten/Sortierung).
- `app/material/page.js` ↔ `app/organisation/material/page.js` (≈ 890 Zeilen Diff, Duplikat).
- `app/tactics/page.js` ↔ `app/teammanagement/tactics/page.js` (Duplikat, Fehler oben).

**Fehlende Funktionen laut Anforderungen**
- Dashboard: Eventbox mit nächsten **3 Trainings** und **3 Spielen/Turnieren** (aktuell nur 1 Event); Aufgabenbox fehlt komplett; Wetter (laut README) fehlt.
- Teammanagement: Spalten nicht sortier-/filterbar; Filter „Zu-/Absagen“ fehlt; Änderungen werden gespeichert, aber nicht automatisch.
- Kader/Taktik: Positionen LV, RV, IV, DM, ZM, LM, RM, RF, LF fehlen (vorhanden: TW/AB/MF/ST); Formationen 5v5, 6v6, 7v7, 9v9, 11v11 nur teilweise; Kaderübersicht, Kaderdurchschnitt fehlen.
- Events: Spielerbenachrichtigungen fehlen; Spielbericht/Analyse/Bewertungen nicht persistiert.
- Spielerbeurteilung (Modul E) fehlt komplett.
- Berechtigungen/Auth: Es gibt **keinerlei Authentifizierung** – alle API-Routen sind offen.

**Blockiert**
- Spielerbeurteilung (Modul E): Die „vorhandene Excel-Datei“ liegt nicht im Repo und ist mir nicht zugänglich. Ohne Kriterien und Gewichtung darf ich keine Kriterien erfinden (keine Fake-Daten).
- Auth/Berechtigungen: Entscheidung nötig, welches Modell gewünscht ist (z. B. gemeinsames Trainer-Passwort vs. Benutzerkonten). Ändert Architektur und Login-Flow.

---

## Aufgabenliste (priorisiert)

### P1 – Fehler & Duplikate
- [x] **T1** `/tactics` Absturz beheben und Duplikat entfernen (Redirect auf `/teammanagement/tactics`, Dashboard-Links prüfen)
- [x] **T2** `/squad` → Redirect auf `/teammanagement` (Duplikat entfernen, Dashboard-Link anpassen)
- [x] **T3** `/material` → Redirect auf `/organisation/material` (Duplikat entfernen)
- [x] **T4** Mobile Bottom-Navigation: Dashboard und Events ergänzen
- [x] **T5** API `GET /api/players`: Sortierung Nachname → Vorname
- [x] **T6** `PATCH /api/events/[id]`: Felder-Allowlist + Validierung (Typ, Enum, Ganzzahl-Score, Datum)

### P2 – Dashboard
- [x] **T7** Eventbox: nächste 3 Trainings + nächste 3 Spiele/Turniere mit Art, Tag, Datum, Uhrzeit, Ort
- [x] **T8** Aufgabenbox aus echten Daten ableiten (kommende Termine ohne Anwesenheit, Spiele ohne Nominierung, vergangene Spiele ohne Ergebnis)
- [x] **T9** Schnellzugriff-Liste prüfen (Links auf kanonische Routen)

### P3 – Teammanagement
- [x] **T10** Spielerliste: jede Spalte sortierbar und filterbar (Name, Jahrgang, Fuß, Gruppe, Nationalität, Eltern)
- [x] **T11** Zu-/Absagen-Filter im Beteiligungsraster (`ParticipationGrid`)
- [x] **T12** Automatisches Speichern im Beteiligungsraster prüfen und sichtbar machen (Score-Draft)

### P4 – Events
- [x] **T13** Event-Bericht persistieren: Spielstand, Notizen, Analyse, Torschützen, Karten, Wechsel, Video, Trainingsfokus (Schema-Feld `report Json?`, Auto-Save mit Debounce)
- [x] **T14** Spielstand in Event-Detailseite und Beteiligungsraster auf eine Datenquelle zusammenführen
- [x] **T15** Torschützen-/Kartenmodale: Minute verdrahten und Eintrag speichern
- [x] **T16** Spielerbenachrichtigung: WhatsApp-Nachricht je Termin vorbereiten (wa.me, ohne externe API)

### P5 – Kader & Taktik
- [x] **T17** Positionen TW, LV, RV, IV, DM, ZM, LM, RM, ST, RF, LF im Taktik-Board
- [x] **T18** Formationen 5v5, 6v6, 7v7, 9v9, 11v11 vollständig
- [x] **T19** Rückennummern und Positionszuweisung je Spiel verifizieren
- [x] **T20** Kaderübersicht (Datum, Treffpunkt, Ort, Kader, Spieler) je Event
- [x] **T21** Letzte Ansicht und Eingaben bei Seitenwechsel beibehalten

### P6 – Weitere Module
- [ ] **T22** Wetteranzeige im Dashboard (Open-Meteo, Stephanskirchen) – umgesetzt und im Fehlerfall geprüft; Live-Abruf BLOCKIERT: `api.open-meteo.com` steht nicht in der Umgebungs-Allowlist (Freigabe durch den Auftraggeber nötig)
- [x] **T23** Trikotwäsche/Jersey-Issues: UI-Verbindung geprüft (`/api/laundry` und `/api/jersey-issues` 200, Fairness-Ansicht lädt, keine Seitenfehler, mobil ohne Überlauf)
- [x] **T24** Check-in: `alert()` durch Inline-Fehlerhinweis ersetzen (`setError`)

### BLOCKED
- [ ] **B1** Spielerbeurteilung (Modul E) – Excel-Datei und Kriterien fehlen im Repo
- [ ] **B2** Authentifizierung / Berechtigungen – Entscheidung des Auftraggebers nötig
- [ ] **B3** Spielerbenachrichtigung per echter Push/SMS/E-Mail – externer Dienst und Zugangsdaten fehlen (T16 deckt den WhatsApp-Weg ab)

---

## Fortschritt / Log

- T1–T3: Duplikate `app/squad`, `app/tactics` (Absturz: `player.name`), `app/material` entfernt; alte URLs per `next.config.js` umgeleitet. Build grün (26 → 23 Seiten).
- T4: Mobile Bottom-Navigation zeigt jetzt Dashboard, Events, Teammanagement, Organisation, Einstellungen. Dashboard-Aktivzustand nur exakt auf `/`.
- T5: `GET /api/players` sortiert Nachname → Vorname.
- T6: Neues Modul `lib/event-validation.js`; `PATCH /api/events/[id]` übernimmt nur Allowlist-Felder, validiert Typ/Datum/Score/Text. 15 Testfälle als Node-Skript geprüft (alle grün).
- T7: Dashboard-Eventbox zeigt die nächsten 3 Trainings und die nächsten 3 Spiele/Turniere (Art, Tag, Datum, Uhrzeit, Ort). Auswertung in `lib/dashboard-tasks.js`.
- T8: Aufgabenbox aus echten Termindaten: Anwesenheit fehlt (14 Tage), Kader fehlt (Spiel ohne Nominierung), Ergebnis fehlt (Spiel der letzten 60 Tage). Die API liefert dafür `_count` je Event.
- T9: Schnellzugriff zeigt nur noch kanonische Routen (`/teammanagement` statt `/squad`).
- T10: Spielerliste sortierbar (Klick auf Spaltenkopf, Pfeil zeigt Richtung) und pro Spalte filterbar (Text bzw. Auswahl Fuß/Gruppe). Standard: Nachname, dann Vorname. Filter-Zeile bleibt auch bei 0 Treffern sichtbar.
- Prüfung: Lokale Postgres-16-Instanz (Testdatenbank, nicht im Repo), Produktionsbuild gestartet. API: 13/13 Prüfungen grün (Validierung, Mass-Assignment-Schutz, Persistenz). Browser (Playwright, Desktop + 390 px): 23/23 grün, keine Konsolen-/Seitenfehler.
- Beim Test gefundene und behobene Fehler in T10: Auswahlfilter verglichen Kleinbuchstaben mit Großbuchstaben (`a` ≠ `A`); Tabelle verschwand bei 0 Treffern samt Filtern.
- T13: Event-Bericht wird gespeichert. Spielstand und Notizen am Event (`scoreHome`, `scoreAway`, `notes`), übrige Berichtsdaten im neuen Feld `Event.report` (JSON). Validierung in `normalizeReport` (Minuten 0–130, Kartentyp, Bewertungen 1–5, Video nur http/https, Listen-Limits). Unbekannte Schlüssel werden verworfen, Spieler-IDs werden gegen die DB geprüft. Auto-Save mit 600 ms Debounce, Statusanzeige, Senden bei Seitenwechsel per `keepalive`. Schema-Änderung ist additiv (nullable), `npm run build` ruft `prisma db push` auf.
- T14: Spielstand hat nur noch eine Quelle (`Event.scoreHome/scoreAway`). Event-Seite und Beteiligungsübersicht lesen und schreiben dieselben Felder.
- T15: Tor- und Kartenmodale: Spieler-Auswahl und Minute validiert, Eintrag gespeichert, Einträge entfernbar, Spielverlauf zeigt beides. Leeres Modal erklärt, dass zuerst nominiert werden muss. Tote Schaltflächen „Einwechslung“ (ohne Modal) entfernt; „Bewertung“ öffnet jetzt den Analyse-Tab.
- Prüfung: API 15/15 (Validierung Bericht), Event-Ablauf im Browser 13/13 (Score, Tor, Karte, Reload, Entfernen, Analyse, ungültiger/gültiger Videolink). Test-DB lokal, Testdaten nur dort.
- T11: Beteiligungsraster hat den Filter „Rückmeldung“ (Alle / mit Zusage / mit Absage / ohne Rückmeldung), Zähler „x von y Spielern“.
- T12: Anwesenheit speichert sofort (x/n), Ergebnis speichert beim Verlassen des Feldes oder mit Enter. Geleertes Ergebnisfeld entfernt das Ergebnis, statt einen Formatfehler zu zeigen.
- T16: Event-Übersicht: „Eltern benachrichtigen“ mit vorausgefülltem, editierbarem Text und WhatsApp-Link (`wa.me`) pro Elternteil. Keine externe API. Nummern ohne Ländervorwahl (z. B. 0170…) und reine Benutzernamen werden nicht verlinkt, sondern mit Grund angezeigt.
- Prüfung: Nummern-/Textlogik 11/11 (Node). Browser: Benachrichtigungs-Links für Kreis „Alle Spieler“ korrekt erzeugt; Raster-Filter 7/7; keine Seitenfehler.
- T17/T18: Formationen nach Vorgabe für 5v5 (2-1-1, 1-2-1), 6v6 (2-2-1, 2-1-2), 7v7 (2-3-1, 3-2-1), 9v9 (3-3-2, 3-2-3), 11v11 (4-3-3, 4-4-2, 4-2-3-1). Positionen TW, LV, RV, IV, DM, ZM, LM, RM, ST, RF, LF. Gleiche Kürzel werden nummeriert (IV-1, IV-2).
- T19: Rückennummer je Spieler: Duplikate werden im Client gemeldet, beim Speichern geprüft und serverseitig abgelehnt. Spieler mit Nummer 1 steht automatisch im Tor.
- T20: Kaderübersicht je Spiel: Datum, Anstoß, Treffpunkt, Ort, Formation, Startelf in Positionsreihenfolge, Ersatzbank, nicht dabei.
- T21: Zuletzt gewähltes Spiel und Formation bleiben erhalten (`localStorage`, pro Browser). Ungespeicherte Aufstellung wird als Entwurf wiederhergestellt und mit Hinweis angezeigt, bis gespeichert wird.
- Backend (in dieser Runde mitgeprüft): `PUT /api/nominations` hatte einen Datenverlust-Fehler. Die Aufstellung wurde erst gelöscht, dann Zeile für Zeile neu angelegt, ohne Transaktion. Jetzt: vollständige Prüfung (lib/nomination-validation.js, 13/13 Tests), dann eine Transaktion. API-Test: fehlerhafter Speichervorgang lässt die alte Aufstellung unverändert (8/8).
- Beim Browser-Test gefunden und behoben: Laufzeitfehler „Cannot access before initialization“, sobald ein Spieler auf dem Feld steht (Kaderübersicht rief `nameOf` zu früh auf).
- Browser-Test Taktik: 16/16 grün, keine Seitenfehler, mobil ohne Seitenüberlauf.
- Hinweis: Gespeicherte Aufstellungen mit alten Positionen (AB-/MF-Kürzel) erscheinen nicht mehr auf dem Feld, sondern gelten als „nicht dabei“. Betrifft nur Altdaten aus der vorherigen Formation-Version.
- T22: `lib/weather.js` (Mapping WMO-Code → Text, Antwortprüfung) und `app/api/weather/route.js` (Cache 15 min, 502 bei Fehler). Dashboard-Infobox lädt unabhängig von den Termindaten. Unit 8/8. Browser: im Fehlerfall zeigt die Box „Wetter derzeit nicht verfügbar“, Termin-Boxen bleiben intakt, keine Seitenfehler. Live-Abruf nicht geprüft (Host gesperrt).
- T23/T24: Trikotwäsche-Seite lädt ohne Fehler (Browser). Check-in: Fehler erscheint als Hinweis im Formular statt als `alert()`.
- Abschluss-Regression: Unit 76/76, API 21/21, Browser 59/59 (Ausgabe in Testskripten, siehe oben); Produktionsbuild grün.
