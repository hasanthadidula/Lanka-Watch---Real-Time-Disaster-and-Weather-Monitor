'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as LeafletNS from 'leaflet';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  Droplets,
  ExternalLink,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AGENCY_METADATA,
  describeOfficialLink,
  maxSeverity,
  riverStatusToSeverity,
  sanitizeExternalUrl,
  SRI_LANKA_DISTRICTS,
  type Advisory,
  type AdvisorySeverity,
  type GeoHazardFeature,
  type MapLayerFilter,
  type RiverAlertStatus,
  type RiverGauge,
  type SriLankaDistrict,
} from '@/types/disaster';

const SRI_LANKA_BOUNDS: [[number, number], [number, number]] = [
  [5.62, 79.25],
  [10.14, 82.22],
];

const ADMIN_Z_ORDER: Record<string, number> = {
  province: 0,
  marine_zone: 1,
  district: 2,
  river_basin: 3,
  ds_division: 4,
};

const DISTRICT_PIN_POINTS: Record<SriLankaDistrict, [number, number]> = {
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

const DISTRICT_CENTROID_LOOKUP = new Map<string, [number, number]>(
  Object.entries(DISTRICT_PIN_POINTS)
);

const STATION_COORDS: Record<string, [number, number]> = {
  Thawalama: [6.3404, 80.33],
  Putupaula: [6.6145, 80.0622],
  Panadugama: [6.1111, 80.4838],
  Thalgahagoda: [6.0103, 80.5323],
  Talgahagoda: [6.0103, 80.5323],
  Wellawaya: [6.696, 81.1122],
  'Nagalagam Street': [6.9581, 79.8786],
  Katharagama: [6.4174, 81.3312],
  Thanamalwila: [6.4687, 81.1332],
  Siyambalanduwa: [6.9046, 81.5449],
  Thaldena: [7.0906, 81.049],
  Ellagawa: [6.7314, 80.2179],
  Baddegama: [6.1736, 80.1758],
  Badalgama: [7.3008, 79.984],
  Norwood: [6.8402, 80.6112],
  Hanwella: [6.9094, 80.0832],
  Moraketiya: [6.3443, 80.9013],
  Padiyathalawa: [7.3821, 81.1951],
  Pitabeddara: [6.2137, 80.4765],
  'Kuda Oya': [6.5209, 81.127],
  Kudaoya: [6.5209, 81.127],
  Magura: [6.5136, 80.2446],
  Moragaswewa: [7.7111, 80.0002],
  Kithulgala: [6.9913, 80.4194],
  Kitulgala: [6.9913, 80.4194],
  Giriulla: [7.3316, 80.1242],
  Glencourse: [6.9766, 80.1941],
  Nakkala: [6.8953, 81.2973],
  Urawa: [6.2366, 80.5719],
  'Yaka Wewa': [8.725, 80.6822],
  Yakawewa: [8.725, 80.6822],
  'Kalawellawa (Millakanda)': [6.6306, 80.1606],
  Kalawellawa: [6.6306, 80.1606],
  Millakanda: [6.6306, 80.1606],
  Deraniyagala: [6.9262, 80.3396],
  Rathnapura: [6.6788, 80.3972],
  Ratnapura: [6.6788, 80.3972],
  Dunamale: [7.1199, 80.0879],
  Nawalapitiya: [7.0499, 80.5379],
  Holombuwa: [7.1842, 80.2786],
  Horowpothana: [8.5771, 80.8808],
  Peradeniya: [7.269, 80.5924],
  Ampara: [7.2911, 81.6701],
  Manampitiya: [7.9137, 81.0917],
  Galgamuwa: [7.9693, 80.2623],
  Weraganthota: [7.3174, 80.9884],
  Weragantota: [7.3174, 80.9884],
  Thanthirimale: [8.5908, 80.2804],
};

const LAYER_OPTIONS: { id: MapLayerFilter; label: string }[] = [
  { id: 'all', label: 'All Layers' },
  { id: 'nbro', label: 'NBRO Landslides' },
  { id: 'flood', label: 'Flood & Rivers' },
  { id: 'weather', label: 'Weather' },
];

type BasemapStyle = 'esri-dark' | 'esri-imagery' | 'esri-topo';
type BoundaryMode = 'ds' | 'districts';
type DistrictStatusLevel = AdvisorySeverity | 'none';

interface DsDivisionProperties {
  name: string;
  district: SriLankaDistrict;
  lat: number;
  lng: number;
}

interface MarineSectorProperties {
  name: string;
  limitType?: string;
  admin_level?: string;
}

interface MarineLimitsGeoJson extends GeoJSON.FeatureCollection {
  outerBoundary?: GeoJSON.Feature;
}

interface DsAlertMatch {
  severity: DistrictStatusLevel;
  label: string;
  reason: string;
  sourceUrl: string;
}

interface MarineAlertMatch {
  severity: DistrictStatusLevel;
  headline: string;
  reason: string;
  sourceUrl: string;
}

interface DistrictInsight {
  district: SriLankaDistrict;
  severity: DistrictStatusLevel;
  advisoryCount: number;
  gaugeCount: number;
  highestGaugeStatus: RiverAlertStatus | null;
  topTitle: string | null;
  topSourceUrl: string | null;
}

interface SearchPlaceItem {
  id: string;
  label: string;
  sublabel: string;
  district: string | null;
  coords?: [number, number];
  zoom?: number;
}

const SEVERITY_COLORS: Record<
  DistrictStatusLevel,
  {
    fillColor: string;
    fillOpacity: number;
    hoverOpacity: number;
    stroke: string;
    badgeBg: string;
    badgeText: string;
    label: string;
  }
> = {
  severe: {
    fillColor: '#ef4444',
    fillOpacity: 0.36,
    hoverOpacity: 0.54,
    stroke: '#ef4444',
    badgeBg: 'bg-red-500/15 border-red-500/40',
    badgeText: 'text-red-300',
    label: 'Red / High',
  },
  warning: {
    fillColor: '#f97316',
    fillOpacity: 0.28,
    hoverOpacity: 0.46,
    stroke: '#f97316',
    badgeBg: 'bg-orange-500/15 border-orange-500/40',
    badgeText: 'text-orange-300',
    label: 'Amber / Level 2',
  },
  watch: {
    fillColor: '#facc15',
    fillOpacity: 0.22,
    hoverOpacity: 0.38,
    stroke: '#facc15',
    badgeBg: 'bg-amber-500/15 border-amber-500/40',
    badgeText: 'text-amber-300',
    label: 'Watch / Yellow',
  },
  advisory: {
    fillColor: '#eab308',
    fillOpacity: 0.18,
    hoverOpacity: 0.34,
    stroke: '#facc15',
    badgeBg: 'bg-yellow-500/15 border-yellow-500/40',
    badgeText: 'text-yellow-300',
    label: 'Advisory',
  },
  normal: {
    fillColor: '#10b981',
    fillOpacity: 0.16,
    hoverOpacity: 0.3,
    stroke: '#34d399',
    badgeBg: 'bg-emerald-500/15 border-emerald-500/40',
    badgeText: 'text-emerald-300',
    label: 'Normal',
  },
  none: {
    fillColor: '#1e293b',
    fillOpacity: 0.18,
    hoverOpacity: 0.35,
    stroke: '#334155',
    badgeBg: 'bg-slate-800 border-slate-700',
    badgeText: 'text-slate-300',
    label: 'No Active Alert',
  },
};

const GAUGE_PIN_COLORS: Record<RiverAlertStatus, string> = {
  'Major Flood': '#ef4444',
  'Minor Flood': '#f97316',
  Alert: '#f59e0b',
  Normal: '#10b981',
};

function classifyGeoFeatureTier(props: GeoHazardFeature['properties']) {
  const native = String(props?.native_level ?? '').toLowerCase();
  const sev = String(props?.severity ?? '').toLowerCase();

  if (native.includes('level 2') || native.includes('amber') || native.includes('orange')) {
    return { rank: 1, label: 'Amber', stroke: '#f97316', fillOpacity: 0.28 };
  }
  if (
    sev === 'high' ||
    native.includes('level 3') ||
    native.includes('red') ||
    native.includes('evacuat') ||
    native.includes('critical') ||
    native.includes('major flood')
  ) {
    return { rank: 0, label: 'Red', stroke: '#ef4444', fillOpacity: 0.36 };
  }
  return { rank: 2, label: 'Yellow', stroke: '#facc15', fillOpacity: 0.2 };
}

function matchesHazardLayer(feature: GeoHazardFeature, layer: MapLayerFilter): boolean {
  if (layer === 'all') return true;
  const h = String(feature.properties?.hazard ?? '').toLowerCase();
  if (layer === 'nbro') return h.includes('landslide');
  if (layer === 'flood') return h.includes('flood') || h.includes('river');
  if (layer === 'weather') {
    return (
      h.includes('rain') ||
      h.includes('wind') ||
      h.includes('cyclone') ||
      h.includes('marine') ||
      h.includes('weather') ||
      h.includes('lightning')
    );
  }
  return true;
}

function normalizeAdminName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\bds\s*(office|division)?\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tierRankToSeverity(rank: number): AdvisorySeverity {
  if (rank === 0) return 'severe';
  if (rank === 1) return 'warning';
  return 'watch';
}

function matchMarineSectorAlert(
  sectorName: string,
  geoFeatures: GeoHazardFeature[],
  advisories: Advisory[],
  activeLayer: MapLayerFilter
): MarineAlertMatch | null {
  if (activeLayer === 'nbro' || activeLayer === 'flood') return null;

  const sectorTokens = sectorName
    .toLowerCase()
    .split(/\s+to\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let best: MarineAlertMatch | null = null;

  for (const f of geoFeatures) {
    if (f.properties?.admin_level !== 'marine_zone') continue;
    const place = String(f.properties?.place ?? '').toLowerCase();
    const matched =
      place === sectorName.toLowerCase() ||
      sectorTokens.some((tok) => place.includes(tok)) ||
      place.includes('offshore') ||
      place.includes('deep sea') ||
      place.includes('around the island');

    if (!matched) continue;
    const tier = classifyGeoFeatureTier(f.properties);
    const sev = tierRankToSeverity(tier.rank);
    if (!best || maxSeverity(best.severity as AdvisorySeverity, sev) === sev) {
      best = {
        severity: sev,
        headline: `${f.properties?.hazard_label || f.properties?.hazard || 'Marine Advisory'} (${
          f.properties?.native_level || tier.label
        })`,
        reason: f.properties?.reason || `${f.properties?.place ?? sectorName} coastal warning`,
        sourceUrl: sanitizeExternalUrl(
          f.properties?.source_url,
          AGENCY_METADATA.meteo.directReportsUrl
        ),
      };
    }
  }

  for (const adv of advisories) {
    if (adv.source !== 'meteo') continue;
    const text = `${adv.title} ${adv.summary}`.toLowerCase();
    const isMarine =
      text.includes('marine') ||
      text.includes('sea area') ||
      text.includes('fishermen') ||
      text.includes('naval') ||
      text.includes('rough sea') ||
      text.includes('coast');
    if (!isMarine) continue;

    const matched =
      text.includes(sectorName.toLowerCase()) ||
      sectorTokens.some((tok) => text.includes(tok)) ||
      text.includes('around the island') ||
      text.includes('coastal');
    if (!matched) continue;

    if (
      !best ||
      maxSeverity(best.severity as AdvisorySeverity, adv.severity) === adv.severity
    ) {
      best = {
        severity: adv.severity,
        headline: adv.title,
        reason: adv.summary ?? adv.title,
        sourceUrl: sanitizeExternalUrl(adv.source_url, AGENCY_METADATA.meteo.directReportsUrl),
      };
    }
  }

  return best;
}

function createDsTooltipNode(
  dsName: string,
  district: string,
  dsAlert: DsAlertMatch | undefined,
  insight: DistrictInsight | undefined
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-0.5';

  const title = document.createElement('div');
  title.className = 'font-semibold text-slate-100';
  title.textContent = `${dsName} DS Office`;
  wrapper.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'text-[11px] text-slate-300';
  const effectiveSeverity = dsAlert?.severity ?? insight?.severity ?? 'none';
  sub.textContent = `${district} District · ${
    dsAlert ? dsAlert.label : SEVERITY_COLORS[effectiveSeverity].label
  }`;
  wrapper.appendChild(sub);

  return wrapper;
}

function createDsPopupNode(
  props: DsDivisionProperties,
  dsAlert: DsAlertMatch | undefined,
  insight: DistrictInsight | undefined
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-1.5 min-w-[195px] max-w-[245px]';

  const header = document.createElement('div');
  header.className = 'flex items-start justify-between gap-2';
  const title = document.createElement('span');
  title.className = 'font-semibold text-slate-100 text-xs';
  title.textContent = `${props.name} DS Office`;
  header.appendChild(title);

  const gps = document.createElement('span');
  gps.className = 'font-mono text-[10px] text-slate-400 shrink-0';
  gps.textContent = `${props.lat.toFixed(2)}°N, ${props.lng.toFixed(2)}°E`;
  header.appendChild(gps);
  wrapper.appendChild(header);

  const distLine = document.createElement('div');
  distLine.className = 'text-[11px] text-slate-400';
  distLine.textContent = `Divisional Secretariat · ${props.district} District`;
  wrapper.appendChild(distLine);

  const effectiveSev = dsAlert?.severity ?? insight?.severity ?? 'none';
  const palette = SEVERITY_COLORS[effectiveSev];
  const badge = document.createElement('div');
  badge.className = 'text-[11px] font-semibold';
  badge.style.color = effectiveSev === 'none' ? '#94a3b8' : palette.stroke;
  badge.textContent = dsAlert
    ? dsAlert.label
    : `${palette.label} · ${insight?.advisoryCount ?? 0} district ${
        (insight?.advisoryCount ?? 0) === 1 ? 'advisory' : 'advisories'
      }`;
  wrapper.appendChild(badge);

  const detailText = dsAlert?.reason ?? insight?.topTitle;
  if (detailText) {
    const detail = document.createElement('div');
    detail.className = 'text-[11px] text-slate-300 leading-snug';
    detail.textContent = detailText;
    wrapper.appendChild(detail);
  }

  const rawUrl = dsAlert?.sourceUrl ?? insight?.topSourceUrl;
  if (rawUrl) {
    const safeUrl = sanitizeExternalUrl(rawUrl, AGENCY_METADATA.dmc.directReportsUrl);
    const linkMeta = describeOfficialLink(safeUrl);
    const link = document.createElement('a');
    link.href = safeUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className =
      'inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2';
    link.textContent = `${linkMeta.label} ↗`;
    wrapper.appendChild(link);
  }

  return wrapper;
}

function createMarineTooltipNode(
  sectorName: string,
  limitType: string,
  alertMatch: MarineAlertMatch | null
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-0.5';

  const title = document.createElement('div');
  title.className = 'font-semibold text-sky-200';
  title.textContent = `Marine Zone: ${sectorName}`;
  wrapper.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'text-[11px] text-slate-300';
  meta.textContent = alertMatch
    ? `${alertMatch.headline} · ${limitType}`
    : `${limitType} · Normal Sea State Monitoring`;
  wrapper.appendChild(meta);

  return wrapper;
}

function createMarinePopupNode(
  sectorName: string,
  limitType: string,
  alertMatch: MarineAlertMatch | null
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-1.5 min-w-[200px] max-w-[250px]';

  const title = document.createElement('div');
  title.className = 'font-semibold text-sky-200 text-xs';
  title.textContent = `Coastal Marine Limit: ${sectorName}`;
  wrapper.appendChild(title);

  const sub = document.createElement('div');
  sub.className = 'font-mono text-[10px] text-cyan-300';
  sub.textContent = limitType;
  wrapper.appendChild(sub);

  const status = document.createElement('div');
  status.className = 'text-[11px] font-semibold';
  status.style.color = alertMatch
    ? SEVERITY_COLORS[alertMatch.severity].stroke
    : '#38bdf8';
  status.textContent = alertMatch
    ? alertMatch.headline
    : 'Department of Meteorology · Routine Marine Forecast';
  wrapper.appendChild(status);

  if (alertMatch?.reason) {
    const reason = document.createElement('div');
    reason.className = 'text-[11px] text-slate-300 leading-snug line-clamp-4';
    reason.textContent = alertMatch.reason;
    wrapper.appendChild(reason);
  }

  const safeUrl = sanitizeExternalUrl(
    alertMatch?.sourceUrl,
    AGENCY_METADATA.meteo.directReportsUrl
  );
  const linkMeta = describeOfficialLink(safeUrl);
  const link = document.createElement('a');
  link.href = safeUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className =
    'inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2';
  link.textContent = `${linkMeta.label} ↗`;
  wrapper.appendChild(link);

  return wrapper;
}

function createGeoFeaturePopupNode(
  props: GeoHazardFeature['properties'],
  tier: { label: string; stroke: string }
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-1 max-w-[240px]';

  const header = document.createElement('div');
  header.className = 'font-semibold text-slate-100 text-xs';
  const adminLabel = String(props.admin_level ?? '').replace(/_/g, ' ');
  header.textContent = adminLabel ? `${props.place ?? 'Area'} (${adminLabel})` : props.place ?? 'Area';
  wrapper.appendChild(header);

  const badge = document.createElement('div');
  badge.className = 'text-[11px] font-semibold';
  badge.style.color = tier.stroke;
  badge.textContent = `${props.hazard_label || props.hazard || 'Hazard'} · ${tier.label}${
    props.native_level ? ` (${props.native_level})` : ''
  }`;
  wrapper.appendChild(badge);

  if (props.reason) {
    const reason = document.createElement('div');
    reason.className = 'text-[11px] text-slate-300 leading-snug';
    reason.textContent = props.reason;
    wrapper.appendChild(reason);
  }

  const safeUrl = sanitizeExternalUrl(props.source_url, AGENCY_METADATA.dmc.directReportsUrl);
  const linkMeta = describeOfficialLink(safeUrl);
  const link = document.createElement('a');
  link.href = safeUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className =
    'inline-flex items-center gap-1 pt-1 text-[11px] font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2';
  link.textContent = `${linkMeta.label} ↗`;
  wrapper.appendChild(link);

  return wrapper;
}

function createDistrictTooltipNode(insight: DistrictInsight): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-0.5';

  const title = document.createElement('div');
  title.className = 'font-semibold text-slate-100';
  title.textContent = `${insight.district} District`;
  wrapper.appendChild(title);

  const status = document.createElement('div');
  status.className = 'text-[11px] text-slate-300';
  status.textContent = `${SEVERITY_COLORS[insight.severity].label} · ${insight.advisoryCount} advisories`;
  wrapper.appendChild(status);

  if (insight.highestGaugeStatus) {
    const river = document.createElement('div');
    river.className = 'text-[11px] text-sky-300';
    river.textContent = `River gauge: ${insight.highestGaugeStatus}`;
    wrapper.appendChild(river);
  }

  return wrapper;
}

function createGaugeTooltipNode(gauge: RiverGauge): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-0.5';

  const title = document.createElement('div');
  title.className = 'font-semibold text-slate-100';
  title.textContent = `${gauge.station_name} Gauge`;
  wrapper.appendChild(title);

  const meta = document.createElement('div');
  meta.className = 'text-[11px] text-slate-300';
  const levelStr =
    gauge.water_level_m !== null ? `${Number(gauge.water_level_m).toFixed(2)} m` : 'N/A';
  meta.textContent = `${gauge.river_basin ?? 'River'} · ${levelStr} (${gauge.alert_status})`;
  wrapper.appendChild(meta);

  return wrapper;
}

