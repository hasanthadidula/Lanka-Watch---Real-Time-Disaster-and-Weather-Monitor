import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  SRI_LANKA_DISTRICTS,
  type Advisory,
  type AdvisorySeverity,
  type AdvisorySource,
  type GeoHazardFeature,
  type RiverAlertStatus,
  type RiverGauge,
} from '../types/disaster.js';

export interface FeedSourceStatus {
  meteo: boolean;
  dmc: boolean;
  irrigation: boolean;
  nbro: boolean;
  weatherApi: boolean;
}

export interface DmcDistrictImpact {
  affectedFamilies: number;
  affectedPersons: number;
  safetyCenters: number;
  damagedHouses: number;
}

export interface DmcImpactMetrics extends DmcDistrictImpact {
  byDistrict: Record<string, DmcDistrictImpact>;
  sourceUrl: string | null;
  reportedAt: string | null;
}

export interface LiveFeedPayload {
  advisories: Advisory[];
  riverGauges: RiverGauge[];
  geoFeatures: GeoHazardFeature[];
  sourceStatus: FeedSourceStatus;
  dmcMetrics: DmcImpactMetrics;
  fetchedAt: string;
}

export interface CronIngestResult {
  ok: boolean;
  fetchedAt: string;
  sourceStatus: FeedSourceStatus;
  scrapedCounts: {
    advisories: number;
    riverGauges: number;
    geoFeatures: number;
    weatherApiAlerts: number;
  };
  supabase: {
    configured: boolean;
    advisoriesUpserted: number;
    riverGaugesUpserted: number;
    errors: string[];
  };
}

const PROVINCE_DISTRICTS: Record<string, string[]> = {
  western: ['Colombo', 'Gampaha', 'Kalutara'],
  central: ['Kandy', 'Matale', 'Nuwara Eliya'],
  southern: ['Galle', 'Matara', 'Hambantota'],
  sabaragamuwa: ['Ratnapura', 'Kegalle'],
  uva: ['Badulla', 'Monaragala'],
  'north-western': ['Kurunegala', 'Puttalam'],
  'north western': ['Kurunegala', 'Puttalam'],
  'north-central': ['Anuradhapura', 'Polonnaruwa'],
  'north central': ['Anuradhapura', 'Polonnaruwa'],
  northern: ['Jaffna', 'Kilinochchi', 'Mullaitivu', 'Mannar', 'Vavuniya'],
  eastern: ['Trincomalee', 'Batticaloa', 'Ampara'],
};

const DISTRICT_CENTROIDS: Record<string, [number, number]> = {
  Colombo: [6.9271, 79.8612],
  Gampaha: [7.084, 79.9939],
  Kalutara: [6.5854, 79.9607],
  Kandy: [7.2906, 80.6337],
  Matale: [7.4675, 80.6234],
  'Nuwara Eliya': [6.9497, 80.7891],
  Galle: [6.0535, 80.221],
  Matara: [5.9549, 80.555],
  Hambantota: [6.1429, 81.1212],
  Jaffna: [9.6615, 80.0255],
  Kilinochchi: [9.3803, 80.377],
  Mannar: [8.981, 79.9044],
  Mullaitivu: [9.2671, 80.8142],
  Vavuniya: [8.7542, 80.4982],
  Trincomalee: [8.5874, 81.2152],
  Batticaloa: [7.731, 81.6747],
  Ampara: [7.2975, 81.682],
  Kurunegala: [7.4863, 80.3647],
  Puttalam: [8.0408, 79.8394],
  Anuradhapura: [8.3114, 80.4037],
  Polonnaruwa: [7.9403, 81.0188],
  Badulla: [6.9934, 81.055],
  Monaragala: [6.8728, 81.3507],
  Ratnapura: [6.6828, 80.3992],
  Kegalle: [7.2513, 80.3464],
};

const STATION_DISTRICT_MAP: Record<string, string> = {
  'Nagalagam Street': 'Colombo',
  Hanwella: 'Colombo',
  Glencourse: 'Colombo',
  Kitulgala: 'Kegalle',
  Kithulgala: 'Kegalle',
  Holombuwa: 'Kegalle',
  Deraniyagala: 'Kegalle',
  Norwood: 'Nuwara Eliya',
  Ratnapura: 'Ratnapura',
  Rathnapura: 'Ratnapura',
  Ellagawa: 'Ratnapura',
  Putupaula: 'Kalutara',
  Millakanda: 'Kalutara',
  'Kalawellawa (Millakanda)': 'Kalutara',
  Kalawellawa: 'Kalutara',
  Magura: 'Kalutara',
  Baddegama: 'Galle',
  Thawalama: 'Galle',
  Panadugama: 'Matara',
  Pitabeddara: 'Matara',
  Thalgahagoda: 'Matara',
  Talgahagoda: 'Matara',
  Urawa: 'Matara',
  Dunamale: 'Gampaha',
  Badalgama: 'Gampaha',
  Moragaswewa: 'Kurunegala',
  Peradeniya: 'Kandy',
  Nawalapitiya: 'Kandy',
  Weragantota: 'Kandy',
  Weraganthota: 'Kandy',
  Manampitiya: 'Polonnaruwa',
  Moraketiya: 'Ratnapura',
  Thanthirimale: 'Anuradhapura',
  Katharagama: 'Monaragala',
  Kudaoya: 'Monaragala',
  'Kuda Oya': 'Monaragala',
  Wellawaya: 'Monaragala',
  Thanamalwila: 'Monaragala',
  Padiyathalawa: 'Ampara',
  Ampara: 'Ampara',
  Siyambalanduwa: 'Monaragala',
  Nakkala: 'Monaragala',
  Galgamuwa: 'Kurunegala',
  Giriulla: 'Kurunegala',
  Badulla: 'Badulla',
  Thaldena: 'Badulla',
  Horowpothana: 'Anuradhapura',
  Yakawewa: 'Anuradhapura',
  'Yaka Wewa': 'Anuradhapura',
};

const BASIN_DISTRICT_FALLBACK: Record<string, string[]> = {
  'mundeni aru': ['Batticaloa', 'Ampara'],
  'deduru oya': ['Kurunegala', 'Puttalam'],
  'amban ganga': ['Matale', 'Polonnaruwa'],
  'malwathu oya': ['Anuradhapura', 'Vavuniya', 'Mannar'],
  'mee oya': ['Kurunegala', 'Puttalam'],
  'kala oya': ['Anuradhapura', 'Kurunegala', 'Puttalam'],
  'kelani ganga': ['Colombo', 'Gampaha', 'Kegalle', 'Nuwara Eliya'],
  'kalu ganga': ['Ratnapura', 'Kalutara'],
  'gin ganga': ['Galle'],
  'nilwala ganga': ['Matara'],
  'attanagalu oya': ['Gampaha'],
  'mahaweli ganga': ['Kandy', 'Polonnaruwa', 'Trincomalee', 'Batticaloa'],
};

