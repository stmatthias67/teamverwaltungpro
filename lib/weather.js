// lib/weather.js
// Wetterdaten für Stephanskirchen über Open-Meteo (ohne API-Schlüssel).
// Nur echte Antworten werden angezeigt; bei Fehlern meldet die Oberfläche "nicht verfügbar".

export const WEATHER_LOCATION = { name: 'Stephanskirchen', latitude: 47.8667, longitude: 12.1333 };
export const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';

// WMO-Wettercodes (Open-Meteo) → deutsche Kurzbeschreibung
export function weatherLabel(code) {
  if (code === 0) return 'Klar';
  if (code === 1) return 'Überwiegend klar';
  if (code === 2) return 'Teils bewölkt';
  if (code === 3) return 'Bedeckt';
  if (code === 45 || code === 48) return 'Nebel';
  if (code >= 51 && code <= 57) return 'Nieselregen';
  if (code >= 61 && code <= 67) return 'Regen';
  if (code >= 71 && code <= 77) return 'Schneefall';
  if (code >= 80 && code <= 82) return 'Regenschauer';
  if (code === 85 || code === 86) return 'Schneeschauer';
  if (code >= 95 && code <= 99) return 'Gewitter';
  return 'Unbekannt';
}

// Antwort von Open-Meteo prüfen und auf das Nötige reduzieren. Wirft bei unvollständigen Daten.
export function mapWeatherResponse(json) {
  const c = json?.current;
  if (!c || typeof c.temperature_2m !== 'number' || typeof c.weather_code !== 'number') {
    throw new Error('Unvollständige Wetterdaten');
  }
  return {
    location: WEATHER_LOCATION.name,
    time: c.time ?? null,
    temperature: Math.round(c.temperature_2m * 10) / 10,
    windSpeed: typeof c.wind_speed_10m === 'number' ? Math.round(c.wind_speed_10m) : null,
    code: c.weather_code,
    label: weatherLabel(c.weather_code),
  };
}
