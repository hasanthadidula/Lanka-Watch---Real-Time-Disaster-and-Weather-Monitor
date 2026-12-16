import { SRI_LANKA_DISTRICTS, type SriLankaDistrict } from '../types/disaster.js';

export interface CityCoordinates {
  name: SriLankaDistrict;
  lat: number;
  lng: number;
  province: string;
}

export const SRI_LANKA_CITIES: CityCoordinates[] = [
  { name: 'Colombo', lat: 6.9271, lng: 79.8612, province: 'Western' },
  { name: 'Kandy', lat: 7.2906, lng: 80.6337, province: 'Central' },
  { name: 'Galle', lat: 6.0535, lng: 80.221, province: 'Southern' },
  { name: 'Ratnapura', lat: 6.6828, lng: 80.3992, province: 'Sabaragamuwa' },
  { name: 'Nuwara Eliya', lat: 6.9497, lng: 80.7891, province: 'Central' },
  { name: 'Jaffna', lat: 9.6615, lng: 80.0255, province: 'Northern' },
  { name: 'Kurunegala', lat: 7.4863, lng: 80.3647, province: 'North Western' },
  { name: 'Trincomalee', lat: 8.5874, lng: 81.2152, province: 'Eastern' },
  { name: 'Anuradhapura', lat: 8.3114, lng: 80.4037, province: 'North Central' },
  { name: 'Badulla', lat: 6.9934, lng: 81.055, province: 'Uva' },
  { name: 'Batticaloa', lat: 7.731, lng: 81.6747, province: 'Eastern' },
  { name: 'Matara', lat: 5.9549, lng: 80.555, province: 'Southern' },
  { name: 'Hambantota', lat: 6.1429, lng: 81.1212, province: 'Southern' },
  { name: 'Polonnaruwa', lat: 7.9403, lng: 81.0188, province: 'North Central' },
  { name: 'Gampaha', lat: 7.084, lng: 79.9939, province: 'Western' },
  { name: 'Kalutara', lat: 6.5854, lng: 79.9607, province: 'Western' },
  { name: 'Kegalle', lat: 7.2513, lng: 80.3464, province: 'Sabaragamuwa' },
  { name: 'Matale', lat: 7.4675, lng: 80.6234, province: 'Central' },
  { name: 'Ampara', lat: 7.2975, lng: 81.682, province: 'Eastern' },
  { name: 'Puttalam', lat: 8.0408, lng: 79.8394, province: 'North Western' },
  { name: 'Monaragala', lat: 6.8728, lng: 81.3507, province: 'Uva' },
  { name: 'Vavuniya', lat: 8.7542, lng: 80.4982, province: 'Northern' },
  { name: 'Mannar', lat: 8.981, lng: 79.9044, province: 'Northern' },
  { name: 'Mullaitivu', lat: 9.2671, lng: 80.8142, province: 'Northern' },
  { name: 'Kilinochchi', lat: 9.3803, lng: 80.377, province: 'Northern' },
];

export type WeatherConditionKind =
  | 'sunny'
  | 'partly-cloudy'
  | 'cloudy'
  | 'rain'
  | 'storm';

export interface HourlySlot {
  timeLabel: string;
  tempC: number;
  precipChance: number;
  precipMm: number;
  condition: WeatherConditionKind;
  label: string;
}

export interface DailySlot {
  dayLabel: string;
  tempMaxC: number;
  tempMinC: number;
  precipChance: number;
  precipMm: number;
  condition: WeatherConditionKind;
  label: string;
}

export interface OtherCitySummary {
  city: SriLankaDistrict;
  province: string;
  tempC: number;
  condition: WeatherConditionKind;
  label: string;
  precipChance: number;
}

export interface WeatherDashboardData {
  city: SriLankaDistrict;
  province: string;
  observedAt: string;
  current: {
    tempC: number;
    feelsLikeC: number;
    highC: number;
    lowC: number;
    humidity: number;
    windSpeedKmh: number;
    uvIndex: number;
    uvLabel: string;
    precipChance: number;
    precipMm: number;
    condition: WeatherConditionKind;
    conditionLabel: string;
  };
  sun: {
    sunrise: string;
    sunset: string;
    dayLength: string;
  };
  tomorrow: {
    tempC: number;
    condition: WeatherConditionKind;
    label: string;
  };
  hourly: HourlySlot[];
  hourlyTrend: HourlySlot[];
  daily: DailySlot[];
  rainTimeline: { label: string; chance: number }[];
  otherCities: OtherCitySummary[];
}

export function mapWmoCode(code: number): { condition: WeatherConditionKind; label: string } {
  if (code === 0 || code === 1) {
    return { condition: 'sunny', label: code === 0 ? 'Clear Sky' : 'Mainly Clear' };
  }
  if (code === 2) {
    return { condition: 'partly-cloudy', label: 'Partly Cloudy' };
  }
  if (code === 3 || code === 45 || code === 48) {
    return { condition: 'cloudy', label: code === 3 ? 'Overcast' : 'Mist / Cloudy' };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: 'rain', label: code >= 63 || code >= 81 ? 'Heavy Showers' : 'Light Rain' };
  }
  if (code >= 95) {
    return { condition: 'storm', label: 'Thunder Storm' };
  }
  return { condition: 'partly-cloudy', label: 'Scattered Clouds' };
}