const IRRIGATION_DIRECT_REPORTS_URL =
  'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=277&report_type_id=6&lang=en';

interface DistrictGeoFeature {
  properties?: { name?: string };
  geometry?: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

let cachedDistrictFeatures: DistrictGeoFeature[] | null = null;

function getDistrictGeoFeatures(): DistrictGeoFeature[] {
  if (cachedDistrictFeatures !== null) return cachedDistrictFeatures;
  try {
    const candidates = [
      path.resolve(process.cwd(), 'public', 'data', 'sri-lanka-districts.geojson'),
      fileURLToPath(new URL('../public/data/sri-lanka-districts.geojson', import.meta.url)),
      fileURLToPath(new URL('../../public/data/sri-lanka-districts.geojson', import.meta.url)),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
          features?: DistrictGeoFeature[];
        };
        if (Array.isArray(parsed.features)) {
          cachedDistrictFeatures = parsed.features;
          return cachedDistrictFeatures;
        }
      }
    }
  } catch {
    // Fall back to centroid distance if file is unavailable
  }
  cachedDistrictFeatures = [];
  return cachedDistrictFeatures;
}

function pointInRing(pt: [number, number], ring: number[][]): boolean {
  let inside = false;
  const [x, y] = pt;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointInGeometry(
  pt: [number, number],
  geometry: NonNullable<DistrictGeoFeature['geometry']>
): boolean {
  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates as number[][][];
    if (rings.length === 0 || !pointInRing(pt, rings[0])) return false;
    for (let i = 1; i < rings.length; i++) {
      if (pointInRing(pt, rings[i])) return false;
    }
    return true;
  }
  if (geometry.type === 'MultiPolygon') {
    const polys = geometry.coordinates as number[][][][];
    return polys.some((rings) => {
      if (rings.length === 0 || !pointInRing(pt, rings[0])) return false;
      for (let i = 1; i < rings.length; i++) {
        if (pointInRing(pt, rings[i])) return false;
      }
      return true;
    });
  }
  return false;
}

function inferNearestDistrict(lat: number, lng: number): string {
  const features = getDistrictGeoFeatures();
  const pt: [number, number] = [lng, lat];
  for (const feat of features) {
    const name = feat.properties?.name;
    if (name && feat.geometry && pointInGeometry(pt, feat.geometry)) {
      return name;
    }
  }

  let best = 'Colombo';
  let bestDist = Number.POSITIVE_INFINITY;
  for (const [district, [cLat, cLng]] of Object.entries(DISTRICT_CENTROIDS)) {
    const d = (lat - cLat) ** 2 + (lng - cLng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = district;
    }
  }
  return best;
}

function extractDistrictsFromText(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();

  for (const dist of SRI_LANKA_DISTRICTS) {
    if (lower.includes(dist.toLowerCase())) {
      found.add(dist);
    }
  }

  for (const [province, districts] of Object.entries(PROVINCE_DISTRICTS)) {
    if (lower.includes(province)) {
      for (const d of districts) {
        found.add(d);
      }
    }
  }

  return [...found];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, ' '));
}

function extractXmlTag(xml: string, tag: string): string | null {
  const match = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeHtmlEntities(match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')) : null;
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'LankaWatch-DisasterMonitor/1.0 (Public Safety Aggregator)',
        Accept: 'application/json, application/xml, text/xml, text/html, */*',
      },
      cache: 'no-store',
    });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchMeteoFeeds(): Promise<{ advisories: Advisory[]; ok: boolean }> {
  const advisories: Advisory[] = [];
  let ok = false;

  // 1. Official Department of Meteorology CAP RSS + XML (parallel CAP detail fetches for serverless speed)
  try {
    const rssRes = await fetchWithTimeout('https://was.meteo.gov.lk/cap/en/rss.xml', 5500);
    if (rssRes.ok) {
      ok = true;
      const rssText = await rssRes.text();
      const itemMatches = [...rssText.matchAll(/<item>([\s\S]*?)<\/item>/gi)];

      const parsedItems = await Promise.all(
        itemMatches.slice(0, 6).map(async (match): Promise<Advisory | null> => {
          const itemXml = match[1];
          const title = extractXmlTag(itemXml, 'title') ?? 'Meteorology Weather Advisory';
          if (title.toLowerCase().includes('weather forecast')) {
            return null;
          }

          const link = extractXmlTag(itemXml, 'link');
          const rssDesc = extractXmlTag(itemXml, 'description') ?? '';
          const pubDateRaw = extractXmlTag(itemXml, 'pubDate');
          const guid = extractXmlTag(itemXml, 'guid') ?? link ?? title;

          let severity: AdvisorySeverity = 'advisory';
          let fullSummary = rssDesc;
          let districts = extractDistrictsFromText(`${title} ${rssDesc}`);
          let publishedIso = pubDateRaw ? new Date(pubDateRaw).toISOString() : new Date().toISOString();

          const isSafeMeteoCapUrl = (() => {
            if (!link || !link.endsWith('.xml')) return false;
            try {
              const parsed = new URL(link);
              return parsed.protocol === 'https:' && parsed.hostname.endsWith('meteo.gov.lk');
            } catch {
              return false;
            }
          })();

          if (isSafeMeteoCapUrl && link) {
            try {
              const capRes = await fetchWithTimeout(link, 3500);
              if (capRes.ok) {
                const capXml = await capRes.text();
                const capSeverity = (extractXmlTag(capXml, 'severity') ?? '').toLowerCase();
                const capHeadline = extractXmlTag(capXml, 'headline');
                const capDesc = extractXmlTag(capXml, 'description');
                const capArea = extractXmlTag(capXml, 'areaDesc');
                const capSent = extractXmlTag(capXml, 'sent');

                if (capSent && !Number.isNaN(Date.parse(capSent))) {
                  publishedIso = new Date(capSent).toISOString();
                }

                if (capSeverity === 'extreme' || title.toLowerCase().includes('red')) {
                  severity = 'severe';
                } else if (capSeverity === 'severe' || title.toLowerCase().includes('amber')) {
                  severity = 'warning';
                } else if (capSeverity === 'moderate' || title.toLowerCase().includes('yellow')) {
                  severity = 'watch';
                }

                const areaDistricts = capArea ? extractDistrictsFromText(capArea) : [];
                districts = [...new Set([...districts, ...areaDistricts])];

                const cleanDesc = (capDesc ?? rssDesc).replace(/^Warning Description:\s*/i, '').trim();
                fullSummary = capHeadline ? `${capHeadline} — ${cleanDesc}` : cleanDesc;
              }
            } catch {
              // Keep RSS details if individual CAP XML fails
            }
          } else {
            const lowerTitle = title.toLowerCase();
            if (lowerTitle.includes('red')) severity = 'severe';
            else if (lowerTitle.includes('amber')) severity = 'warning';
            else if (lowerTitle.includes('yellow')) severity = 'watch';
          }

          const capIdHash = crypto.createHash('sha256').update(guid).digest('base64url').slice(0, 20);
          return {
            id: `meteo-cap-${capIdHash}`,
            source: 'meteo',
            external_key: guid,
            title,
            severity,
            districts,
            summary: fullSummary.slice(0, 480),
            source_url: link ?? 'https://was.meteo.gov.lk/cap/en/rss.xml',
            published_at: publishedIso,
            created_at: publishedIso,
          };
        })
      );

      for (const item of parsedItems) {
        if (item) advisories.push(item);
      }
    }
  } catch {
    // CAP feed unavailable
  }

  return { advisories, ok };
}

