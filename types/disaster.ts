export type AdvisorySource = 'meteo' | 'dmc' | 'irrigation' | 'nbro';

export type AdvisorySeverity = 'normal' | 'advisory' | 'watch' | 'warning' | 'severe';

export type RiverAlertStatus = 'Normal' | 'Alert' | 'Minor Flood' | 'Major Flood';

export type MapLayerFilter = 'all' | 'nbro' | 'flood' | 'weather';

export const SRI_LANKA_DISTRICTS = [
  'Ampara',
  'Anuradhapura',
  'Badulla',
  'Batticaloa',
  'Colombo',
  'Galle',
  'Gampaha',
  'Hambantota',
  'Jaffna',
  'Kalutara',
  'Kandy',
  'Kegalle',
  'Kilinochchi',
  'Kurunegala',
  'Mannar',
  'Matale',
  'Matara',
  'Monaragala',
  'Mullaitivu',
  'Nuwara Eliya',
  'Polonnaruwa',
  'Puttalam',
  'Ratnapura',
  'Trincomalee',
  'Vavuniya',
] as const;

export type SriLankaDistrict = (typeof SRI_LANKA_DISTRICTS)[number];

export interface Advisory {
  id: string;
  source: AdvisorySource;
  external_key: string | null;
  title: string;
  severity: AdvisorySeverity;
  districts: string[];
  summary: string | null;
  source_url: string | null;
  published_at: string;
  created_at: string;
}

export interface RiverGauge {
  id: string;
  station_name: string;
  river_basin: string | null;
  district: string | null;
  water_level_m: number | null;
  alert_status: RiverAlertStatus;
  recorded_at: string;
  lat?: number | null;
  lng?: number | null;
  rainfall_mm?: number | null;
  alert_threshold_m?: number | null;
  minor_flood_m?: number | null;
  major_flood_m?: number | null;
  source_url?: string | null;
}

export interface GeoHazardFeature {
  type: 'Feature';
  id?: string | number;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: unknown;
  };
  properties: {
    place?: string;
    admin_level?: string;
    district?: string | null;
    province?: string | null;
    hazard?: string;
    hazard_label?: string;
    severity?: string;
    severity_label?: string;
    native_level?: string;
    reason?: string;
    source_url?: string | null;
  };
}

export interface AgencyMeta {
  id: AdvisorySource;
  shortName: string;
  name: string;
  scope: string;
  officialUrl: string;
  directReportsUrl: string;
}

export const AGENCY_METADATA: Record<AdvisorySource, AgencyMeta> = {
  meteo: {
    id: 'meteo',
    shortName: 'Meteorology',
    name: 'Department of Meteorology',
    scope: 'Rainfall forecasts, wind, lightning, and marine advisories',
    officialUrl: 'https://www.meteo.gov.lk',
    directReportsUrl: 'https://was.meteo.gov.lk/cap/en/rss.xml',
  },
  dmc: {
    id: 'dmc',
    shortName: 'DMC',
    name: 'Disaster Management Centre',
    scope: 'National situation reports, evacuation notices, and relief coordination',
    officialUrl: 'https://www.dmc.gov.lk',
    directReportsUrl:
      'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=273&report_type_id=1&lang=en',
  },
  irrigation: {
    id: 'irrigation',
    shortName: 'Irrigation',
    name: 'Irrigation Department',
    scope: 'Major river basin hydrology, reservoir spill gates, and flood alerts',
    officialUrl: 'https://www.irrigation.gov.lk',
    directReportsUrl:
      'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=277&report_type_id=6&lang=en',
  },
  nbro: {
    id: 'nbro',
    shortName: 'NBRO',
    name: 'National Building Research Organisation',
    scope: 'Slope stability monitoring and Level 1–3 landslide early warnings',
    officialUrl: 'https://www.nbro.gov.lk',
    directReportsUrl:
      'https://www.dmc.gov.lk/index.php?option=com_dmcreports&view=reports&Itemid=276&report_type_id=5&lang=en',
  },
};

export const SEVERITY_RANK: Record<AdvisorySeverity, number> = {
  normal: 0,
  advisory: 1,
  watch: 2,
  warning: 3,
  severe: 4,
};

export const RIVER_STATUS_RANK: Record<RiverAlertStatus, number> = {
  Normal: 0,
  Alert: 1,
  'Minor Flood': 2,
  'Major Flood': 3,
};

export function riverStatusToSeverity(status: RiverAlertStatus): AdvisorySeverity {
  switch (status) {
    case 'Major Flood':
      return 'severe';
    case 'Minor Flood':
      return 'warning';
    case 'Alert':
      return 'watch';
    default:
      return 'normal';
  }
}

export function maxSeverity(a: AdvisorySeverity, b: AdvisorySeverity): AdvisorySeverity {
  return SEVERITY_RANK[a] >= SEVERITY_RANK[b] ? a : b;
}

export function sanitizeExternalUrl(rawUrl: string | null | undefined, fallback: string): string {
  const candidate = (rawUrl ?? '').trim();
  if (!candidate) return fallback;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Fall back to safe official agency URL
  }
  return fallback;
}

export function describeOfficialLink(url: string): { label: string; host: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    const lowerPath = parsed.pathname.toLowerCase();
    if (lowerPath.endsWith('.pdf')) {
      return { label: `Official PDF · ${host}`, host };
    }
    if (lowerPath.endsWith('.xml')) {
      return { label: `CAP Bulletin · ${host}`, host };
    }
    if (parsed.searchParams.get('report_type_id') || lowerPath.includes('dmcreports')) {
      return { label: `Official Bulletins · ${host}`, host };
    }
    return { label: `Official Source · ${host}`, host };
  } catch {
    return { label: 'Official Source', host: '' };
  }
}
