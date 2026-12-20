import { places, Problem, summarizeWeather } from './domain.mjs';

const cache = new Map();
const istSlot = (date, hours) => {
  const t = new Date(date.getTime() + hours * 3600000);
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' }).format(t);
};
export function scenarioWeather(place, now = new Date(), reason = 'Selected demonstration scenario') {
  const points = [9, 7, 5, 4, 4, 6, 9, 12].map((temperature,i) => ({ time: istSlot(now, i*3), temperature, humidity: [86,92,94,96,95,89,78,71][i] }));
  return { place: places[place].name, source: 'scenario', reason, fetchedAt: now.toISOString(), points, currentTemperature: points[0].temperature, currentHumidity: points[0].humidity };
}
export async function getWeather(place, mode, reports = [], fetcher = fetch) {
  if (!places[place]) throw new Problem(400, 'Unknown location.');
  if (mode === 'scenario') {
    const result = scenarioWeather(place);
    return { ...result, ...summarizeWeather(result, reports) };
  }
  const now = new Date();
  try {
    let data = cache.get(place);
    if (!data || Date.now() - Date.parse(data.fetchedAt) > 15*60000) {
      const p = places[place];
      const params = new URLSearchParams({ latitude: p.lat, longitude: p.lon, hourly: 'temperature_2m,relative_humidity_2m', current: 'temperature_2m,relative_humidity_2m', timezone: 'Asia/Kolkata', forecast_days: '2' });
      const response = await fetcher(`https://api.open-meteo.com/v1/forecast?${params}`, { signal: AbortSignal.timeout(5500) });
      if (!response.ok) throw new Error('Weather provider unavailable');
      const json = await response.json();
      const start = json.hourly.time.findIndex(t => t >= json.current.time.slice(0,13) + ':00');
      if (start < 0) throw new Error('Forecast missing');
      const points = [];
      for (let i = start; i < Math.min(start + 24, json.hourly.time.length); i++) {
        points.push({ time: json.hourly.time[i], temperature: json.hourly.temperature_2m[i], humidity: json.hourly.relative_humidity_2m[i] });
      }
      if (points.length < 8 || points.some(p => typeof p.temperature !== 'number') || !Number.isFinite(json.current.temperature_2m) || !Number.isFinite(json.current.relative_humidity_2m)) throw new Error('Forecast incomplete');
      data = { place: p.name, source: 'live', fetchedAt: now.toISOString(), points, currentTemperature: json.current.temperature_2m, currentHumidity: json.current.relative_humidity_2m, reason: 'Regional forecast from Open-Meteo' };
      cache.set(place, data);
    }
    return { ...data, ...summarizeWeather(data, reports) };
  } catch {
    const result = scenarioWeather(place, now, 'Live weather is unavailable. Showing labeled sample data.');
    return { ...result, ...summarizeWeather(result, reports) };
  }
}