interface DmcReportRow {
  title: string;
  dateStr: string;
  timeStr: string;
  pdfUrl: string;
  publishedIso: string;
}

async function fetchDmcReportTable(reportTypeId: number, itemId: number): Promise<DmcReportRow[]> {
  const url = `https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=${itemId}&report_type_id=${reportTypeId}&lang=en`;
  const res = await fetchWithTimeout(url, 8000);
  if (!res.ok) return [];

  const html = await res.text();
  const rows: DmcReportRow[] = [];
  const trMatches = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];

  for (const tr of trMatches) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (tds.length < 4) continue;

    const title = stripTags(tds[0]);
    const dateStr = stripTags(tds[1]);
    const timeStr = stripTags(tds[2]);
    const hrefMatch = tds[3].match(/href=["']([^"']+\.pdf[^"']*)["']/i);
    if (!hrefMatch || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;

    const cleanTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '00:00';
    const parsedDate = new Date(`${dateStr}T${cleanTime}:00+05:30`);
    const publishedIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const rawHref = decodeHtmlEntities(hrefMatch[1]);
    const pdfUrl = rawHref.startsWith('http')
      ? rawHref
      : `https://www.dmc.gov.lk${rawHref.startsWith('/') ? '' : '/'}${rawHref}`;

    rows.push({ title, dateStr, timeStr: cleanTime, pdfUrl, publishedIso });
    if (rows.length >= 4) break;
  }

  return rows;
}