function createDistrictPinPopupNode(
  insight: DistrictInsight,
  coords: [number, number]
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'space-y-1.5 min-w-[190px] max-w-[240px]';

  const header = document.createElement('div');
  header.className = 'flex items-center justify-between gap-2';
  const title = document.createElement('span');
  title.className = 'font-semibold text-slate-100 text-xs';
  title.textContent = `${insight.district} District`;
  header.appendChild(title);

  const gps = document.createElement('span');
  gps.className = 'font-mono text-[10px] text-slate-400';
  gps.textContent = `${coords[0].toFixed(2)}°N, ${coords[1].toFixed(2)}°E`;
  header.appendChild(gps);
  wrapper.appendChild(header);

  const palette = SEVERITY_COLORS[insight.severity];
  const badge = document.createElement('div');
  badge.className = 'text-[11px] font-semibold';
  badge.style.color = insight.severity === 'none' ? '#94a3b8' : palette.stroke;
  badge.textContent = `${palette.label} · ${insight.advisoryCount} ${
    insight.advisoryCount === 1 ? 'advisory' : 'advisories'
  }`;
  wrapper.appendChild(badge);

  if (insight.topTitle) {
    const headline = document.createElement('div');
    headline.className = 'text-[11px] text-slate-300 leading-snug';
    headline.textContent = insight.topTitle;
    wrapper.appendChild(headline);
  }

  if (insight.highestGaugeStatus) {
    const river = document.createElement('div');
    river.className = 'text-[11px] text-sky-300';
    river.textContent = `River gauge: ${insight.highestGaugeStatus} (${insight.gaugeCount})`;
    wrapper.appendChild(river);
  }

  if (insight.topSourceUrl) {
    const safeUrl = sanitizeExternalUrl(insight.topSourceUrl, AGENCY_METADATA.dmc.directReportsUrl);
    const linkMeta = describeOfficialLink(safeUrl);
    const link = document.createElement('a');
    link.href = safeUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className =
      'inline-flex items-center gap-1 pt-0.5 text-[11px] font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2';
    link.textContent = `${linkMeta.label} ↗`;
    wrapper.appendChild(link);
  }

  return wrapper;
}

