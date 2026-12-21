// app/page.js
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Clock,
  MapPin,
  Car,
  ChevronRight,
  Users,
  CalendarCheck,
  Shirt,
  Settings,
  Dumbbell,
  Flag,
  Trophy,
  ListChecks,
  AlertCircle,
} from 'lucide-react';
import { splitUpcoming, deriveOpenTasks } from '@/lib/dashboard-tasks';
import { Thermometer, Wind } from 'lucide-react';

const TYPE_LABEL = { TRAINING: 'Training', MATCH: 'Spiel', TOURNAMENT: 'Turnier' };
const TYPE_ICON = { TRAINING: Dumbbell, MATCH: Flag, TOURNAMENT: Trophy };
const TASK_HINT = {
  ATTENDANCE: 'Im Event die Anwesenheit eintragen',
  NOMINATION: 'Spielerkader für das Spiel festlegen',
  SCORE: 'Ergebnis im Event hinterlegen',
};

const ACTIONS = [
  { href: '/teammanagement', label: 'Teammanagement', hint: 'Spieler hinzufügen und bearbeiten', Icon: Users },
  { href: '/events', label: 'Events', hint: 'Training, Spiele, Turniere', Icon: CalendarDays },
  { href: '/check-in', label: 'Check-in', hint: 'Anwesenheit erfassen', Icon: CalendarCheck },
  { href: '/organisation/material', label: 'Material', hint: 'Trikots und Ausrüstung', Icon: Shirt },
  { href: '/settings', label: 'Einstellungen', hint: 'Design und Darstellung', Icon: Settings },
];