function uvCategory(uv: number): string {
  if (uv >= 11) return 'Extreme';
  if (uv >= 8) return 'Very High';
  if (uv >= 6) return 'High';
  if (uv >= 3) return 'Moderate';
  return 'Low';
}

function formatClock12(isoLocal: string): { time: string; period: string } {
  const m = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!m) return { time: '6:05', period: 'AM' };
  const h24 = Number(m[1]);
  const min = m[2];
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { time: `${h12}:${min}`, period };
}

function computeDayLength(sunriseIso: string, sunsetIso: string): string {
  const s1 = Date.parse(sunriseIso);
  const s2 = Date.parse(sunsetIso);
  if (Number.isNaN(s1) || Number.isNaN(s2) || s2 <= s1) return '11 hr 48 min';
  const diffMin = Math.round((s2 - s1) / 60_000);
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${hrs} hr ${mins} min`;
}

const FEATURED_OTHER_CITIES: SriLankaDistrict[] = [
  'Colombo',
  'Kandy',
  'Galle',
  'Ratnapura',
  'Nuwara Eliya',
  'Jaffna',
  'Kurunegala',
  'Trincomalee',
];

const weatherCache = new Map<string, { data: WeatherDashboardData; expiresAt: number }>();
const inFlightWeather = new Map<string, Promise<WeatherDashboardData>>();

export async function fetchSriLankaWeather(requestedCity?: string): Promise<WeatherDashboardData> {
  const normalized = (requestedCity ?? 'Colombo').trim().toLowerCase();
  const cityMeta =
    SRI_LANKA_CITIES.find((c) => c.name.toLowerCase() === normalized) ??
    SRI_LANKA_CITIES.find((c) => c.name.toLowerCase().includes(normalized)) ??
    SRI_LANKA_CITIES[0];

  const cacheKey = cityMeta.name;
  const cached = weatherCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data;
  }

  const inflight = inFlightWeather.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const otherCityMetas = FEATURED_OTHER_CITIES.filter((n) => n !== cityMeta.name)
    .slice(0, 6)
    .map((n) => SRI_LANKA_CITIES.find((c) => c.name === n)!)
    .filter(Boolean);

  const primaryUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${cityMeta.lat}&longitude=${cityMeta.lng}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation_probability,precipitation` +
    `&hourly=temperature_2m,precipitation_probability,precipitation,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,precipitation_sum` +
    `&timezone=Asia%2FColombo&forecast_days=7`;

  const batchLats = otherCityMetas.map((c) => c.lat).join(',');
  const batchLngs = otherCityMetas.map((c) => c.lng).join(',');
  const batchUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${batchLats}&longitude=${batchLngs}` +
    `&current=temperature_2m,weather_code,precipitation_probability&timezone=Asia%2FColombo&forecast_days=1`;

  const work = (async (): Promise<WeatherDashboardData> => {
    const [primaryRes, batchRes] = await Promise.all([
      fetch(primaryUrl, { cache: 'no-store', signal: AbortSignal.timeout(6500) }),
      fetch(batchUrl, { cache: 'no-store', signal: AbortSignal.timeout(5500) }).catch(() => null),
    ]);

    if (!primaryRes.ok) {
      throw new Error(`Weather upstream returned ${primaryRes.status}`);
    }

  const primary = (await primaryRes.json()) as {
    current: {
      time: string;
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
      precipitation_probability?: number;
      precipitation?: number;
    };
    hourly: {
      time: string[];
      temperature_2m: number[];
      precipitation_probability: number[];
      precipitation?: number[];
      weather_code: number[];
    };
    daily: {
      time: string[];
      weather_code: number[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      sunrise: string[];
      sunset: string[];
      uv_index_max: number[];
      precipitation_probability_max: number[];
      precipitation_sum?: number[];
    };
  };

  const currentMapped = mapWmoCode(primary.current.weather_code);
  const uvRaw = primary.daily.uv_index_max?.[0] ?? 5;
  const sunriseRaw = primary.daily.sunrise?.[0] ?? '2026-12-09T06:08';
  const sunsetRaw = primary.daily.sunset?.[0] ?? '2026-12-09T17:55';
  const sr = formatClock12(sunriseRaw);
  const ss = formatClock12(sunsetRaw);

  // Pick next 5 hourly intervals starting from current hour + 18h trend window
  const currentHourPrefix = primary.current.time.slice(0, 13);
  let startIdx = primary.hourly.time.findIndex((t) => t.startsWith(currentHourPrefix));
  if (startIdx < 0) startIdx = 0;

  const hourlyTrend: HourlySlot[] = [];
  for (let i = startIdx; i < Math.min(startIdx + 18, primary.hourly.time.length); i++) {
    const tStr = primary.hourly.time[i];
    const clock = formatClock12(tStr);
    const hourNum = clock.time.split(':')[0];
    const mapped = mapWmoCode(primary.hourly.weather_code[i] ?? 2);
    hourlyTrend.push({
      timeLabel: i === startIdx ? 'Now' : `${hourNum} ${clock.period}`,
      tempC: Math.round(primary.hourly.temperature_2m[i] ?? primary.current.temperature_2m),
      precipChance: Math.round(primary.hourly.precipitation_probability[i] ?? 0),
      precipMm: Number((primary.hourly.precipitation?.[i] ?? 0).toFixed(1)),
      condition: mapped.condition,
      label: mapped.label,
    });
  }
  const hourly = hourlyTrend.slice(0, 5);

  const daily: DailySlot[] = (primary.daily.time ?? []).slice(0, 7).map((dateStr, idx) => {
    const dt = new Date(`${dateStr}T00:00:00+05:30`);
    const dayLabel =
      idx === 0
        ? 'Today'
        : new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(dt);
    const mapped = mapWmoCode(primary.daily.weather_code[idx] ?? 2);
    return {
      dayLabel,
      tempMaxC: Math.round(primary.daily.temperature_2m_max[idx] ?? 28),
      tempMinC: Math.round(primary.daily.temperature_2m_min[idx] ?? 23),
      precipChance: Math.round(primary.daily.precipitation_probability_max[idx] ?? 20),
      precipMm: Number((primary.daily.precipitation_sum?.[idx] ?? 0).toFixed(1)),
      condition: mapped.condition,
      label: mapped.label,
    };
  });

  const rainTimeline = daily.slice(0, 6).map((d) => ({
    label: d.dayLabel,
    chance: d.precipChance,
  }));

  const tomorrowDaily = daily[1] ?? daily[0];

  const otherCities: OtherCitySummary[] = [];
  if (batchRes && batchRes.ok) {
    const batchJson = (await batchRes.json()) as
      | Array<{
          current: {
            temperature_2m: number;
            weather_code: number;
            precipitation_probability?: number;
          };
        }>
      | {
          current: {
            temperature_2m: number;
            weather_code: number;
            precipitation_probability?: number;
          };
        };
    const arr = Array.isArray(batchJson) ? batchJson : [batchJson];
    otherCityMetas.forEach((meta, idx) => {
      const item = arr[idx];
      if (!item?.current) return;
      const mapped = mapWmoCode(item.current.weather_code);
      otherCities.push({
        city: meta.name,
        province: meta.province,
        tempC: Math.round(item.current.temperature_2m),
        condition: mapped.condition,
        label: mapped.label,
        precipChance: Math.round(item.current.precipitation_probability ?? 0),
      });
    });
  }

  const data: WeatherDashboardData = {
    city: cityMeta.name,
    province: cityMeta.province,
    observedAt: primary.current.time,
    current: {
      tempC: Math.round(primary.current.temperature_2m),
      feelsLikeC: Math.round(primary.current.apparent_temperature),
      highC: Math.round(primary.daily.temperature_2m_max?.[0] ?? primary.current.temperature_2m + 2),
      lowC: Math.round(primary.daily.temperature_2m_min?.[0] ?? primary.current.temperature_2m - 4),
      humidity: Math.round(primary.current.relative_humidity_2m),
      windSpeedKmh: Number((primary.current.wind_speed_10m ?? 0).toFixed(1)),
      uvIndex: Math.min(10, Math.max(1, Math.round(uvRaw))),
      uvLabel: uvCategory(uvRaw),
      precipChance: Math.round(
        primary.current.precipitation_probability ?? primary.daily.precipitation_probability_max?.[0] ?? 0
      ),
      precipMm: Number((primary.current.precipitation ?? 0).toFixed(1)),
      condition: currentMapped.condition,
      conditionLabel: currentMapped.label,
    },
    sun: {
      sunrise: `${sr.time} ${sr.period}`,
      sunset: `${ss.time} ${ss.period}`,
      dayLength: computeDayLength(sunriseRaw, sunsetRaw),
    },
    tomorrow: {
      tempC: tomorrowDaily?.tempMaxC ?? Math.round(primary.current.temperature_2m),
      condition: tomorrowDaily?.condition ?? currentMapped.condition,
      label: tomorrowDaily?.label ?? currentMapped.label,
    },
    hourly,
    hourlyTrend,
    daily,
    rainTimeline,
    otherCities,
  };

    weatherCache.set(cacheKey, { data, expiresAt: Date.now() + 180_000 });
    return data;
  })();

  inFlightWeather.set(cacheKey, work);
  try {
    return await work;
  } finally {
    inFlightWeather.delete(cacheKey);
  }
}

export function isValidSriLankaCity(name: string): boolean {
  return SRI_LANKA_DISTRICTS.some((d) => d.toLowerCase() === name.trim().toLowerCase());
}