async function fetchIrrigationGauges(): Promise<{
  gauges: RiverGauge[];
  advisories: Advisory[];
  latestFloodPdfUrl: string | null;
  ok: boolean;
}> {
  const gauges: RiverGauge[] = [];
  const advisories: Advisory[] = [];
  let latestFloodPdfUrl: string | null = null;
  let ok = false;

  const mapRawRecord = (rec: {
    gauge?: string;
    basin?: string;
    water_level?: number | null;
    rain_fall?: number | null;
    CreationDate?: number | string;
    alertpull?: number | null;
    minorpull?: number | null;
    majorpull?: number | null;
    lat?: number | null;
    lng?: number | null;
  }): RiverGauge | null => {
    const stationName = String(rec.gauge ?? '').trim();
    if (!stationName) return null;

    const waterLevel =
      typeof rec.water_level === 'number' && Number.isFinite(rec.water_level)
        ? Number(rec.water_level.toFixed(2))
        : null;
    const alertPull = typeof rec.alertpull === 'number' ? rec.alertpull : null;
    const minorPull = typeof rec.minorpull === 'number' ? rec.minorpull : null;
    const majorPull = typeof rec.majorpull === 'number' ? rec.majorpull : null;

    let alertStatus: RiverAlertStatus = 'Normal';
    if (waterLevel !== null) {
      if (majorPull && majorPull > 0 && waterLevel >= majorPull) {
        alertStatus = 'Major Flood';
      } else if (minorPull && minorPull > 0 && waterLevel >= minorPull) {
        alertStatus = 'Minor Flood';
      } else if (alertPull && alertPull > 0 && waterLevel >= alertPull) {
        alertStatus = 'Alert';
      }
    }

    const lat = typeof rec.lat === 'number' && Number.isFinite(rec.lat) ? rec.lat : null;
    const lng = typeof rec.lng === 'number' && Number.isFinite(rec.lng) ? rec.lng : null;

    const district =
      (lat !== null && lng !== null ? inferNearestDistrict(lat, lng) : null) ??
      STATION_DISTRICT_MAP[stationName] ??
      null;

    let recordedAt = new Date().toISOString();
    if (typeof rec.CreationDate === 'number') {
      recordedAt = new Date(rec.CreationDate).toISOString();
    } else if (typeof rec.CreationDate === 'string' && !Number.isNaN(Date.parse(rec.CreationDate))) {
      recordedAt = new Date(rec.CreationDate).toISOString();
    }

    return {
      id: `irr-${stationName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      station_name: stationName,
      river_basin: rec.basin ? String(rec.basin).trim() : null,
      district,
      water_level_m: waterLevel,
      alert_status: alertStatus,
      recorded_at: recordedAt,
      lat,
      lng,
      rainfall_mm:
        typeof rec.rain_fall === 'number' && Number.isFinite(rec.rain_fall)
          ? Number(rec.rain_fall.toFixed(1))
          : null,
      alert_threshold_m: alertPull,
      minor_flood_m: minorPull,
      major_flood_m: majorPull,
      source_url: IRRIGATION_DIRECT_REPORTS_URL,
    };
  };

  // Kick off DMC flood reports table fetch in parallel with ArcGIS/RISE river gauges
  const floodReportsPromise = fetchDmcReportTable(6, 277).catch(() => [] as DmcReportRow[]);

  // Primary: Direct Irrigation Department ArcGIS FeatureServer with GPS coordinates
  try {
    const arcUrl =
      'https://services3.arcgis.com/J7ZFXmR8rSmQ3FGf/arcgis/rest/services/gauges_2_view/FeatureServer/0/query?where=1%3D1&outFields=*&orderByFields=CreationDate+DESC&resultRecordCount=300&f=geojson';
    const res = await fetchWithTimeout(arcUrl, 5500);
    if (res.ok) {
      const geojson = (await res.json()) as {
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: Record<string, unknown>;
        }>;
      };
      if (Array.isArray(geojson.features) && geojson.features.length > 0) {
        ok = true;
        const seen = new Set<string>();
        for (const feat of geojson.features) {
          const props = feat.properties ?? {};
          const gaugeName = String(props.gauge ?? '').trim();
          if (!gaugeName || seen.has(gaugeName)) continue;
          seen.add(gaugeName);

          const coords = feat.geometry?.coordinates;
          const mapped = mapRawRecord({
            gauge: gaugeName,
            basin: props.basin as string | undefined,
            water_level: props.water_level as number | undefined,
            rain_fall: props.rain_fall as number | undefined,
            CreationDate: props.CreationDate as number | string | undefined,
            alertpull: props.alertpull as number | undefined,
            minorpull: props.minorpull as number | undefined,
            majorpull: props.majorpull as number | undefined,
            lng: coords ? coords[0] : null,
            lat: coords ? coords[1] : null,
          });
          if (mapped) gauges.push(mapped);
        }
      }
    }
  } catch {
    // Fallback to RISE gauges mirror
  }

  // Fallback mirror if ArcGIS failed or returned empty
  if (gauges.length === 0) {
    try {
      const riseRes = await fetchWithTimeout('https://risesrilanka.org/api/gauges', 5000);
      if (riseRes.ok) {
        const json = (await riseRes.json()) as {
          records?: Array<Record<string, unknown>>;
        };
        if (Array.isArray(json.records)) {
          ok = true;
          const seen = new Set<string>();
          for (const rec of json.records) {
            const gaugeName = String(rec.gauge ?? '').trim();
            if (!gaugeName || seen.has(gaugeName)) continue;
            seen.add(gaugeName);

            const mapped = mapRawRecord({
              gauge: gaugeName,
              basin: rec.basin as string | undefined,
              water_level: rec.water_level as number | undefined,
              rain_fall: rec.rain_fall as number | undefined,
              CreationDate: rec.CreationDate as string | undefined,
              alertpull: rec.alertpull as number | undefined,
              minorpull: rec.minorpull as number | undefined,
              majorpull: rec.majorpull as number | undefined,
            });
            if (mapped) gauges.push(mapped);
          }
        }
      }
    } catch {
      // Ignore
    }
  }

  const elevated = gauges.filter((g) => g.alert_status !== 'Normal');

  // Official Irrigation Department Flood/Water Level PDF reports via DMC
  const floodReports = await floodReportsPromise;
  if (floodReports.length > 0) {
    ok = true;
    latestFloodPdfUrl = floodReports[0].pdfUrl;
  }
  for (const report of floodReports.slice(0, 2)) {
    advisories.push({
      id: `irr-dmc-${report.dateStr}-${report.timeStr.replace(':', '')}`,
      source: 'irrigation',
      external_key: report.pdfUrl,
      title: `Irrigation Dept River Water Level & Rainfall Report (${report.dateStr} ${report.timeStr})`,
      severity: elevated.some((e) => e.alert_status === 'Major Flood')
        ? 'severe'
        : elevated.length > 0
          ? 'warning'
          : 'advisory',
      districts: [...new Set(elevated.map((e) => e.district).filter((d): d is string => Boolean(d)))],
      summary: `Official Hydrology Division water level bulletin published at ${report.timeStr} IST on ${report.dateStr}. Open official PDF for full station-by-station hydrographs.`,
      source_url: report.pdfUrl,
      published_at: report.publishedIso,
      created_at: report.publishedIso,
    });
  }

  // Synthesize live Irrigation flood advisories from elevated gauges (linking directly to latest hydrology PDF)
  for (const g of elevated.slice(0, 6)) {
    const severity: AdvisorySeverity =
      g.alert_status === 'Major Flood'
        ? 'severe'
        : g.alert_status === 'Minor Flood'
          ? 'warning'
          : 'watch';

    advisories.push({
      id: `irr-live-${g.id}`,
      source: 'irrigation',
      external_key: `irr-gauge-${g.station_name}-${g.alert_status}`,
      title: `${g.alert_status} Threshold Exceeded — ${g.station_name} (${g.river_basin ?? 'River Basin'})`,
      severity,
      districts: g.district ? [g.district] : [],
      summary: `Live telemetry recorded ${g.water_level_m?.toFixed(2) ?? '—'} m at ${g.station_name} (Alert: ${g.alert_threshold_m ?? '—'} m, Minor: ${g.minor_flood_m ?? '—'} m, Major: ${g.major_flood_m ?? '—'} m).`,
      source_url: latestFloodPdfUrl ?? IRRIGATION_DIRECT_REPORTS_URL,
      published_at: g.recorded_at,
      created_at: g.recorded_at,
    });
  }

  return { gauges, advisories, latestFloodPdfUrl, ok };
}

async function fetchNbroAndDmcFeeds(): Promise<{
  nbroAdvisories: Advisory[];
  dmcAdvisories: Advisory[];
  nbroOk: boolean;
  dmcOk: boolean;
}> {
  const nbroAdvisories: Advisory[] = [];
  const dmcAdvisories: Advisory[] = [];
  let nbroOk = false;
  let dmcOk = false;

  const highRainDistricts = new Map<string, { max24h: number; station: string }>();
  let latestRainObs = new Date().toISOString();

  // Fetch NBRO rainfall network, NBRO Landslide PDFs, and DMC SitReps in parallel
  const [rainResult, landslideResult, sitrepResult] = await Promise.allSettled([
    fetchWithTimeout('https://risesrilanka.org/api/rainfall', 5500),
    fetchDmcReportTable(5, 276),
    fetchDmcReportTable(1, 273),
  ]);

  // 1. NBRO 251-station live rainfall network (rainfall.nbro.gov.lk via RISE)
  if (rainResult.status === 'fulfilled' && rainResult.value.ok) {
    try {
      nbroOk = true;
      const rainJson = (await rainResult.value.json()) as {
        latest_observation_at?: string;
        stations?: Array<{
          name?: string;
          district?: string;
          rain_24h_mm?: number;
          observed_at_utc?: string;
        }>;
      };

      if (rainJson.latest_observation_at) {
        latestRainObs = rainJson.latest_observation_at;
      }

      for (const st of rainJson.stations ?? []) {
        const dist = st.district?.trim();
        const mm = typeof st.rain_24h_mm === 'number' ? st.rain_24h_mm : 0;
        if (!dist || !SRI_LANKA_DISTRICTS.includes(dist as (typeof SRI_LANKA_DISTRICTS)[number])) {
          continue;
        }
        const existing = highRainDistricts.get(dist);
        if (!existing || mm > existing.max24h) {
          highRainDistricts.set(dist, { max24h: mm, station: st.name ?? dist });
        }
      }

      const sortedDistricts = [...highRainDistricts.entries()]
        .filter(([, info]) => info.max24h >= 40)
        .sort((a, b) => b[1].max24h - a[1].max24h);

      const level3 = sortedDistricts.filter(([, i]) => i.max24h >= 150);
      const level2 = sortedDistricts.filter(([, i]) => i.max24h >= 100 && i.max24h < 150);
      const level1 = sortedDistricts.filter(([, i]) => i.max24h >= 75 && i.max24h < 100);

      if (level3.length > 0) {
        nbroAdvisories.push({
          id: 'nbro-rain-l3',
          source: 'nbro',
          external_key: `nbro-rain-l3-${latestRainObs.slice(0, 13)}`,
          title: 'NBRO Rainfall Threshold Exceeded (>=150 mm / 24h) — Level 3 Red Zone',
          severity: 'severe',
          districts: level3.map(([d]) => d),
          summary: `Peak 24h NBRO gauge readings: ${level3
            .slice(0, 4)
            .map(([d, i]) => `${i.station} (${d}: ${i.max24h.toFixed(1)} mm)`)
            .join(', ')}.`,
          source_url: 'https://rainfall.nbro.gov.lk/',
          published_at: latestRainObs,
          created_at: latestRainObs,
        });
      }

      if (level2.length > 0) {
        nbroAdvisories.push({
          id: 'nbro-rain-l2',
          source: 'nbro',
          external_key: `nbro-rain-l2-${latestRainObs.slice(0, 13)}`,
          title: 'NBRO Rainfall Threshold Exceeded (100–149 mm / 24h) — Level 2 Amber Zone',
          severity: 'warning',
          districts: level2.map(([d]) => d),
          summary: `Elevated 24h slope rainfall recorded at ${level2
            .slice(0, 4)
            .map(([d, i]) => `${i.station} (${d}: ${i.max24h.toFixed(1)} mm)`)
            .join(', ')}.`,
          source_url: 'https://rainfall.nbro.gov.lk/',
          published_at: latestRainObs,
          created_at: latestRainObs,
        });
      }

      if (level1.length > 0) {
        nbroAdvisories.push({
          id: 'nbro-rain-l1',
          source: 'nbro',
          external_key: `nbro-rain-l1-${latestRainObs.slice(0, 13)}`,
          title: 'NBRO Slope Rainfall Watch (75–99 mm / 24h) — Level 1 Yellow Zone',
          severity: 'watch',
          districts: level1.map(([d]) => d),
          summary: `24h cumulative rainfall reached watch threshold at ${level1
            .slice(0, 4)
            .map(([d, i]) => `${i.station} (${d}: ${i.max24h.toFixed(1)} mm)`)
            .join(', ')}.`,
          source_url: 'https://rainfall.nbro.gov.lk/',
          published_at: latestRainObs,
          created_at: latestRainObs,
        });
      }
    } catch {
      // Ignore parse error
    }
  }

  // 2. Official DMC NBRO Landslide Early Warning PDF Reports (report_type_id=5)
  if (landslideResult.status === 'fulfilled' && landslideResult.value.length > 0) {
    nbroOk = true;
    const landslideReports = landslideResult.value;
    const topRainDistricts = [...highRainDistricts.entries()]
      .filter(([, info]) => info.max24h >= 50)
      .sort((a, b) => b[1].max24h - a[1].max24h)
      .slice(0, 6)
      .map(([d]) => d);

    for (const report of landslideReports.slice(0, 2)) {
      const lower = report.title.toLowerCase();
      let severity: AdvisorySeverity = 'warning';
      if (lower.includes('red') || lower.includes('level 3')) severity = 'severe';
      else if (lower.includes('amber') || lower.includes('level 2')) severity = 'warning';
      else if (lower.includes('yellow') || lower.includes('level 1')) severity = 'watch';

      nbroAdvisories.push({
        id: `nbro-dmc-${report.dateStr}-${report.timeStr.replace(':', '')}`,
        source: 'nbro',
        external_key: report.pdfUrl,
        title: `${report.title} (${report.dateStr} ${report.timeStr})`,
        severity,
        districts:
          topRainDistricts.length > 0
            ? topRainDistricts
            : ['Badulla', 'Kandy', 'Nuwara Eliya', 'Ratnapura', 'Kegalle', 'Matale'],
        summary: `Official NBRO Landslide Early Warning bulletin issued at ${report.timeStr} IST on ${report.dateStr}. Open the official PDF report for Divisional Secretariat division-level evacuation zones.`,
        source_url: report.pdfUrl,
        published_at: report.publishedIso,
        created_at: report.publishedIso,
      });
    }
  }

  // 3. Official DMC Situation Reports (report_type_id=1)
  if (sitrepResult.status === 'fulfilled' && sitrepResult.value.length > 0) {
    dmcOk = true;
    const sitReps = sitrepResult.value;
    const activeRainList = [...highRainDistricts.entries()]
      .filter(([, info]) => info.max24h >= 35)
      .sort((a, b) => b[1].max24h - a[1].max24h)
      .slice(0, 6)
      .map(([d]) => d);

    for (const report of sitReps.slice(0, 2)) {
      dmcAdvisories.push({
        id: `dmc-sitrep-${report.dateStr}-${report.timeStr.replace(':', '')}`,
        source: 'dmc',
        external_key: report.pdfUrl,
        title: `DMC National ${report.title} — ${report.dateStr} (${report.timeStr} IST)`,
        severity: 'advisory',
        districts: activeRainList,
        summary: `Official Disaster Management Centre Situation Report published at ${report.timeStr} IST on ${report.dateStr}. Download the official PDF for affected family counts, safety centres, and emergency response deployments (117).`,
        source_url: report.pdfUrl,
        published_at: report.publishedIso,
        created_at: report.publishedIso,
      });
    }
  }

  return { nbroAdvisories, dmcAdvisories, nbroOk, dmcOk };
}

interface WeatherApiAlertItem {
  id?: number | string;
  place?: string | null;
  admin_level?: string | null;
  marine_zone?: string | null;
  river_basin?: string | null;
  ds_division?: string | null;
  district?: string | null;
  province?: string | null;
  hazard?: string | null;
  hazard_label?: string | null;
  severity?: string | null;
  severity_label?: string | null;
  native_level?: string | null;
  reason?: string | null;
  metrics?: {
    affected_families?: number;
    affected_persons?: number;
    deaths?: number;
    injured?: number;
    missing?: number;
    houses_fully_damaged?: number;
    houses_partially_damaged?: number;
    safety_centers?: number;
  } | null;
  source_system?: string | null;
  bulletin_type?: string | null;
  headline_summary?: string | null;
  source_url?: string | null;
  issued_at?: string | null;
  expires_at?: string | null;
}

function mapWeatherApiSource(sourceSystem: string): AdvisorySource {
  const s = sourceSystem.toLowerCase();
  if (s.includes('nbro')) return 'nbro';
  if (s.includes('irrigation')) return 'irrigation';
  if (s.includes('dmc')) return 'dmc';
  return 'meteo';
}

function mapWeatherApiSeverity(nativeLevel: string, rawSeverity: string): AdvisorySeverity {
  const native = nativeLevel.toLowerCase();
  const sev = rawSeverity.toLowerCase();
  if (
    native.includes('level 3') ||
    native.includes('red') ||
    native.includes('evacuat') ||
    native.includes('major flood')
  ) {
    return 'severe';
  }
  if (
    native.includes('level 2') ||
    native.includes('amber') ||
    native.includes('orange') ||
    sev === 'high'
  ) {
    return 'warning';
  }
  if (native.includes('level 1') || native.includes('yellow')) {
    return 'watch';
  }
  return 'advisory';
}

function extractBasinLabel(items: WeatherApiAlertItem[]): string | null {
  for (const item of items) {
    if (item.river_basin && item.river_basin.trim()) {
      return `${item.river_basin.trim()} Basin`;
    }
    const headline = item.headline_summary ?? '';
    const match = headline.match(/\b([A-Z][a-z]+\s+(?:Oya|Ganga|Aru))\b(?:\s+((?:sub-)?basin))?/i);
    if (match) {
      const river = match[1].trim();
      const suffix = match[2]
        ? match[2].toLowerCase().includes('sub')
          ? 'Sub-Basin'
          : 'Basin'
        : 'Basin';
      return `${river} ${suffix}`;
    }
  }
  return null;
}

async function fetchWeatherApiAlerts(): Promise<{
  advisories: Advisory[];
  basinPdfMap: Map<string, string>;
  sourceFlags: Partial<FeedSourceStatus>;
  dmcMetrics: DmcImpactMetrics;
  rawAlertCount: number;
  ok: boolean;
}> {
  const advisories: Advisory[] = [];
  const basinPdfMap = new Map<string, string>();
  const sourceFlags: Partial<FeedSourceStatus> = {};
  const dmcMetrics: DmcImpactMetrics = {
    affectedFamilies: 0,
    affectedPersons: 0,
    safetyCenters: 0,
    damagedHouses: 0,
    byDistrict: {},
    sourceUrl: null,
    reportedAt: null,
  };
  let rawAlertCount = 0;
  let ok = false;

  try {
    const res = await fetchWithTimeout(
      'https://weather-api-nine-rho.vercel.app/v1/alerts?limit=500',
      8000
    );
    if (!res.ok) return { advisories, basinPdfMap, sourceFlags, dmcMetrics, rawAlertCount, ok };

    const json = (await res.json()) as { alerts?: WeatherApiAlertItem[] };
    const alerts = Array.isArray(json.alerts) ? json.alerts : [];
    rawAlertCount = alerts.length;
    if (alerts.length === 0) return { advisories, basinPdfMap, sourceFlags, dmcMetrics, rawAlertCount, ok };
    ok = true;

    interface AlertGroup {
      source: AdvisorySource;
      sourceSystem: string;
      hazard: string;
      hazardLabel: string;
      nativeLevel: string;
      severity: AdvisorySeverity;
      headline: string;
      reasons: Set<string>;
      sourceUrl: string | null;
      issuedAt: string;
      districts: Set<string>;
      dsDivisions: Set<string>;
      places: Set<string>;
      items: WeatherApiAlertItem[];
      affectedFamilies: number;
      affectedPersons: number;
      safetyCenters: number;
      damagedHouses: number;
    }

    const groups = new Map<string, AlertGroup>();

    for (const item of alerts) {
      const sourceSystem = String(item.source_system ?? 'meteo_advisory');
      const source = mapWeatherApiSource(sourceSystem);
      sourceFlags[source] = true;

      const hazard = String(item.hazard ?? 'weather');
      const hazardLabel = String(item.hazard_label ?? hazard);
      const nativeLevel = String(item.native_level ?? '').trim();
      const rawSeverity = String(item.severity ?? 'low');
      const severity = mapWeatherApiSeverity(nativeLevel, rawSeverity);
      const docKey = item.source_url || item.headline_summary || String(item.id ?? '');

      const groupKey =
        source === 'dmc'
          ? `${sourceSystem}|${hazard}|${rawSeverity}|${docKey}`
          : `${sourceSystem}|${hazard}|${nativeLevel}|${docKey}`;

      if (!groups.has(groupKey)) {
        const parsedIssued =
          item.issued_at && !Number.isNaN(Date.parse(item.issued_at))
            ? new Date(item.issued_at).toISOString()
            : new Date().toISOString();

        groups.set(groupKey, {
          source,
          sourceSystem,
          hazard,
          hazardLabel,
          nativeLevel,
          severity,
          headline: String(item.headline_summary ?? '').trim(),
          reasons: new Set<string>(),
          sourceUrl: item.source_url ?? null,
          issuedAt: parsedIssued,
          districts: new Set<string>(),
          dsDivisions: new Set<string>(),
          places: new Set<string>(),
          items: [],
          affectedFamilies: 0,
          affectedPersons: 0,
          safetyCenters: 0,
          damagedHouses: 0,
        });
      }

      const grp = groups.get(groupKey)!;
      grp.items.push(item);

      if (item.district && SRI_LANKA_DISTRICTS.includes(item.district as (typeof SRI_LANKA_DISTRICTS)[number])) {
        grp.districts.add(item.district);
      } else if (item.place) {
        for (const d of extractDistrictsFromText(item.place)) {
          grp.districts.add(d);
        }
      }

      if (item.river_basin) {
        const mappedBasinDistricts = BASIN_DISTRICT_FALLBACK[item.river_basin.toLowerCase().trim()];
        if (mappedBasinDistricts) {
          for (const d of mappedBasinDistricts) grp.districts.add(d);
        }
      } else if (item.headline_summary) {
        const lowerHead = item.headline_summary.toLowerCase();
        for (const [basinName, basinDists] of Object.entries(BASIN_DISTRICT_FALLBACK)) {
          if (lowerHead.includes(basinName)) {
            for (const d of basinDists) grp.districts.add(d);
          }
        }
      }

      if (item.ds_division) grp.dsDivisions.add(item.ds_division.trim());
      if (item.place) grp.places.add(item.place.trim());
      if (item.reason) grp.reasons.add(item.reason.trim());

      if (item.metrics) {
        const fam = Number(item.metrics.affected_families ?? 0);
        const per = Number(item.metrics.affected_persons ?? 0);
        const cen = Number(item.metrics.safety_centers ?? 0);
        const dmg =
          Number(item.metrics.houses_fully_damaged ?? 0) +
          Number(item.metrics.houses_partially_damaged ?? 0);
        grp.affectedFamilies += fam;
        grp.affectedPersons += per;
        grp.safetyCenters += cen;
        grp.damagedHouses += dmg;

        if (source === 'dmc') {
          dmcMetrics.affectedFamilies += fam;
          dmcMetrics.affectedPersons += per;
          dmcMetrics.safetyCenters += cen;
          dmcMetrics.damagedHouses += dmg;

          if (!dmcMetrics.sourceUrl && item.source_url) {
            dmcMetrics.sourceUrl = item.source_url;
          }
          if (!dmcMetrics.reportedAt && item.issued_at) {
            dmcMetrics.reportedAt = item.issued_at;
          }

          const distName =
            item.district &&
            SRI_LANKA_DISTRICTS.includes(item.district as (typeof SRI_LANKA_DISTRICTS)[number])
              ? item.district
              : null;
          if (distName) {
            const prev = dmcMetrics.byDistrict[distName] ?? {
              affectedFamilies: 0,
              affectedPersons: 0,
              safetyCenters: 0,
              damagedHouses: 0,
            };
            dmcMetrics.byDistrict[distName] = {
              affectedFamilies: prev.affectedFamilies + fam,
              affectedPersons: prev.affectedPersons + per,
              safetyCenters: prev.safetyCenters + cen,
              damagedHouses: prev.damagedHouses + dmg,
            };
          }
        }
      }
    }

    for (const [key, grp] of groups.entries()) {
      const districtList = [...grp.districts];
      const dsList = [...grp.dsDivisions];

      let title = grp.headline || `${grp.hazardLabel} Alert`;
      if (grp.source === 'nbro') {
        const dsSuffix = dsList.length > 0 ? ` (${dsList.length} DS Divisions)` : '';
        title = `NBRO Landslide Warning — ${grp.nativeLevel || grp.hazardLabel}${dsSuffix}`;
      } else if (grp.source === 'irrigation') {
        const basin = extractBasinLabel(grp.items);
        title = `${basin ?? 'River Basin'} Flood Warning — ${grp.nativeLevel || grp.hazardLabel}`;
        if (basin && grp.sourceUrl) {
          basinPdfMap.set(basin.replace(/\s+(?:sub-)?basin$/i, '').toLowerCase(), grp.sourceUrl);
        }
      } else if (grp.source === 'dmc') {
        const tierLabel = grp.severity === 'warning' || grp.severity === 'severe' ? 'High Impact' : 'Advisory';
        const distCount = districtList.length || grp.places.size;
        title = `DMC Situation Report — ${grp.hazardLabel} (${tierLabel}, ${distCount} ${
          distCount === 1 ? 'District' : 'Districts'
        })`;
      } else if (grp.nativeLevel) {
        title = `Meteorology ${grp.hazardLabel} Alert — ${grp.nativeLevel}`;
      }

      const summaryParts: string[] = [];
      if (grp.headline) summaryParts.push(grp.headline);
      if (grp.source === 'dmc' && (grp.affectedPersons > 0 || grp.affectedFamilies > 0)) {
        const metricsText = [
          grp.affectedPersons > 0 ? `${grp.affectedPersons.toLocaleString()} persons` : null,
          grp.affectedFamilies > 0 ? `${grp.affectedFamilies.toLocaleString()} families` : null,
          grp.damagedHouses > 0 ? `${grp.damagedHouses.toLocaleString()} damaged houses` : null,
          grp.safetyCenters > 0 ? `${grp.safetyCenters} safety centres` : null,
        ]
          .filter(Boolean)
          .join(', ');
        if (metricsText) summaryParts.push(`Reported impact: ${metricsText}.`);
      } else if (dsList.length > 0) {
        const shown = dsList.slice(0, 10).join(', ');
        const more = dsList.length > 10 ? ` (+${dsList.length - 10} more)` : '';
        summaryParts.push(`DS Divisions: ${shown}${more}.`);
      } else if (grp.reasons.size > 0) {
        summaryParts.push([...grp.reasons][0]);
      }

      const idHash = crypto.createHash('sha256').update(key).digest('base64url').slice(0, 22);
      const externalKey = grp.sourceUrl ? `${grp.sourceUrl}#${idHash}` : `wapi:${idHash}`;
      advisories.push({
        id: `wapi-${idHash}`,
        source: grp.source,
        external_key: externalKey,
        title,
        severity: grp.severity,
        districts: districtList,
        summary: summaryParts.join(' ').slice(0, 560),
        source_url: grp.sourceUrl ?? 'https://www.dmc.gov.lk',
        published_at: grp.issuedAt,
        created_at: grp.issuedAt,
      });
    }
  } catch {
    // Gracefully fall back to direct department scrapes
  }

  // Fallback for latest official DMC SitRep family counts if active alerts window rolled over
  if (dmcMetrics.affectedFamilies === 0) {
    try {
      const sitrepRes = await fetchWithTimeout(
        'https://weather-api-nine-rho.vercel.app/v1/alerts?source_system=dmc_sitrep&include_expired=true&limit=30',
        6500
      );
      if (sitrepRes.ok) {
        const sitrepJson = (await sitrepRes.json()) as { alerts?: WeatherApiAlertItem[] };
        const sitrepAlerts = Array.isArray(sitrepJson.alerts) ? sitrepJson.alerts : [];
        if (sitrepAlerts.length > 0) {
          let latestTime = 0;
          for (const a of sitrepAlerts) {
            const t = a.issued_at ? Date.parse(a.issued_at) : 0;
            if (!Number.isNaN(t) && t > latestTime) latestTime = t;
          }
          const latestBatch = sitrepAlerts.filter((a) => {
            const t = a.issued_at ? Date.parse(a.issued_at) : 0;
            return latestTime === 0 || Math.abs(t - latestTime) < 60_000;
          });
          for (const item of latestBatch) {
            if (!item.metrics) continue;
            const fam = Number(item.metrics.affected_families ?? 0);
            const per = Number(item.metrics.affected_persons ?? 0);
            const cen = Number(item.metrics.safety_centers ?? 0);
            const dmg =
              Number(item.metrics.houses_fully_damaged ?? 0) +
              Number(item.metrics.houses_partially_damaged ?? 0);
            dmcMetrics.affectedFamilies += fam;
            dmcMetrics.affectedPersons += per;
            dmcMetrics.safetyCenters += cen;
            dmcMetrics.damagedHouses += dmg;
            if (!dmcMetrics.sourceUrl && item.source_url) dmcMetrics.sourceUrl = item.source_url;
            if (!dmcMetrics.reportedAt && item.issued_at) dmcMetrics.reportedAt = item.issued_at;

            const distName =
              item.district &&
              SRI_LANKA_DISTRICTS.includes(item.district as (typeof SRI_LANKA_DISTRICTS)[number])
                ? item.district
                : null;
            if (distName) {
              const prev = dmcMetrics.byDistrict[distName] ?? {
                affectedFamilies: 0,
                affectedPersons: 0,
                safetyCenters: 0,
                damagedHouses: 0,
              };
              dmcMetrics.byDistrict[distName] = {
                affectedFamilies: prev.affectedFamilies + fam,
                affectedPersons: prev.affectedPersons + per,
                safetyCenters: prev.safetyCenters + cen,
                damagedHouses: prev.damagedHouses + dmg,
              };
            }
          }
        }
      }
    } catch {
      // Ignore SitRep fallback failure
    }
  }

  return { advisories, basinPdfMap, sourceFlags, dmcMetrics, rawAlertCount, ok };
}

