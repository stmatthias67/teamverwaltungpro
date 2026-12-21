// app/api/weather/route.js
import { NextResponse } from 'next/server';
import { OPEN_METEO_URL, WEATHER_LOCATION, mapWeatherResponse } from '@/lib/weather';

// GET /api/weather - aktuelles Wetter für Stephanskirchen (15 Minuten zwischengespeichert)
export async function GET() {
  const params = new URLSearchParams({
    latitude: String(WEATHER_LOCATION.latitude),
    longitude: String(WEATHER_LOCATION.longitude),
    current: 'temperature_2m,weather_code,wind_speed_10m',
    timezone: 'Europe/Berlin',
  });
  try {
    const res = await fetch(`${OPEN_METEO_URL}?${params}`, { next: { revalidate: 900 } });
    if (!res.ok) throw new Error(`Wetterdienst antwortet mit ${res.status}`);
    const data = mapWeatherResponse(await res.json());
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('[GET /api/weather] Error:', error.message);
    return NextResponse.json(
      { success: false, message: 'Wetter derzeit nicht verfügbar' },
      { status: 502 }
    );
  }
}
