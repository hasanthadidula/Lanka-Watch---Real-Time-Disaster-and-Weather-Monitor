import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Advisory, RiverGauge } from '../types/disaster.js';

function readPublicEnv(key: 'NEXT_PUBLIC_SUPABASE_URL' | 'NEXT_PUBLIC_SUPABASE_ANON_KEY'): string {
  // Supports Next.js (process.env.NEXT_PUBLIC_*) and Vite (import.meta.env.NEXT_PUBLIC_*)
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key] ?? '';
  }
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  if (metaEnv && metaEnv[key]) {
    return metaEnv[key] ?? '';
  }
  return '';
}

const supabaseUrl = readPublicEnv('NEXT_PUBLIC_SUPABASE_URL').trim();
const supabaseAnonKey = readPublicEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

const now = Date.now();
const minsAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

export const MOCK_ADVISORIES: Advisory[] = [
  {
    id: 'adv-nbro-001',
    source: 'nbro',
    external_key: 'NBRO-2026-L3-01',
    title: 'Level 3 (Red) Landslide Evacuation Warning — Ratnapura & Kegalle Slopes',
    severity: 'severe',
    districts: ['Ratnapura', 'Kegalle', 'Kalutara'],
    summary:
      'Cumulative 24-hour rainfall exceeded 150 mm across steep terrain in Elapatha, Ayagama, Nivithigala, Deraniyagala, and Bulathsinhala DS divisions. Residents near unstable cut-slopes and boulder zones should evacuate immediately to designated safety centres.',
    source_url: 'https://www.nbro.gov.lk',
    published_at: minsAgo(14),
    created_at: minsAgo(14),
  },
  {
    id: 'adv-irr-001',
    source: 'irrigation',
    external_key: 'IRR-2026-KEL-04',
    title: 'Major Flood Warning — Lower Kelani Ganga Basin (Nagalagam Street & Hanwella)',
    severity: 'severe',
    districts: ['Colombo', 'Gampaha'],
    summary:
      'Upper catchment runoff from Glencourse and Kitulgala has pushed Hanwella above the minor flood threshold and Nagalagam Street toward 6.45 m. Low-lying areas in Kolonnawa, Kaduwela, Biyagama, and Kelaniya face inundation over the next 6–12 hours.',
    source_url: 'https://www.irrigation.gov.lk',
    published_at: minsAgo(22),
    created_at: minsAgo(22),
  },
  {
    id: 'adv-met-001',
    source: 'meteo',
    external_key: 'MET-2026-RED-09',
    title: 'Red Weather Advisory: Very Heavy Rainfall (>150 mm) & Strong Gusts',
    severity: 'severe',
    districts: ['Colombo', 'Gampaha', 'Kalutara', 'Ratnapura', 'Galle', 'Matara'],
    summary:
      'Active southwest monsoon surge enhanced by a low-level trough over the southeastern Bay of Bengal. Intense convective showers exceeding 150 mm and squally winds up to 60 km/h are forecast across Western, Sabaragamuwa, and Southern provinces.',
    source_url: 'https://www.meteo.gov.lk',
    published_at: minsAgo(35),
    created_at: minsAgo(35),
  },
  {
    id: 'adv-dmc-001',
    source: 'dmc',
    external_key: 'DMC-2026-SIT-12',
    title: 'National Situation Report: 412 Safety Centres Activated Across 6 Districts',
    severity: 'warning',
    districts: ['Colombo', 'Gampaha', 'Kalutara', 'Ratnapura', 'Kegalle', 'Galle'],
    summary:
      'District Disaster Management Coordinating Units and Tri-Forces swift-water teams deployed to Kelaniya, Kaduwela, Ratnapura, and Baddegama. Call 117 for emergency evacuation or relief assistance.',
    source_url: 'https://www.dmc.gov.lk',
    published_at: minsAgo(48),
    created_at: minsAgo(48),
  },
  {
    id: 'adv-nbro-002',
    source: 'nbro',
    external_key: 'NBRO-2026-L2-05',
    title: 'Level 2 (Amber) Landslide Alert — Central Highlands & Uva Escarpments',
    severity: 'warning',
    districts: ['Kandy', 'Nuwara Eliya', 'Badulla', 'Matale'],
    summary:
      'Sustained 75–110 mm rainfall recorded in Udapalatha, Ambagamuwa, Haldummulla, and Rattota. Stay vigilant for muddy springs, ground cracks, or leaning trees on slopes and prepare for rapid evacuation if rain intensifies.',
    source_url: 'https://www.nbro.gov.lk',
    published_at: minsAgo(68),
    created_at: minsAgo(68),
  },
  {
    id: 'adv-irr-002',
    source: 'irrigation',
    external_key: 'IRR-2026-KALU-02',
    title: 'Minor Flood Alert — Kalu Ganga & Gin Ganga Catchments',
    severity: 'warning',
    districts: ['Ratnapura', 'Kalutara', 'Galle'],
    summary:
      'Water levels at Putupaula, Millakanda, and Baddegama continue rising steadily. Two radial spill gates at Kukuleganga reservoir are discharging at 180 cumecs; riverside communities should relocate vehicles and livestock.',
    source_url: 'https://www.irrigation.gov.lk',
    published_at: minsAgo(92),
    created_at: minsAgo(92),
  },
  {
    id: 'adv-met-002',
    source: 'meteo',
    external_key: 'MET-2026-MAR-03',
    title: 'Naval & Fishing Communities Advisory: Rough Seas Off West to South Coasts',
    severity: 'watch',
    districts: ['Puttalam', 'Gampaha', 'Colombo', 'Kalutara', 'Galle', 'Matara', 'Hambantota'],
    summary:
      'Wind speeds 45–55 km/h gusting to 65 km/h in deep and shallow sea areas from Puttalam to Hambantota via Colombo and Galle. Multi-day and day-boat operators are advised to avoid rough sea zones.',
    source_url: 'https://www.meteo.gov.lk',
    published_at: minsAgo(125),
    created_at: minsAgo(125),
  },
  {
    id: 'adv-irr-003',
    source: 'irrigation',
    external_key: 'IRR-2026-ATT-01',
    title: 'Rising River Level Watch — Attanagalu Oya, Nilwala & Deduru Oya',
    severity: 'watch',
    districts: ['Gampaha', 'Matara', 'Kurunegala'],
    summary:
      'Dunamale, Panadugama, and Moragaswewa stations have crossed the Alert threshold following overnight catchment rain. Municipal drainage gates in Gampaha and Matara remain open.',
    source_url: 'https://www.irrigation.gov.lk',
    published_at: minsAgo(155),
    created_at: minsAgo(155),
  },
  {
    id: 'adv-nbro-003',
    source: 'nbro',
    external_key: 'NBRO-2026-L1-08',
    title: 'Level 1 (Yellow) Landslide Watch — Southern & North-Western Hills',
    severity: 'advisory',
    districts: ['Galle', 'Matara', 'Kurunegala', 'Monaragala'],
    summary:
      'Rainfall has exceeded 75 mm in isolated foothills including Neluwa, Kotapola, and Rideegama. Residents in slope-side dwellings are advised to monitor drainage channels and retaining walls.',
    source_url: 'https://www.nbro.gov.lk',
    published_at: minsAgo(190),
    created_at: minsAgo(190),
  },
  {
    id: 'adv-dmc-002',
    source: 'dmc',
    external_key: 'DMC-2026-RES-04',
    title: 'Reservoir Spill Notification — Deduru Oya, Rajanganaya & Polgolla',
    severity: 'advisory',
    districts: ['Kurunegala', 'Puttalam', 'Anuradhapura', 'Kandy', 'Polonnaruwa'],
    summary:
      'Controlled spill operations active at Deduru Oya (4 gates at 1.2 m) and Polgolla Barrage. Downstream agricultural zones advised to avoid river crossings.',
    source_url: 'https://www.dmc.gov.lk',
    published_at: minsAgo(230),
    created_at: minsAgo(230),
  },
];