async function fetchSriLankaGeoJson(): Promise<GeoHazardFeature[]> {
  try {
    const res = await fetchWithTimeout(
      'https://weather-api-nine-rho.vercel.app/v1/alerts/geojson?lang=en',
      7000
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: GeoHazardFeature[] };
    return Array.isArray(data.features) ? data.features : [];
  } catch {
    return [];
  }
}

let cachedPayload: LiveFeedPayload | null = null;
let cachedRawAlertCount = 0;
let cacheExpiresAt = 0;
let inFlightLiveFeeds: Promise<{ payload: LiveFeedPayload; rawAlertCount: number }> | null = null;

export async function gatherLiveFeeds(
  forceRefresh = false
): Promise<{ payload: LiveFeedPayload; rawAlertCount: number }> {
  if (!forceRefresh && cachedPayload && Date.now() < cacheExpiresAt) {
    return { payload: cachedPayload, rawAlertCount: cachedRawAlertCount };
  }

  if (!forceRefresh && inFlightLiveFeeds) {
    return inFlightLiveFeeds;
  }

  const work = (async () => {
    const [meteoRes, irrigationRes, nbroDmcRes, weatherApiRes, geoFeatures] = await Promise.all([
      fetchMeteoFeeds(),
      fetchIrrigationGauges(),
      fetchNbroAndDmcFeeds(),
      fetchWeatherApiAlerts(),
      fetchSriLankaGeoJson(),
    ]);

    const parsedSourceUrls = new Set(
      weatherApiRes.advisories
        .map((a) => a.source_url)
        .filter((u): u is string => Boolean(u && u.endsWith('.pdf')))
    );

    // Enrich river gauges & live irrigation advisories with direct basin flood PDF links when matched
    const enrichedGauges: RiverGauge[] = irrigationRes.gauges.map((g) => {
      const basinKey = (g.river_basin ?? '').toLowerCase().trim();
      const matchedPdf =
        weatherApiRes.basinPdfMap.get(basinKey) ?? irrigationRes.latestFloodPdfUrl ?? g.source_url;
      return {
        ...g,
        source_url: matchedPdf,
      };
    });

    const enrichedIrrigationAdvisories = irrigationRes.advisories
      .filter(
        (a) => !a.id.startsWith('irr-dmc-') || !a.source_url || !parsedSourceUrls.has(a.source_url)
      )
      .map((a) => {
        if (!a.id.startsWith('irr-live-')) return a;
        for (const [basinKey, pdfUrl] of weatherApiRes.basinPdfMap.entries()) {
          if (a.title.toLowerCase().includes(basinKey)) {
            return { ...a, source_url: pdfUrl };
          }
        }
        return a;
      });

    const mergedRaw = [
      ...weatherApiRes.advisories,
      ...meteoRes.advisories,
      ...nbroDmcRes.nbroAdvisories.filter(
        (a) => !a.id.startsWith('nbro-dmc-') || !a.source_url || !parsedSourceUrls.has(a.source_url)
      ),
      ...enrichedIrrigationAdvisories,
      ...nbroDmcRes.dmcAdvisories.filter(
        (a) => !a.id.startsWith('dmc-sitrep-') || !a.source_url || !parsedSourceUrls.has(a.source_url)
      ),
    ];

    const seenIds = new Set<string>();
    const combinedAdvisories = mergedRaw
      .filter((item) => {
        if (seenIds.has(item.id)) return false;
        seenIds.add(item.id);
        return true;
      })
      .sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime());

    const payload: LiveFeedPayload = {
      advisories: combinedAdvisories,
      riverGauges: enrichedGauges,
      geoFeatures,
      sourceStatus: {
        meteo: meteoRes.ok || Boolean(weatherApiRes.sourceFlags.meteo),
        dmc: nbroDmcRes.dmcOk || Boolean(weatherApiRes.sourceFlags.dmc),
        irrigation: irrigationRes.ok || Boolean(weatherApiRes.sourceFlags.irrigation),
        nbro: nbroDmcRes.nbroOk || Boolean(weatherApiRes.sourceFlags.nbro),
        weatherApi: weatherApiRes.ok,
      },
      dmcMetrics: weatherApiRes.dmcMetrics,
      fetchedAt: new Date().toISOString(),
    };

    cachedPayload = payload;
    cachedRawAlertCount = weatherApiRes.rawAlertCount;
    cacheExpiresAt = Date.now() + 60_000;

    return { payload, rawAlertCount: weatherApiRes.rawAlertCount };
  })();

  if (!forceRefresh) {
    inFlightLiveFeeds = work;
  }
  try {
    return await work;
  } finally {
    if (inFlightLiveFeeds === work) {
      inFlightLiveFeeds = null;
    }
  }
}