function createDistrictPinIconHtml(
  insight: DistrictInsight,
  isSelected: boolean
): string {
  const palette = SEVERITY_COLORS[insight.severity];
  const fill =
    insight.severity === 'none'
      ? isSelected
        ? '#38bdf8'
        : '#334155'
      : palette.stroke;
  const stroke = isSelected ? '#38bdf8' : '#020617';
  const showPulse =
    insight.severity === 'severe' || insight.severity === 'warning' || isSelected;
  const ringColor = isSelected ? '#38bdf8' : palette.stroke;
  const countBadge =
    insight.advisoryCount > 0
      ? `<text x="12" y="13.2" text-anchor="middle" font-family="ui-monospace, monospace" font-size="8.5" font-weight="700" fill="#020617">${
          insight.advisoryCount > 9 ? '9+' : insight.advisoryCount
        }</text>`
      : `<circle cx="12" cy="10.5" r="3" fill="${
          insight.severity === 'none' ? '#94a3b8' : '#020617'
        }" />`;

  return `<div style="position:relative;width:24px;height:30px;display:flex;align-items:center;justify-content:center;${
    isSelected ? 'transform:scale(1.16);transform-origin:12px 28px;' : ''
  }">${
    showPulse
      ? `<span class="lankawatch-pin-pulse" style="position:absolute;bottom:0;left:50%;width:12px;height:12px;margin-left:-6px;border-radius:9999px;background:${ringColor};pointer-events:none;"></span>`
      : ''
  }<svg width="24" height="30" viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 4px rgba(2,6,23,0.85));"><path d="M12 1.5C6.75 1.5 2.5 5.75 2.5 11C2.5 17.8 12 28.5 12 28.5C12 28.5 21.5 17.8 21.5 11C21.5 5.75 17.25 1.5 12 1.5Z" fill="${fill}" stroke="${stroke}" stroke-width="${
    isSelected ? '2' : '1.6'
  }"/>${countBadge}</svg></div>`;
}

interface SriLankaAlertMapProps {
  advisories: Advisory[];
  riverGauges: RiverGauge[];
  geoFeatures?: GeoHazardFeature[];
  selectedDistrict: string | null;
  onSelectDistrict: (district: string | null) => void;
  activeLayer: MapLayerFilter;
  onChangeLayer: (layer: MapLayerFilter) => void;
  layoutVariant?: 'default' | 'command';
}