export const MOCK_RIVER_GAUGES: RiverGauge[] = [
  {
    id: 'rg-001',
    station_name: 'Nagalagam Street',
    river_basin: 'Kelani Ganga',
    district: 'Colombo',
    water_level_m: 6.45,
    alert_status: 'Major Flood',
    recorded_at: minsAgo(8),
  },
  {
    id: 'rg-002',
    station_name: 'Hanwella',
    river_basin: 'Kelani Ganga',
    district: 'Colombo',
    water_level_m: 8.85,
    alert_status: 'Minor Flood',
    recorded_at: minsAgo(10),
  },
  {
    id: 'rg-003',
    station_name: 'Ratnapura',
    river_basin: 'Kalu Ganga',
    district: 'Ratnapura',
    water_level_m: 8.42,
    alert_status: 'Minor Flood',
    recorded_at: minsAgo(12),
  },
  {
    id: 'rg-004',
    station_name: 'Putupaula',
    river_basin: 'Kalu Ganga',
    district: 'Kalutara',
    water_level_m: 4.18,
    alert_status: 'Minor Flood',
    recorded_at: minsAgo(15),
  },
  {
    id: 'rg-005',
    station_name: 'Glencourse',
    river_basin: 'Kelani Ganga',
    district: 'Kegalle',
    water_level_m: 16.9,
    alert_status: 'Alert',
    recorded_at: minsAgo(18),
  },
  {
    id: 'rg-006',
    station_name: 'Baddegama',
    river_basin: 'Gin Ganga',
    district: 'Galle',
    water_level_m: 4.35,
    alert_status: 'Alert',
    recorded_at: minsAgo(20),
  },
  {
    id: 'rg-007',
    station_name: 'Dunamale',
    river_basin: 'Attanagalu Oya',
    district: 'Gampaha',
    water_level_m: 3.68,
    alert_status: 'Alert',
    recorded_at: minsAgo(22),
  },
  {
    id: 'rg-008',
    station_name: 'Panadugama',
    river_basin: 'Nilwala Ganga',
    district: 'Matara',
    water_level_m: 5.52,
    alert_status: 'Alert',
    recorded_at: minsAgo(24),
  },
  {
    id: 'rg-009',
    station_name: 'Moragaswewa',
    river_basin: 'Deduru Oya',
    district: 'Kurunegala',
    water_level_m: 4.95,
    alert_status: 'Alert',
    recorded_at: minsAgo(29),
  },
  {
    id: 'rg-010',
    station_name: 'Peradeniya',
    river_basin: 'Mahaweli Ganga',
    district: 'Kandy',
    water_level_m: 3.12,
    alert_status: 'Normal',
    recorded_at: minsAgo(31),
  },
  {
    id: 'rg-011',
    station_name: 'Manampitiya',
    river_basin: 'Mahaweli Ganga',
    district: 'Polonnaruwa',
    water_level_m: 2.84,
    alert_status: 'Normal',
    recorded_at: minsAgo(34),
  },
  {
    id: 'rg-012',
    station_name: 'Moraketiya',
    river_basin: 'Walawe Ganga',
    district: 'Hambantota',
    water_level_m: 1.94,
    alert_status: 'Normal',
    recorded_at: minsAgo(38),
  },
  {
    id: 'rg-013',
    station_name: 'Thanthirimale',
    river_basin: 'Malwathu Oya',
    district: 'Anuradhapura',
    water_level_m: 1.65,
    alert_status: 'Normal',
    recorded_at: minsAgo(42),
  },
];