const formatDay = (date) => new Date(date).toLocaleDateString('de-DE', { weekday: 'short' });
const formatDate = (date) => new Date(date).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const formatTime = (date) => new Date(date).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export default function DashboardPage() {
  const [playerCount, setPlayerCount] = useState(0);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [weather, setWeather] = useState({ status: 'loading', data: null });

  useEffect(() => {
    loadDashboardData();
    loadWeather();
  }, []);

  // Wetter ist unabhängig vom Rest: Fehler blockieren das Dashboard nicht
  async function loadWeather() {
    try {
      const res = await fetch('/api/weather');
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Wetter nicht verfügbar');
      setWeather({ status: 'ok', data: json.data });
    } catch {
      setWeather({ status: 'error', data: null });
    }
  }

  async function loadDashboardData() {
    try {
      setError(null);
      const [playersRes, eventsRes] = await Promise.all([fetch('/api/players'), fetch('/api/events')]);
      if (!playersRes.ok || !eventsRes.ok) throw new Error('Dashboard-Daten konnten nicht geladen werden');
      const playersData = await playersRes.json();
      const eventsData = await eventsRes.json();

      setPlayerCount(playersData.data?.length || 0);
      setEvents(eventsData.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const now = new Date();
  const { trainings, games } = splitUpcoming(events, now);
  const openTasks = deriveOpenTasks(events, now);
  const upcomingCount = events.filter((e) => new Date(e.date) >= now).length;

  const STATS = [
    { label: 'Spieler', value: playerCount },
    { label: 'Kommende Events', value: upcomingCount },
    { label: 'Trainings', value: events.filter((e) => e.type === 'TRAINING').length },
    { label: 'Spiele', value: events.filter((e) => e.type === 'MATCH' || e.type === 'TOURNAMENT').length },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-[28px] leading-[1.15] font-medium text-fg">Übersicht</h1>
        <p className="text-fg2 mt-1">SV Schloßberg</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 rounded-lg border border-neg/40 text-neg">
          <AlertCircle size={16} strokeWidth={1.5} className="shrink-0" />
          {error}
        </div>
      )}

      {/* Infobox: Wetter am Vereinsstandort */}
      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-fg2">Wetter · Stephanskirchen</p>
          {weather.status === 'loading' && <p className="text-muted text-[14px] mt-2">Lädt …</p>}
          {weather.status === 'error' && <p className="text-fg2 text-[14px] mt-2">Wetter derzeit nicht verfügbar</p>}
          {weather.status === 'ok' && (
            <p className="text-[14px] text-fg2 mt-2">{weather.data.label}</p>
          )}
        </div>
        {weather.status === 'ok' && (
          <div className="flex items-center gap-5 text-fg">
            <span className="flex items-center gap-2">
              <Thermometer size={16} strokeWidth={1.5} className="text-muted" />
              <span className="num text-[28px] leading-none font-medium">{weather.data.temperature.toFixed(1).replace('.', ',')} °C</span>
            </span>
            {weather.data.windSpeed != null && (
              <span className="flex items-center gap-2 text-fg2">
                <Wind size={16} strokeWidth={1.5} className="text-muted" />
                <span className="num text-[14px]">{weather.data.windSpeed} km/h</span>
              </span>
            )}
          </div>
        )}
      </section>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STATS.map((item) => (
          <div key={item.label} className="card py-4">
            <p className="text-sm text-fg2">{item.label}</p>
            <p className="num text-[28px] leading-none font-medium text-fg mt-3">{loading ? '–' : item.value}</p>
          </div>
        ))}
      </div>

      {/* Eventbox: 3 Trainings, 3 Spiele/Turniere */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <EventBox title="Nächste Trainings" emptyText="Keine kommenden Trainings" events={trainings} loading={loading} />
        <EventBox title="Nächste Spiele & Turniere" emptyText="Keine kommenden Spiele oder Turniere" events={games} loading={loading} />
      </div>

      {/* Aufgabenbox */}
      <section className="card">
        <div className="flex items-center gap-2.5 mb-4">
          <ListChecks size={16} strokeWidth={1.5} className="text-muted" />
          <h2 className="text-[15px] font-medium text-fg">Offene Aufgaben</h2>
        </div>
        {loading ? (
          <p className="text-muted text-[14px]">Lädt …</p>
        ) : openTasks.length === 0 ? (
          <p className="text-fg2 text-[14px]">Keine offenen Aufgaben</p>
        ) : (
          <ul className="divide-y divide-line">
            {openTasks.map((task) => (
              <li key={task.key}>
                <Link
                  href={task.kind === 'SCORE' ? '/teammanagement/matches' : `/events/${task.eventId}`}
                  className="flex items-center gap-3 py-3 px-1 rounded-lg transition-colors duration-150 ease-ui hover:bg-raised"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] text-fg">
                      {task.title} <span className="text-fg2">· {task.event.title}</span>
                    </p>
                    <p className="text-[13px] text-muted num mt-0.5">
                      {formatDay(task.event.date)}, {formatDate(task.event.date)} · {TASK_HINT[task.kind]}
                    </p>
                  </div>
                  <ChevronRight size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quick Actions */}
      <section>
        <h2 className="text-[15px] font-medium text-fg mb-3">Schnellzugriff</h2>
        <div className="card p-1 divide-y divide-line">
          {ACTIONS.map(({ href, label, hint, Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-3 rounded-lg first:rounded-t-[11px] last:rounded-b-[11px] transition-colors duration-150 ease-ui hover:bg-raised"
            >
              <Icon size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] text-fg">{label}</p>
                <p className="text-[13px] text-muted">{hint}</p>
              </div>
              <ChevronRight size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
            </Link>
          ))}
        </div>
      </section>

      {/* Footer */}
      <p className="text-center text-muted text-[13px] pt-6 border-t border-line">TeamManager Pro 3.0</p>
    </div>
  );
}

function EventBox({ title, emptyText, events, loading }) {
  return (
    <section className="card">
      <h2 className="text-[15px] font-medium text-fg mb-3">{title}</h2>
      {loading ? (
        <p className="text-muted text-[14px]">Lädt …</p>
      ) : events.length === 0 ? (
        <p className="text-fg2 text-[14px]">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-line">
          {events.map((event) => {
            const Icon = TYPE_ICON[event.type] || CalendarDays;
            return (
              <li key={event.id}>
                <Link
                  href={`/events/${event.id}`}
                  className="flex items-start gap-3 py-3 px-1 rounded-lg transition-colors duration-150 ease-ui hover:bg-raised"
                >
                  <Icon size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-muted" />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] text-fg truncate">{event.title}</p>
                      <span className="badge">{TYPE_LABEL[event.type]}</span>
                    </div>
                    <div className="mt-1.5 space-y-1 text-[13px] text-fg2">
                      <p className="flex items-center gap-2">
                        <CalendarDays size={14} strokeWidth={1.5} className="shrink-0 text-muted" />
                        <span className="num">
                          {formatDay(event.date)}, {formatDate(event.date)}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <Clock size={14} strokeWidth={1.5} className="shrink-0 text-muted" />
                        <span className="num">{formatTime(event.date)} Uhr</span>
                      </p>
                      <p className="flex items-center gap-2 min-w-0">
                        <MapPin size={14} strokeWidth={1.5} className="shrink-0 text-muted" />
                        <span className="truncate">{event.location}</span>
                      </p>
                      {event.distanceInfo && (
                        <p className="flex items-center gap-2 min-w-0">
                          <Car size={14} strokeWidth={1.5} className="shrink-0 text-muted" />
                          <span className="truncate">{event.distanceInfo}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