export default function SriLankaAlertMap({
  advisories,
  riverGauges,
  geoFeatures = [],
  selectedDistrict,
  onSelectDistrict,
  activeLayer,
  onChangeLayer,
  layoutVariant = 'default',
}: SriLankaAlertMapProps) {
  const [hoveredDistrict, setHoveredDistrict] = useState<SriLankaDistrict | null>(null);
  const [selectedFeatureInfo, setSelectedFeatureInfo] = useState<string | null>(null);
  const [selectedFeatureUrl, setSelectedFeatureUrl] = useState<string | null>(null);
  const [isMapReady, setIsMapReady] = useState<boolean>(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapStyle>('esri-dark');
  const [boundaryMode, setBoundaryMode] = useState<BoundaryMode>('ds');
  const [showMarineLimits, setShowMarineLimits] = useState<boolean>(true);
  const [placeQuery, setPlaceQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [districtBoundaries, setDistrictBoundaries] =
    useState<GeoJSON.FeatureCollection | null>(null);
  const [dsBoundaries, setDsBoundaries] = useState<GeoJSON.FeatureCollection | null>(null);
  const [marineLimits, setMarineLimits] = useState<MarineLimitsGeoJson | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const mapInstanceRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const marineLimitsLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const marineOuterLineRef = useRef<LeafletNS.GeoJSON | null>(null);
  const dsDivisionLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const baseDistrictLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const geoHazardLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const highlightLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const districtPinLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const gaugeLayerGroupRef = useRef<LeafletNS.LayerGroup | null>(null);

  const selectedDistrictRef = useRef<string | null>(selectedDistrict);
  selectedDistrictRef.current = selectedDistrict;

  const onSelectDistrictRef = useRef(onSelectDistrict);
  onSelectDistrictRef.current = onSelectDistrict;

  const districtInsights = useMemo(() => {
    const map = new Map<SriLankaDistrict, DistrictInsight>();

    for (const district of SRI_LANKA_DISTRICTS) {
      const matchingAdvisories = advisories.filter((adv) => {
        if (!adv.districts.includes(district)) return false;
        if (activeLayer === 'nbro') return adv.source === 'nbro';
        if (activeLayer === 'flood') return adv.source === 'irrigation' || adv.source === 'dmc';
        if (activeLayer === 'weather') return adv.source === 'meteo';
        return true;
      });

      const matchingGauges =
        activeLayer === 'nbro' || activeLayer === 'weather'
          ? []
          : riverGauges.filter((g) => g.district === district);

      let severity: DistrictStatusLevel = 'none';
      let topTitle: string | null = null;
      let topSourceUrl: string | null = null;

      for (const adv of matchingAdvisories) {
        if (severity === 'none') {
          severity = adv.severity;
          topTitle = adv.title;
          topSourceUrl = adv.source_url;
        } else {
          const next = maxSeverity(severity, adv.severity);
          if (next !== severity) {
            severity = next;
            topTitle = adv.title;
            topSourceUrl = adv.source_url;
          }
        }
      }

      let highestGaugeStatus: RiverAlertStatus | null = null;
      for (const gauge of matchingGauges) {
        const gaugeSev = riverStatusToSeverity(gauge.alert_status);
        if (severity === 'none') {
          severity = gaugeSev;
        } else {
          severity = maxSeverity(severity, gaugeSev);
        }
        if (
          !highestGaugeStatus ||
          riverStatusToSeverity(gauge.alert_status) ===
            maxSeverity(riverStatusToSeverity(highestGaugeStatus), gaugeSev)
        ) {
          highestGaugeStatus = gauge.alert_status;
          if (!topSourceUrl && gauge.source_url) {
            topSourceUrl = gauge.source_url;
          }
        }
      }

      map.set(district, {
        district,
        severity,
        advisoryCount: matchingAdvisories.length,
        gaugeCount: matchingGauges.length,
        highestGaugeStatus,
        topTitle,
        topSourceUrl,
      });
    }

    return map;
  }, [advisories, riverGauges, activeLayer]);

  const insightsRef = useRef(districtInsights);
  insightsRef.current = districtInsights;

  const dsAlertLookup = useMemo(() => {
    const lookup = new Map<string, DsAlertMatch>();

    for (const f of geoFeatures) {
      if (!matchesHazardLayer(f, activeLayer)) continue;
      if (f.properties?.admin_level !== 'ds_division') continue;
      const place = String(f.properties?.place ?? '');
      const norm = normalizeAdminName(place);
      if (!norm) continue;
      const tier = classifyGeoFeatureTier(f.properties);
      const sev = tierRankToSeverity(tier.rank);
      const existing = lookup.get(norm);
      if (
        !existing ||
        maxSeverity(existing.severity as AdvisorySeverity, sev) === sev
      ) {
        lookup.set(norm, {
          severity: sev,
          label: `${f.properties?.hazard_label || f.properties?.hazard || 'Hazard'} (${
            f.properties?.native_level || tier.label
          })`,
          reason: f.properties?.reason || `${place} active advisory`,
          sourceUrl: sanitizeExternalUrl(
            f.properties?.source_url,
            AGENCY_METADATA.nbro.directReportsUrl
          ),
        });
      }
    }

    for (const adv of advisories) {
      if (activeLayer === 'nbro' && adv.source !== 'nbro') continue;
      if (activeLayer === 'flood' && adv.source !== 'irrigation' && adv.source !== 'dmc') continue;
      if (activeLayer === 'weather' && adv.source !== 'meteo') continue;

      const summaryText = adv.summary ?? '';
      const match = summaryText.match(/DS Divisions?:\s*([^.;\n]+)/i);
      if (!match) continue;
      const names = match[1]
        .split(/[,/]/)
        .map((s) => normalizeAdminName(s))
        .filter((s) => s.length >= 3);

      for (const norm of names) {
        const existing = lookup.get(norm);
        if (
          !existing ||
          maxSeverity(existing.severity as AdvisorySeverity, adv.severity) === adv.severity
        ) {
          lookup.set(norm, {
            severity: adv.severity,
            label: adv.title,
            reason: summaryText || adv.title,
            sourceUrl: sanitizeExternalUrl(
              adv.source_url,
              AGENCY_METADATA.nbro.directReportsUrl
            ),
          });
        }
      }
    }

    return lookup;
  }, [geoFeatures, advisories, activeLayer]);

  const dsAlertLookupRef = useRef(dsAlertLookup);
  dsAlertLookupRef.current = dsAlertLookup;

  const searchResults = useMemo<SearchPlaceItem[]>(() => {
    const q = placeQuery.trim().toLowerCase();
    if (!q) return [];

    const items: SearchPlaceItem[] = [];
    const seen = new Set<string>();

    for (const d of SRI_LANKA_DISTRICTS) {
      if (d.toLowerCase().includes(q)) {
        seen.add(`dist-${d}`);
        items.push({
          id: `dist-${d}`,
          label: d,
          sublabel: 'District',
          district: d,
          coords: DISTRICT_CENTROID_LOOKUP.get(d),
          zoom: 9,
        });
      }
    }

    if (dsBoundaries?.features) {
      for (const f of dsBoundaries.features) {
        const props = f.properties as DsDivisionProperties | undefined;
        if (!props?.name) continue;
        if (
          props.name.toLowerCase().includes(q) ||
          `${props.name} ${props.district}`.toLowerCase().includes(q)
        ) {
          const key = `ds-${props.name}-${props.district}`;
          if (seen.has(key)) continue;
          seen.add(key);
          items.push({
            id: key,
            label: props.name,
            sublabel: `DS Office · ${props.district}`,
            district: props.district,
            coords:
              typeof props.lat === 'number' && typeof props.lng === 'number'
                ? [props.lat, props.lng]
                : undefined,
            zoom: 11,
          });
          if (items.length >= 10) break;
        }
      }
    }

    if (marineLimits?.features) {
      for (const f of marineLimits.features) {
        const props = f.properties as MarineSectorProperties | undefined;
        if (!props?.name) continue;
        if (props.name.toLowerCase().includes(q) || 'marine 12 nm sea'.includes(q)) {
          const key = `marine-${props.name}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const ring = (f.geometry as GeoJSON.Polygon)?.coordinates?.[0];
          const mid = ring?.[Math.floor(ring.length / 4)];
          items.push({
            id: key,
            label: props.name,
            sublabel: 'Marine Limit · 12 NM',
            district: null,
            coords: mid ? [mid[1], mid[0]] : undefined,
            zoom: 9,
          });
        }
      }
    }

    for (const f of geoFeatures) {
      if (items.length >= 10) break;
      const place = f.properties?.place;
      if (!place || !place.toLowerCase().includes(q)) continue;
      const dist = f.properties?.district ?? null;
      const key = `geo-${place}-${dist ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: key,
        label: place,
        sublabel: `${String(f.properties?.admin_level ?? 'Area').replace(/_/g, ' ')}${
          dist ? ` · ${dist}` : ''
        }`,
        district: dist ?? (SRI_LANKA_DISTRICTS.includes(place as SriLankaDistrict) ? place : null),
      });
    }

    for (const g of riverGauges) {
      if (items.length >= 10) break;
      if (!g.station_name.toLowerCase().includes(q)) continue;
      const key = `gauge-${g.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        id: key,
        label: g.station_name,
        sublabel: `River Gauge · ${g.river_basin ?? 'Basin'}`,
        district: g.district,
        coords:
          typeof g.lat === 'number' && typeof g.lng === 'number'
            ? [g.lat, g.lng]
            : STATION_COORDS[g.station_name],
        zoom: 11,
      });
    }

    return items.slice(0, 8);
  }, [placeQuery, geoFeatures, riverGauges, dsBoundaries, marineLimits]);

  const applyBasemapLayer = useCallback((style: BasemapStyle) => {
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    if (!L || !map) return;

    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
      tileLayerRef.current = null;
    }

    const group = L.layerGroup();

    if (style === 'esri-dark') {
      const baseLayer = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
          maxZoom: 16,
        }
      );

      let errCount = 0;
      let loadCount = 0;
      baseLayer.on('tileload', () => {
        loadCount += 1;
      });
      baseLayer.on('tileerror', () => {
        errCount += 1;
        if (errCount >= 3 && loadCount === 0) {
          setBasemap('esri-topo');
        }
      });
      baseLayer.addTo(group);

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 16,
          pane: 'labels',
        }
      ).addTo(group);
    } else if (style === 'esri-imagery') {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution:
            'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, GIS User Community',
          maxZoom: 18,
        }
      ).addTo(group);

      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          pane: 'labels',
        }
      ).addTo(group);
    } else {
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, TomTom, USGS',
          maxZoom: 18,
        }
      ).addTo(group);
    }

    group.addTo(map);
    tileLayerRef.current = group;
  }, []);

  const renderMapOverlays = useCallback(() => {
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    if (!L || !map) return;

    // 0. Sri Lanka 12 NM Marine Limits (9 coastal sectors + 12 NM Territorial Sea ring)
    if (marineLimitsLayerRef.current) {
      marineLimitsLayerRef.current.remove();
      marineLimitsLayerRef.current = null;
    }
    if (marineOuterLineRef.current) {
      marineOuterLineRef.current.remove();
      marineOuterLineRef.current = null;
    }

    if (showMarineLimits && marineLimits && Array.isArray(marineLimits.features)) {
      const sectorAlerts = new Map<string, MarineAlertMatch | null>();
      for (const feat of marineLimits.features) {
        const name = String((feat.properties as MarineSectorProperties)?.name ?? '');
        if (name) {
          sectorAlerts.set(name, matchMarineSectorAlert(name, geoFeatures, advisories, activeLayer));
        }
      }

      marineLimitsLayerRef.current = L.geoJSON(marineLimits, {
        pane: 'marineLimits',
        style: (feature) => {
          const name = String((feature?.properties as MarineSectorProperties)?.name ?? '');
          const alertMatch = sectorAlerts.get(name) ?? null;
          if (alertMatch) {
            const palette = SEVERITY_COLORS[alertMatch.severity];
            return {
              color: palette.stroke,
              fillColor: palette.fillColor,
              weight: 1.4,
              dashArray: '5 3',
              fillOpacity: 0.24,
              opacity: 0.9,
            };
          }
          return {
            color: '#0284c7',
            fillColor: '#0ea5e9',
            weight: 1,
            dashArray: '4 3',
            fillOpacity: 0.08,
            opacity: 0.65,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = (feature.properties ?? {}) as MarineSectorProperties;
          const sectorName = props.name ?? 'Coastal Sector';
          const limitType = props.limitType ?? '12 NM Territorial Sea Limit';
          const alertMatch = sectorAlerts.get(sectorName) ?? null;

          layer.bindTooltip(createMarineTooltipNode(sectorName, limitType, alertMatch), {
            sticky: true,
            direction: 'top',
            className: 'lankawatch-tooltip',
          });
          layer.bindPopup(createMarinePopupNode(sectorName, limitType, alertMatch), {
            className: 'lankawatch-popup',
          });

          layer.on({
            mouseover: () => {
              (layer as LeafletNS.Path).setStyle({
                fillOpacity: alertMatch ? 0.38 : 0.2,
                weight: 1.8,
              });
            },
            mouseout: () => {
              marineLimitsLayerRef.current?.resetStyle(layer as LeafletNS.Path);
            },
            click: () => {
              setSelectedFeatureInfo(
                `Marine Limit: ${sectorName} (${alertMatch ? alertMatch.headline : '12 NM'})`
              );
              setSelectedFeatureUrl(
                alertMatch?.sourceUrl ?? AGENCY_METADATA.meteo.directReportsUrl
              );
            },
          });
        },
      }).addTo(map);

      if (marineLimits.outerBoundary) {
        marineOuterLineRef.current = L.geoJSON(marineLimits.outerBoundary, {
          pane: 'marineLimits',
          interactive: false,
          style: {
            color: '#22d3ee',
            weight: 1.8,
            dashArray: '7 4',
            opacity: 0.85,
          },
        }).addTo(map);
      }
    }

    // 1. Official 330 DS Office Divisions & 25-District Boundary Polygons
    if (dsDivisionLayerRef.current) {
      dsDivisionLayerRef.current.remove();
      dsDivisionLayerRef.current = null;
    }
    if (baseDistrictLayerRef.current) {
      baseDistrictLayerRef.current.remove();
      baseDistrictLayerRef.current = null;
    }

    // Filter out raw marine_zone wedges so they don't cut across land; coastal marineLimits handles them cleanly
    const filteredGeoFeatures = geoFeatures.filter(
      (f) => f.properties?.admin_level !== 'marine_zone' && matchesHazardLayer(f, activeLayer)
    );
    const hasHighResGeo = filteredGeoFeatures.length > 0;
    const renderDsMode =
      boundaryMode === 'ds' && dsBoundaries && Array.isArray(dsBoundaries.features);

    if (renderDsMode && dsBoundaries) {
      dsDivisionLayerRef.current = L.geoJSON(dsBoundaries, {
        style: (feature) => {
          const props = feature?.properties as DsDivisionProperties | undefined;
          const dsName = props?.name ?? '';
          const distName = props?.district;
          const dsAlert = dsAlertLookupRef.current.get(normalizeAdminName(dsName));
          const insight = distName ? insightsRef.current.get(distName) : undefined;
          const effectiveSev: DistrictStatusLevel =
            dsAlert?.severity ?? (!hasHighResGeo ? insight?.severity ?? 'none' : 'none');
          const palette = SEVERITY_COLORS[effectiveSev];
          const isSelectedDist = Boolean(distName && selectedDistrictRef.current === distName);

          return {
            fillColor: palette.fillColor,
            fillOpacity: dsAlert
              ? Math.min(0.42, palette.fillOpacity + 0.08)
              : isSelectedDist
                ? 0.16
                : effectiveSev === 'none'
                  ? 0.05
                  : palette.fillOpacity * 0.75,
            color: dsAlert
              ? palette.stroke
              : isSelectedDist
                ? '#38bdf8'
                : '#475569',
            weight: dsAlert ? 1.25 : isSelectedDist ? 1.15 : 0.75,
            opacity: dsAlert ? 0.9 : 0.7,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = feature.properties as DsDivisionProperties;
          const dsAlert = dsAlertLookupRef.current.get(normalizeAdminName(props.name));
          const insight = insightsRef.current.get(props.district);

          layer.bindTooltip(
            createDsTooltipNode(props.name, props.district, dsAlert, insight),
            {
              sticky: true,
              direction: 'top',
              className: 'lankawatch-tooltip',
            }
          );
          layer.bindPopup(createDsPopupNode(props, dsAlert, insight), {
            className: 'lankawatch-popup',
          });

          layer.on({
            mouseover: () => {
              setHoveredDistrict(props.district);
              (layer as LeafletNS.Path).setStyle({
                fillOpacity: 0.34,
                weight: 1.5,
                color: '#38bdf8',
              });
            },
            mouseout: () => {
              setHoveredDistrict((prev) => (prev === props.district ? null : prev));
              dsDivisionLayerRef.current?.resetStyle(layer as LeafletNS.Path);
            },
            click: () => {
              setSelectedFeatureInfo(`${props.name} DS Office · ${props.district} District`);
              setSelectedFeatureUrl(dsAlert?.sourceUrl ?? insight?.topSourceUrl ?? null);
              const current = selectedDistrictRef.current;
              onSelectDistrictRef.current(current === props.district ? null : props.district);
            },
          });
        },
      }).addTo(map);
    }

    if (districtBoundaries && Array.isArray(districtBoundaries.features)) {
      const baseLayer = L.geoJSON(districtBoundaries, {
        interactive: !renderDsMode,
        style: (feature) => {
          const distName = feature?.properties?.name as SriLankaDistrict | undefined;
          const insight = distName ? insightsRef.current.get(distName) : undefined;
          const severity: DistrictStatusLevel = insight?.severity ?? 'none';
          const palette = SEVERITY_COLORS[severity];
          const isSelected = Boolean(distName && selectedDistrictRef.current === distName);

          if (renderDsMode) {
            return {
              fillColor: 'transparent',
              fillOpacity: 0,
              color: isSelected ? '#38bdf8' : '#64748b',
              weight: isSelected ? 2.4 : 1.45,
              opacity: isSelected ? 0.95 : 0.78,
            };
          }

          return {
            fillColor: palette.fillColor,
            fillOpacity: hasHighResGeo
              ? isSelected
                ? 0.14
                : 0.03
              : isSelected
                ? palette.hoverOpacity
                : severity === 'none'
                  ? 0.08
                  : palette.fillOpacity,
            color: isSelected
              ? '#38bdf8'
              : hasHighResGeo
                ? '#334155'
                : severity === 'none'
                  ? '#475569'
                  : palette.stroke,
            weight: isSelected ? 2.2 : hasHighResGeo ? 0.85 : 1.15,
            opacity: hasHighResGeo ? 0.65 : 0.85,
          };
        },
        onEachFeature: (feature, layer) => {
          if (renderDsMode) return;
          const distName = feature.properties?.name as SriLankaDistrict;
          const insight = insightsRef.current.get(distName);
          if (insight && !hasHighResGeo) {
            layer.bindTooltip(createDistrictTooltipNode(insight), {
              sticky: true,
              direction: 'top',
              className: 'lankawatch-tooltip',
            });
          }

          layer.on({
            mouseover: () => setHoveredDistrict(distName),
            mouseout: () => setHoveredDistrict((prev) => (prev === distName ? null : prev)),
            click: () => {
              setSelectedFeatureInfo(null);
              setSelectedFeatureUrl(insight?.topSourceUrl ?? null);
              const current = selectedDistrictRef.current;
              onSelectDistrictRef.current(current === distName ? null : distName);
            },
          });
        },
      }).addTo(map);

      baseDistrictLayerRef.current = baseLayer;
    }

    // 2. High-resolution GeoJSON hazard layers (sorted by ADMIN_Z_ORDER + Red on top)
    if (geoHazardLayerRef.current) {
      geoHazardLayerRef.current.remove();
      geoHazardLayerRef.current = null;
    }

    if (hasHighResGeo) {
      const sortedFeatures = [...filteredGeoFeatures].sort((a, b) => {
        const pA = a.properties ?? {};
        const pB = b.properties ?? {};
        const zA = ADMIN_Z_ORDER[pA.admin_level ?? 'district'] ?? 2;
        const zB = ADMIN_Z_ORDER[pB.admin_level ?? 'district'] ?? 2;
        if (zA !== zB) return zA - zB;
        return classifyGeoFeatureTier(pB).rank - classifyGeoFeatureTier(pA).rank;
      });

      const hazardCollection = {
        type: 'FeatureCollection',
        features: sortedFeatures,
      } as unknown as GeoJSON.GeoJsonObject;

      const geoLayer = L.geoJSON(hazardCollection, {
        style: (feature) => {
          const props = (feature?.properties ?? {}) as GeoHazardFeature['properties'];
          const tier = classifyGeoFeatureTier(props);
          const isProvince = props.admin_level === 'province';
          return {
            color: tier.stroke,
            fillColor: tier.stroke,
            weight: isProvince ? 1.5 : tier.rank === 0 ? 2 : 1.5,
            dashArray: isProvince ? '5 4' : undefined,
            fillOpacity: isProvince ? 0.12 : tier.fillOpacity,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = (feature.properties ?? {}) as GeoHazardFeature['properties'];
          const tier = classifyGeoFeatureTier(props);
          layer.bindPopup(createGeoFeaturePopupNode(props, tier), {
            className: 'lankawatch-popup',
          });
          layer.on('click', () => {
            const districtName =
              props.district ??
              (props.place && SRI_LANKA_DISTRICTS.includes(props.place as SriLankaDistrict)
                ? props.place
                : null);

            setSelectedFeatureInfo(
              `${props.place ?? 'Area'} · ${props.hazard_label || props.hazard || 'Hazard'} (${
                props.native_level || tier.label
              })`
            );
            setSelectedFeatureUrl(
              sanitizeExternalUrl(props.source_url, AGENCY_METADATA.dmc.directReportsUrl)
            );

            if (districtName) {
              onSelectDistrictRef.current(districtName);
            }
          });
        },
      }).addTo(map);

      geoHazardLayerRef.current = geoLayer;
    }

    // 3. Sky-blue Highlight Layer for selected district using verified boundary polygon
    if (highlightLayerRef.current) {
      highlightLayerRef.current.remove();
      highlightLayerRef.current = null;
    }

    if (selectedDistrictRef.current && districtBoundaries) {
      const matchedFeature = districtBoundaries.features.find(
        (f) => f.properties?.name === selectedDistrictRef.current
      );
      if (matchedFeature) {
        const highlightCollection: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: [matchedFeature],
        };
        highlightLayerRef.current = L.geoJSON(highlightCollection, {
          interactive: false,
          style: {
            color: '#38bdf8',
            fillColor: '#38bdf8',
            weight: 2.5,
            fillOpacity: 0.14,
          },
        }).addTo(map);
      }
    }

    // 4. Real 25-District GPS Pin Points (anchored directly to verified Sri Lanka district coordinates)
    if (districtPinLayerRef.current) {
      districtPinLayerRef.current.clearLayers();
    } else {
      districtPinLayerRef.current = L.layerGroup().addTo(map);
    }

    const pinGroup = districtPinLayerRef.current;
    for (const district of SRI_LANKA_DISTRICTS) {
      const coords = DISTRICT_PIN_POINTS[district];
      const insight = insightsRef.current.get(district);
      if (!coords || !insight) continue;

      const isSelected = selectedDistrictRef.current === district;
      const pinIcon = L.divIcon({
        className: 'lankawatch-pin-icon',
        html: createDistrictPinIconHtml(insight, isSelected),
        iconSize: [24, 30],
        iconAnchor: [12, 28],
        popupAnchor: [0, -24],
      });

      const pinMarker = L.marker(coords, {
        icon: pinIcon,
        pane: 'districtPins',
        zIndexOffset: isSelected ? 500 : insight.advisoryCount > 0 ? 200 : 0,
      });

      pinMarker.bindTooltip(createDistrictTooltipNode(insight), {
        direction: 'top',
        offset: [0, -24],
        className: 'lankawatch-tooltip',
      });

      pinMarker.bindPopup(createDistrictPinPopupNode(insight, coords), {
        className: 'lankawatch-popup',
      });

      pinMarker.on({
        mouseover: () => setHoveredDistrict(district),
        mouseout: () => setHoveredDistrict((prev) => (prev === district ? null : prev)),
        click: () => {
          setSelectedFeatureInfo(
            insight.topTitle ?? `${district} (${coords[0].toFixed(3)}°N, ${coords[1].toFixed(3)}°E)`
          );
          setSelectedFeatureUrl(insight.topSourceUrl ?? null);
          const current = selectedDistrictRef.current;
          onSelectDistrictRef.current(current === district ? null : district);
        },
      });

      pinMarker.addTo(pinGroup);
    }

    // 5. River Gauge Markers on top (markerPane zIndex 600)
    if (gaugeLayerGroupRef.current) {
      gaugeLayerGroupRef.current.clearLayers();
    } else {
      gaugeLayerGroupRef.current = L.layerGroup().addTo(map);
    }

    if (activeLayer === 'all' || activeLayer === 'flood') {
      const group = gaugeLayerGroupRef.current;
      for (const gauge of riverGauges) {
        const hasGps =
          typeof gauge.lat === 'number' &&
          Number.isFinite(gauge.lat) &&
          typeof gauge.lng === 'number' &&
          Number.isFinite(gauge.lng);

        const coords: [number, number] | undefined = hasGps
          ? [gauge.lat as number, gauge.lng as number]
          : STATION_COORDS[gauge.station_name] ??
            (gauge.district ? DISTRICT_CENTROID_LOOKUP.get(gauge.district) : undefined);

        if (!coords) continue;

        const pinColor = GAUGE_PIN_COLORS[gauge.alert_status];
        const marker = L.circleMarker(coords, {
          radius: gauge.alert_status === 'Major Flood' ? 7 : 5,
          fillColor: pinColor,
          color: '#020617',
          weight: 1.5,
          opacity: 1,
          fillOpacity: 0.95,
        });

        marker.bindTooltip(createGaugeTooltipNode(gauge), {
          direction: 'top',
          offset: [0, -4],
          className: 'lankawatch-tooltip',
        });

        marker.on('click', () => {
          setSelectedFeatureInfo(
            `${gauge.station_name} (${gauge.river_basin ?? 'River'}) · ${
              gauge.water_level_m !== null ? `${Number(gauge.water_level_m).toFixed(2)} m` : '—'
            } (${gauge.alert_status})`
          );
          setSelectedFeatureUrl(
            sanitizeExternalUrl(gauge.source_url, AGENCY_METADATA.irrigation.directReportsUrl)
          );
          if (gauge.district) {
            const current = selectedDistrictRef.current;
            onSelectDistrictRef.current(current === gauge.district ? null : gauge.district);
          }
        });

        marker.addTo(group);
      }
    }
  }, [
    activeLayer,
    advisories,
    boundaryMode,
    districtBoundaries,
    dsBoundaries,
    geoFeatures,
    marineLimits,
    riverGauges,
    showMarineLimits,
  ]);

  // Initialize Leaflet safely from CDN on client mount
  useEffect(() => {
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let invalidateTimer: number | null = null;

    function ensureLeafletStylesheet(href: string) {
      const existing = document.querySelector<HTMLLinkElement>(
        `link[rel="stylesheet"][href*="leaflet"]`
      );
      if (existing) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.crossOrigin = '';
      document.head.appendChild(link);
    }

    function loadScript(src: string): Promise<void> {
      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.crossOrigin = '';
        script.onload = () => resolve();
        script.onerror = () => {
          script.remove();
          reject(new Error(`Failed to load ${src}`));
        };
        document.head.appendChild(script);
      });
    }

    async function loadLeafletFromCdn(): Promise<typeof LeafletNS> {
      const win = window as unknown as { L?: typeof LeafletNS };
      if (win.L && typeof win.L.map === 'function') {
        return win.L;
      }

      const existingScript = document.querySelector<HTMLScriptElement>('script[src*="leaflet"]');
      if (existingScript) {
        await new Promise<void>((resolve) => {
          if (win.L && typeof win.L.map === 'function') {
            resolve();
            return;
          }
          const onDone = () => {
            existingScript.removeEventListener('load', onDone);
            existingScript.removeEventListener('error', onDone);
            resolve();
          };
          existingScript.addEventListener('load', onDone);
          existingScript.addEventListener('error', onDone);
          window.setTimeout(onDone, 3000);
        });
        if (win.L && typeof win.L.map === 'function') {
          return win.L;
        }
      }

      try {
        ensureLeafletStylesheet('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css');
        await loadScript('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js');
      } catch {
        ensureLeafletStylesheet('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css');
        await loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
      }

      if (!win.L || typeof win.L.map !== 'function') {
        throw new Error('Leaflet CDN script loaded, but window.L is unavailable.');
      }
      return win.L;
    }

    let gestureCleanup: (() => void) | null = null;

    async function initLeaflet() {
      const container = mapContainerRef.current;
      if (!container) return;
      try {
        const L = await loadLeafletFromCdn();
        if (cancelled || !mapContainerRef.current) return;

        const rawEl = mapContainerRef.current as unknown as { _leaflet_id?: number };
        if (rawEl._leaflet_id) {
          delete rawEl._leaflet_id;
        }

        leafletRef.current = L;

        const map = L.map(mapContainerRef.current, {
          center: [7.8731, 80.7718],
          zoom: 7,
          minZoom: 6,
          maxZoom: 14,
          zoomControl: true,
          dragging: true,
          touchZoom: true,
          scrollWheelZoom: true,
          doubleClickZoom: true,
          boxZoom: true,
          bounceAtZoomLimits: false,
          zoomSnap: 0.25,
          zoomDelta: 0.5,
          wheelPxPerZoomLevel: 60,
          wheelDebounceTime: 30,
          attributionControl: true,
        });

        // Ensure touch & wheel pinch handlers are explicitly active across hybrid/touch devices
        if (map.touchZoom && !map.touchZoom.enabled()) {
          map.touchZoom.enable();
        }
        if (map.scrollWheelZoom && !map.scrollWheelZoom.enabled()) {
          map.scrollWheelZoom.enable();
        }

        // Safari/macOS trackpad pinch support (WebKit fires gesturestart/gesturechange instead of ctrl+wheel)
        const mapEl = mapContainerRef.current;
        let gestureStartZoom = map.getZoom();
        const onGestureStart = (ev: Event) => {
          ev.preventDefault();
          gestureStartZoom = map.getZoom();
        };
        const onGestureChange = (ev: Event) => {
          ev.preventDefault();
          const scale = (ev as unknown as { scale?: number }).scale;
          if (typeof scale === 'number' && scale > 0) {
            const nextZoom = Math.min(
              map.getMaxZoom(),
              Math.max(map.getMinZoom(), gestureStartZoom + Math.log2(scale))
            );
            map.setZoom(nextZoom, { animate: false });
          }
        };
        mapEl.addEventListener('gesturestart', onGestureStart, { passive: false });
        mapEl.addEventListener('gesturechange', onGestureChange, { passive: false });
        gestureCleanup = () => {
          mapEl.removeEventListener('gesturestart', onGestureStart);
          mapEl.removeEventListener('gesturechange', onGestureChange);
        };

        // Dedicated panes: marine limits (360), non-blocking labels (450), district GPS pins (550), river gauges (600)
        const marinePane = map.createPane('marineLimits');
        marinePane.style.zIndex = '360';

        const labelsPane = map.createPane('labels');
        labelsPane.style.zIndex = '450';
        labelsPane.style.pointerEvents = 'none';

        const districtPinsPane = map.createPane('districtPins');
        districtPinsPane.style.zIndex = '550';

        map.fitBounds(SRI_LANKA_BOUNDS, { padding: [14, 14] });
        mapInstanceRef.current = map;
        setMapError(null);
        setIsMapReady(true);

        if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
          resizeObserver = new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          });
          resizeObserver.observe(mapContainerRef.current);
        }

        invalidateTimer = window.setTimeout(() => {
          map.invalidateSize({ animate: false });
          if (!selectedDistrictRef.current) {
            map.fitBounds(SRI_LANKA_BOUNDS, { padding: [14, 14] });
          }
        }, 180);
      } catch (err) {
        if (!cancelled) {
          setMapError(err instanceof Error ? err.message : 'Unable to initialize Leaflet map.');
        }
      }
    }

    void initLeaflet();

    return () => {
      cancelled = true;
      if (gestureCleanup) gestureCleanup();
      if (invalidateTimer !== null) window.clearTimeout(invalidateTimer);
      if (resizeObserver) resizeObserver.disconnect();
      if (tileLayerRef.current) {
        tileLayerRef.current.remove();
        tileLayerRef.current = null;
      }
      if (marineLimitsLayerRef.current) {
        marineLimitsLayerRef.current.remove();
        marineLimitsLayerRef.current = null;
      }
      if (marineOuterLineRef.current) {
        marineOuterLineRef.current.remove();
        marineOuterLineRef.current = null;
      }
      if (dsDivisionLayerRef.current) {
        dsDivisionLayerRef.current.remove();
        dsDivisionLayerRef.current = null;
      }
      if (baseDistrictLayerRef.current) {
        baseDistrictLayerRef.current.remove();
        baseDistrictLayerRef.current = null;
      }
      if (geoHazardLayerRef.current) {
        geoHazardLayerRef.current.remove();
        geoHazardLayerRef.current = null;
      }
      if (highlightLayerRef.current) {
        highlightLayerRef.current.remove();
        highlightLayerRef.current = null;
      }
      if (districtPinLayerRef.current) {
        districtPinLayerRef.current.clearLayers();
        districtPinLayerRef.current = null;
      }
      if (gaugeLayerGroupRef.current) {
        gaugeLayerGroupRef.current.clearLayers();
        gaugeLayerGroupRef.current = null;
      }
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      setIsMapReady(false);
    };
  }, []);

  useEffect(() => {
    let active = true;

    fetch('/data/sri-lanka-districts.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GeoJSON.FeatureCollection | null) => {
        if (active && data && Array.isArray(data.features)) {
          setDistrictBoundaries(data);
        }
      })
      .catch(() => {
        // District pin points remain active even if boundary polygons fail to load
      });

    fetch('/data/sri-lanka-ds-divisions.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: GeoJSON.FeatureCollection | null) => {
        if (active && data && Array.isArray(data.features)) {
          setDsBoundaries(data);
        }
      })
      .catch(() => {
        // Fallback to district boundaries if DS division polygons are unavailable
      });

    fetch('/data/sri-lanka-marine-limits.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MarineLimitsGeoJson | null) => {
        if (active && data && Array.isArray(data.features)) {
          setMarineLimits(data);
        }
      })
      .catch(() => {
        // Marine limit overlay optional fallback
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isMapReady) return;
    applyBasemapLayer(basemap);
  }, [isMapReady, basemap, applyBasemapLayer]);

  useEffect(() => {
    if (!isMapReady) return;
    renderMapOverlays();
  }, [
    isMapReady,
    renderMapOverlays,
    districtInsights,
    dsAlertLookup,
    selectedDistrict,
    districtBoundaries,
    dsBoundaries,
    marineLimits,
    boundaryMode,
    showMarineLimits,
  ]);

  const handleResetView = () => {
    setSelectedFeatureInfo(null);
    setSelectedFeatureUrl(null);
    setPlaceQuery('');
    onSelectDistrict(null);
    const map = mapInstanceRef.current;
    if (map) {
      map.invalidateSize({ animate: false });
      map.fitBounds(SRI_LANKA_BOUNDS, { padding: [14, 14] });
    }
  };

  const handleSelectSearchPlace = (item: SearchPlaceItem) => {
    setPlaceQuery(item.label);
    setSearchFocused(false);
    setSelectedFeatureInfo(`${item.label} (${item.sublabel})`);
    setSelectedFeatureUrl(
      item.district ? insightsRef.current.get(item.district as SriLankaDistrict)?.topSourceUrl ?? null : null
    );
    if (item.district) {
      onSelectDistrict(item.district);
    }
    const map = mapInstanceRef.current;
    if (map && item.coords) {
      map.setView(item.coords, item.zoom ?? 10, { animate: true });
    } else if (map && item.district) {
      const c = DISTRICT_CENTROID_LOOKUP.get(item.district);
      if (c) map.setView(c, 9, { animate: true });
    }
  };

  const activeFocusDistrict: SriLankaDistrict | null =
    hoveredDistrict ?? (selectedDistrict as SriLankaDistrict | null);
  const focusedInsight = activeFocusDistrict
    ? districtInsights.get(activeFocusDistrict) ?? null
    : null;

  const isCommand = layoutVariant === 'command';

  return (
    <section
      id="map-section"
      aria-label="Interactive Sri Lanka Situation Map"
      className={
        isCommand
          ? 'bg-[#111B2B] border border-[#23334B] rounded-xl p-2 flex flex-col lg:h-full'
          : 'bg-[#081322] border border-[#152842] rounded-xl p-3 sm:p-4 flex flex-col gap-3 lg:h-full'
      }
    >
      {/* Top Toolbar (Default Mode Only) */}
      {!isCommand && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-100 tracking-tight">
                Live Situation Map
              </h2>
              <p className="text-[11px] text-slate-400">
                {boundaryMode === 'ds' && dsBoundaries
                  ? `${dsBoundaries.features.length} DS Offices · 25 Districts`
                  : '25 verified district pins & boundaries'}
                {showMarineLimits && marineLimits
                  ? ` · ${marineLimits.features.length} Coastal Marine Limits (12 NM)`
                  : ''}
              </p>
            </div>
            {selectedDistrict && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFeatureInfo(null);
                  setSelectedFeatureUrl(null);
                  onSelectDistrict(null);
                }}
                className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{selectedDistrict}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            <div
              role="group"
              aria-label="Map hazard layer filter"
              className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg"
            >
              <Layers className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5 shrink-0" aria-hidden="true" />
              {LAYER_OPTIONS.map((layer) => {
                const isActive = activeLayer === layer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onChangeLayer(layer.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                    }`}
                  >
                    {layer.label}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Administrative division boundary mode"
              className="flex items-center gap-0.5 p-1 bg-slate-950 border border-slate-800 rounded-lg shrink-0"
            >
              <button
                type="button"
                onClick={() => setBoundaryMode('ds')}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  boundaryMode === 'ds'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                DS Offices
              </button>
              <button
                type="button"
                onClick={() => setBoundaryMode('districts')}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  boundaryMode === 'districts'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                Districts
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowMarineLimits((prev) => !prev)}
              aria-pressed={showMarineLimits}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showMarineLimits
                  ? 'bg-cyan-500/15 text-cyan-200 border-cyan-500/45'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <Anchor className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
              <span>12 NM Marine</span>
            </button>

            {selectedDistrict && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFeatureInfo(null);
                  setSelectedFeatureUrl(null);
                  onSelectDistrict(null);
                }}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear {selectedDistrict}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Map Canvas Stage */}
      <div
        className={`relative flex-1 flex flex-col bg-[#0B121D] border border-[#23334B] rounded-lg overflow-hidden ${
          isCommand ? 'min-h-[480px] lg:min-h-[540px]' : 'min-h-[460px] lg:min-h-[540px]'
        }`}
      >
        {/* Command Mode Floating Layers Panel (Left side beside zoom controls) */}
        {isCommand && !mapError && (
          <div className="absolute left-14 top-3 z-[450] w-44 rounded-lg border border-[#2A3B54] bg-[#111B2B]/92 p-2 shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200 px-1.5 pb-1.5 border-b border-[#23334B]">
              <Layers className="w-3 h-3 text-sky-400" aria-hidden="true" />
              <span>Layers</span>
            </div>
            <div role="group" aria-label="Map hazard layers" className="mt-1.5 flex flex-col gap-1">
              {LAYER_OPTIONS.map((layer) => {
                const isActive = activeLayer === layer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => onChangeLayer(layer.id)}
                    className={`w-full text-left px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0EA5E9]/25 text-sky-200 border border-[#38BDF8]/50'
                        : 'text-slate-300 hover:bg-[#1A283E] hover:text-white border border-transparent'
                    }`}
                  >
                    {layer.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 pt-2 border-t border-[#23334B] space-y-1.5">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                <MapIcon className="w-3 h-3 text-sky-400" aria-hidden="true" />
                <span>Divisions</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setBoundaryMode('ds')}
                  className={`px-1.5 py-1 rounded text-[10.5px] font-medium transition-colors cursor-pointer ${
                    boundaryMode === 'ds'
                      ? 'bg-[#0EA5E9]/25 text-sky-200 border border-[#38BDF8]/50'
                      : 'text-slate-300 hover:bg-[#1A283E] border border-[#23334B]'
                  }`}
                >
                  DS Offices
                </button>
                <button
                  type="button"
                  onClick={() => setBoundaryMode('districts')}
                  className={`px-1.5 py-1 rounded text-[10.5px] font-medium transition-colors cursor-pointer ${
                    boundaryMode === 'districts'
                      ? 'bg-[#0EA5E9]/25 text-sky-200 border border-[#38BDF8]/50'
                      : 'text-slate-300 hover:bg-[#1A283E] border border-[#23334B]'
                  }`}
                >
                  Districts
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowMarineLimits((prev) => !prev)}
                aria-pressed={showMarineLimits}
                className={`w-full flex items-center justify-between px-2 py-1 rounded text-[10.5px] font-medium transition-colors cursor-pointer border ${
                  showMarineLimits
                    ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                    : 'text-slate-400 hover:bg-[#1A283E] hover:text-slate-200 border-[#23334B]'
                }`}
              >
                <span className="inline-flex items-center gap-1">
                  <Anchor className="w-3 h-3 text-cyan-400" aria-hidden="true" />
                  <span>Marine Limits</span>
                </span>
                <span className="font-mono text-[9.5px]">{showMarineLimits ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Floating Place Search Overlay */}
        {!mapError && (
          <div
            className={
              isCommand
                ? 'hidden sm:block absolute right-3 top-12 z-[450] w-52'
                : 'absolute left-14 right-3 top-3 z-[450] 2xl:right-auto 2xl:w-64'
            }
          >
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={placeQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => {
                  setPlaceQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search DS office, district, river..."
                className="h-8 w-full rounded-lg border border-[#2A3B54] bg-[#0B121D]/92 pl-8 pr-3 text-xs text-slate-100 shadow-lg backdrop-blur-md placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
              {searchFocused && searchResults.length > 0 && (
                <ul className="absolute left-0 right-0 top-9 max-h-56 overflow-y-auto rounded-lg border border-[#2A3B54] bg-[#111B2B]/98 p-1 shadow-2xl backdrop-blur-md">
                  {searchResults.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectSearchPlace(item);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs text-slate-200 hover:bg-[#1A283E] cursor-pointer"
                      >
                        <span className="font-medium text-slate-100 truncate">{item.label}</span>
                        <span className="font-mono text-[10.5px] text-slate-400 shrink-0">
                          {item.sublabel}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Map Overlay Controls: Esri Basemap Switcher + Reset Bounds */}
        {!mapError && (
          <div
            className={`absolute right-3 z-[450] flex items-center gap-1.5 ${
              isCommand ? 'top-3' : 'top-14 2xl:top-3'
            }`}
          >
            <div className="inline-flex items-center bg-[#0B121D]/92 border border-[#2A3B54] rounded-md p-0.5 text-[11px] backdrop-blur-md">
              <button
                type="button"
                onClick={() => setBasemap('esri-dark')}
                className={`px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                  basemap === 'esri-dark'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Esri Dark
              </button>
              <button
                type="button"
                onClick={() => setBasemap('esri-imagery')}
                className={`px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                  basemap === 'esri-imagery'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Satellite
              </button>
              <button
                type="button"
                onClick={() => setBasemap('esri-topo')}
                className={`px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                  basemap === 'esri-topo'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Topo
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0B121D]/92 border border-[#2A3B54] rounded-md hover:border-sky-500 hover:text-sky-300 transition-colors shadow-sm backdrop-blur-md cursor-pointer"
              title="Reset view to all of Sri Lanka"
            >
              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Reset</span>
            </button>
          </div>
        )}

        {/* Map Element */}
        {mapError ? (
          <div className="w-full flex-1 min-h-[420px] flex flex-col items-center justify-center p-6 text-center gap-2">
            <AlertTriangle className="w-6 h-6 text-amber-400" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-200">Map failed to load</p>
            <p className="text-xs text-slate-400 max-w-sm">{mapError}</p>
          </div>
        ) : (
          <div
            ref={mapContainerRef}
            className="lankawatch-leaflet w-full flex-1 min-h-[420px] z-0"
            aria-label="Interactive Esri Leaflet map of Sri Lanka hazard zones and river gauging stations"
          />
        )}

        {/* Floating Severity Legend */}
        {!mapError && (
          <div
            className={
              isCommand
                ? 'pointer-events-none absolute bottom-12 left-3 z-[450] flex flex-col gap-1 rounded-lg border border-[#2A3B54] bg-[#111B2B]/92 px-3 py-2 text-[11px] text-slate-200 shadow-lg backdrop-blur-md'
                : 'pointer-events-none absolute bottom-12 left-3 z-[450] flex flex-wrap items-center gap-2.5 rounded-lg border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-[11px] text-slate-200 backdrop-blur-md'
            }
          >
            {isCommand && (
              <div className="text-[11px] font-semibold text-slate-100 pb-0.5">Legend</div>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500 shrink-0" aria-hidden="true" />
              <span>{isCommand ? 'Red = High / Evacuation' : 'Red / High'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-orange-500 shrink-0" aria-hidden="true" />
              <span>{isCommand ? 'Orange = Alert' : 'Amber / Level 2'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 shrink-0" aria-hidden="true" />
              <span>{isCommand ? 'Yellow = Warning' : 'Yellow / Advisory'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
              <span>{isCommand ? 'Green = Normal' : 'Normal Gauge'}</span>
            </span>
            {boundaryMode === 'ds' && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-3 rounded-[2px] border border-slate-400 bg-slate-800/70 shrink-0"
                  aria-hidden="true"
                />
                <span>{isCommand ? 'DS Offices (330)' : 'DS Divisions (330)'}</span>
              </span>
            )}
            {showMarineLimits && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-0.5 w-3 border-t-2 border-dashed border-cyan-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="text-cyan-200">
                  {isCommand ? 'Marine Limit (12 NM)' : '12 NM Marine Limit'}
                </span>
              </span>
            )}
          </div>
        )}

        {/* Bottom Map Hint & Live District Inspection Bar */}
        <div
          aria-live="polite"
          className="shrink-0 w-full px-3.5 py-2.5 bg-slate-950 border-t border-slate-800/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
        >
          {focusedInsight ? (
            <>
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="font-semibold text-slate-100">
                  {focusedInsight.district} District
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border ${SEVERITY_COLORS[focusedInsight.severity].badgeBg} ${SEVERITY_COLORS[focusedInsight.severity].badgeText}`}
                >
                  {focusedInsight.severity === 'severe' ||
                  focusedInsight.severity === 'warning' ? (
                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                  ) : focusedInsight.severity === 'normal' ? (
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{SEVERITY_COLORS[focusedInsight.severity].label}</span>
                </span>
                {selectedFeatureInfo && (
                  <span className="text-slate-400 truncate max-w-[260px]">
                    · {selectedFeatureInfo}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 text-slate-300 font-mono tabular-nums shrink-0 flex-wrap">
                <span>{focusedInsight.advisoryCount} advisories</span>
                {focusedInsight.highestGaugeStatus && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-300">
                      <Droplets className="w-3 h-3" aria-hidden="true" />
                      {focusedInsight.highestGaugeStatus}
                    </span>
                  </>
                )}
                {(selectedFeatureUrl || focusedInsight.topSourceUrl) && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <a
                      href={sanitizeExternalUrl(
                        selectedFeatureUrl ?? focusedInsight.topSourceUrl,
                        AGENCY_METADATA.dmc.directReportsUrl
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-sans font-medium text-sky-400 hover:text-sky-300"
                    >
                      <span>
                        {
                          describeOfficialLink(
                            sanitizeExternalUrl(
                              selectedFeatureUrl ?? focusedInsight.topSourceUrl,
                              AGENCY_METADATA.dmc.directReportsUrl
                            )
                          ).label
                        }
                      </span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <span className="font-mono text-[11px] text-slate-400 truncate">
                {selectedFeatureInfo ??
                  'Click any DS office, district pin, marine limit, or river gauge.'}
              </span>
              {selectedFeatureUrl ? (
                <a
                  href={selectedFeatureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300 shrink-0"
                >
                  <span>{describeOfficialLink(selectedFeatureUrl).label}</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              ) : (
                <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                  {boundaryMode === 'ds'
                    ? `${dsBoundaries?.features.length ?? 330} DS Offices`
                    : '25 Districts'}
                  {showMarineLimits
                    ? ` · ${marineLimits?.features.length ?? 9} Marine Limits (12 NM)`
                    : ''}
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