export function verifyCronAuthorization(authHeader: string | null | undefined): boolean {
  const secret = (process.env.CRON_SECRET ?? '').trim();
  const hasServiceRole = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim());
  if (!secret) {
    // Allow unauthenticated dry-run in preview or local dev; require CRON_SECRET for production DB writes
    return !(process.env.NODE_ENV === 'production' && hasServiceRole);
  }
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const supplied = authHeader.slice('Bearer '.length).trim();
  const a = Buffer.from(supplied, 'utf8');
  const b = Buffer.from(secret, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function runCronIngest(forceRefresh = true): Promise<CronIngestResult> {
  const { payload, rawAlertCount } = await gatherLiveFeeds(forceRefresh);

  const supabaseUrl = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  const errors: string[] = [];
  let advisoriesUpserted = 0;
  let riverGaugesUpserted = 0;
  const configured = Boolean(supabaseUrl && serviceRoleKey);

  if (configured) {
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Deduplicate advisories by external_key before upsert
    const advByKey = new Map<string, Omit<Advisory, 'id' | 'created_at'>>();
    for (const adv of payload.advisories) {
      const key = (adv.external_key || adv.id).trim();
      if (!advByKey.has(key)) {
        advByKey.set(key, {
          source: adv.source,
          external_key: key,
          title: adv.title,
          severity: adv.severity,
          districts: adv.districts,
          summary: adv.summary,
          source_url: adv.source_url,
          published_at: adv.published_at,
        });
      }
    }

    const advisoryRows = [...advByKey.values()];
    if (advisoryRows.length > 0) {
      const { error: advErr } = await admin
        .from('advisories')
        .upsert(advisoryRows, { onConflict: 'external_key' });
      if (advErr) {
        errors.push(`advisories upsert failed: ${advErr.message}`);
      } else {
        advisoriesUpserted = advisoryRows.length;
      }
    }

    // Deduplicate river gauges by station_name before upsert
    const gaugeByStation = new Map<
      string,
      {
        station_name: string;
        river_basin: string | null;
        district: string | null;
        water_level_m: number | null;
        alert_status: RiverAlertStatus;
        recorded_at: string;
      }
    >();
    for (const gauge of payload.riverGauges) {
      const name = gauge.station_name.trim();
      if (!name || gaugeByStation.has(name)) continue;
      gaugeByStation.set(name, {
        station_name: name,
        river_basin: gauge.river_basin,
        district: gauge.district,
        water_level_m: gauge.water_level_m,
        alert_status: gauge.alert_status,
        recorded_at: gauge.recorded_at,
      });
    }

    const gaugeRows = [...gaugeByStation.values()];
    if (gaugeRows.length > 0) {
      const { error: gaugeErr } = await admin
        .from('river_gauges')
        .upsert(gaugeRows, { onConflict: 'station_name' });
      if (gaugeErr) {
        errors.push(`river_gauges upsert failed: ${gaugeErr.message}`);
      } else {
        riverGaugesUpserted = gaugeRows.length;
      }
    }
  }

  return {
    ok: errors.length === 0,
    fetchedAt: payload.fetchedAt,
    sourceStatus: payload.sourceStatus,
    scrapedCounts: {
      advisories: payload.advisories.length,
      riverGauges: payload.riverGauges.length,
      geoFeatures: payload.geoFeatures.length,
      weatherApiAlerts: rawAlertCount,
    },
    supabase: {
      configured,
      advisoriesUpserted,
      riverGaugesUpserted,
      errors,
    },
  };
}
