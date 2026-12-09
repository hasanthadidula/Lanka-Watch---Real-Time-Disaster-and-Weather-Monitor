'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as LeafletNS from 'leaflet';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  ExternalLink,
  Layers,
  LocateFixed,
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

interface DistrictGeoDefinition {
  name: SriLankaDistrict;
  centroid: [number, number];
  coordinates: [number, number][];
}

const SRI_LANKA_BOUNDS: [[number, number], [number, number]] = [
  [5.8, 79.35],
  [9.95, 82.05],
];

const ADMIN_Z_ORDER: Record<string, number> = {
  province: 0,
  marine_zone: 1,
  district: 2,
  river_basin: 3,
  ds_division: 4,
};

const DISTRICT_GEO_DEFINITIONS: DistrictGeoDefinition[] = [
  {
    name: 'Jaffna',
    centroid: [9.66, 80.06],
    coordinates: [
      [79.82, 9.68],
      [80.02, 9.82],
      [80.24, 9.83],
      [80.32, 9.66],
      [80.2, 9.52],
      [80.04, 9.48],
      [79.88, 9.54],
      [79.82, 9.68],
    ],
  },
  {
    name: 'Kilinochchi',
    centroid: [9.38, 80.22],
    coordinates: [
      [79.88, 9.54],
      [80.04, 9.48],
      [80.2, 9.52],
      [80.42, 9.48],
      [80.52, 9.26],
      [80.26, 9.2],
      [79.96, 9.28],
      [79.92, 9.42],
      [79.88, 9.54],
    ],
  },
  {
    name: 'Mullaitivu',
    centroid: [9.18, 80.56],
    coordinates: [
      [80.42, 9.48],
      [80.66, 9.32],
      [80.84, 9.04],
      [80.72, 8.94],
      [80.42, 8.94],
      [80.32, 9.1],
      [80.26, 9.2],
      [80.52, 9.26],
      [80.42, 9.48],
    ],
  },
  {
    name: 'Mannar',
    centroid: [8.92, 80.04],
    coordinates: [
      [79.96, 9.28],
      [80.26, 9.2],
      [80.32, 9.1],
      [80.22, 8.76],
      [79.94, 8.58],
      [79.8, 8.82],
      [79.78, 9.08],
      [79.96, 9.28],
    ],
  },
  {
    name: 'Vavuniya',
    centroid: [8.85, 80.46],
    coordinates: [
      [80.26, 9.2],
      [80.32, 9.1],
      [80.42, 8.94],
      [80.72, 8.94],
      [80.62, 8.74],
      [80.4, 8.62],
      [80.22, 8.76],
      [80.26, 9.2],
    ],
  },
  {
    name: 'Trincomalee',
    centroid: [8.6, 81.04],
    coordinates: [
      [80.72, 8.94],
      [80.84, 9.04],
      [81.14, 8.72],
      [81.4, 8.42],
      [81.24, 8.22],
      [80.96, 8.34],
      [80.62, 8.74],
      [80.72, 8.94],
    ],
  },
  {
    name: 'Anuradhapura',
    centroid: [8.32, 80.42],
    coordinates: [
      [79.94, 8.58],
      [80.22, 8.76],
      [80.4, 8.62],
      [80.62, 8.74],
      [80.96, 8.34],
      [80.82, 8.0],
      [80.44, 7.92],
      [80.08, 8.1],
      [79.94, 8.36],
      [79.94, 8.58],
    ],
  },
  {
    name: 'Puttalam',
    centroid: [8.04, 79.86],
    coordinates: [
      [79.8, 8.82],
      [79.94, 8.58],
      [79.94, 8.36],
      [80.08, 8.1],
      [80.02, 7.56],
      [79.84, 7.28],
      [79.72, 7.66],
      [79.68, 8.24],
      [79.8, 8.82],
    ],
  },
  {
    name: 'Polonnaruwa',
    centroid: [8.0, 81.04],
    coordinates: [
      [80.96, 8.34],
      [81.24, 8.22],
      [81.32, 7.96],
      [81.16, 7.76],
      [80.84, 7.78],
      [80.82, 8.0],
      [80.96, 8.34],
    ],
  },
  {
    name: 'Kurunegala',
    centroid: [7.66, 80.28],
    coordinates: [
      [80.08, 8.1],
      [80.44, 7.92],
      [80.58, 7.66],
      [80.46, 7.36],
      [80.14, 7.3],
      [79.98, 7.46],
      [80.02, 7.56],
      [80.08, 8.1],
    ],
  },
  {
    name: 'Matale',
    centroid: [7.68, 80.66],
    coordinates: [
      [80.44, 7.92],
      [80.82, 8.0],
      [80.84, 7.78],
      [80.86, 7.54],
      [80.58, 7.42],
      [80.58, 7.66],
      [80.44, 7.92],
    ],
  },
  {
    name: 'Batticaloa',
    centroid: [7.8, 81.46],
    coordinates: [
      [81.24, 8.22],
      [81.4, 8.42],
      [81.68, 7.96],
      [81.76, 7.54],
      [81.56, 7.38],
      [81.3, 7.64],
      [81.16, 7.76],
      [81.32, 7.96],
      [81.24, 8.22],
    ],
  },
  {
    name: 'Ampara',
    centroid: [7.14, 81.54],
    coordinates: [
      [81.16, 7.76],
      [81.3, 7.64],
      [81.56, 7.38],
      [81.76, 7.54],
      [81.88, 7.06],
      [81.72, 6.54],
      [81.44, 6.52],
      [81.26, 6.96],
      [81.1, 7.36],
      [81.16, 7.76],
    ],
  },
  {
    name: 'Gampaha',
    centroid: [7.18, 80.02],
    coordinates: [
      [79.84, 7.28],
      [80.02, 7.56],
      [79.98, 7.46],
      [80.14, 7.3],
      [80.22, 6.98],
      [79.88, 6.96],
      [79.82, 7.12],
      [79.84, 7.28],
    ],
  },
  {
    name: 'Kegalle',
    centroid: [7.12, 80.34],
    coordinates: [
      [80.14, 7.3],
      [80.46, 7.36],
      [80.52, 7.04],
      [80.36, 6.84],
      [80.22, 6.98],
      [80.14, 7.3],
    ],
  },
  {
    name: 'Kandy',
    centroid: [7.28, 80.68],
    coordinates: [
      [80.58, 7.66],
      [80.58, 7.42],
      [80.86, 7.54],
      [80.94, 7.26],
      [80.78, 7.04],
      [80.52, 7.04],
      [80.46, 7.36],
      [80.58, 7.66],
    ],
  },
  {
    name: 'Colombo',
    centroid: [6.88, 80.02],
    coordinates: [
      [79.88, 6.96],
      [80.22, 6.98],
      [80.22, 6.8],
      [80.08, 6.72],
      [79.84, 6.76],
      [79.88, 6.96],
    ],
  },
  {
    name: 'Nuwara Eliya',
    centroid: [6.96, 80.68],
    coordinates: [
      [80.52, 7.04],
      [80.78, 7.04],
      [80.94, 7.26],
      [80.92, 6.82],
      [80.72, 6.74],
      [80.48, 6.78],
      [80.36, 6.84],
      [80.52, 7.04],
    ],
  },
  {
    name: 'Badulla',
    centroid: [7.26, 81.02],
    coordinates: [
      [80.86, 7.54],
      [80.84, 7.78],
      [81.16, 7.76],
      [81.1, 7.36],
      [81.08, 6.86],
      [80.92, 6.82],
      [80.94, 7.26],
      [80.86, 7.54],
    ],
  },
  {
    name: 'Kalutara',
    centroid: [6.58, 80.1],
    coordinates: [
      [79.84, 6.76],
      [80.08, 6.72],
      [80.22, 6.8],
      [80.34, 6.56],
      [80.2, 6.38],
      [79.96, 6.46],
      [79.84, 6.76],
    ],
  },
  {
    name: 'Ratnapura',
    centroid: [6.62, 80.48],
    coordinates: [
      [80.22, 6.98],
      [80.36, 6.84],
      [80.48, 6.78],
      [80.72, 6.74],
      [80.86, 6.54],
      [80.74, 6.28],
      [80.42, 6.28],
      [80.34, 6.56],
      [80.22, 6.8],
      [80.08, 6.72],
      [80.22, 6.98],
    ],
  },
  {
    name: 'Monaragala',
    centroid: [6.8, 81.14],
    coordinates: [
      [80.92, 6.82],
      [81.08, 6.86],
      [81.1, 7.36],
      [81.26, 6.96],
      [81.44, 6.52],
      [81.22, 6.36],
      [80.86, 6.54],
      [80.72, 6.74],
      [80.92, 6.82],
    ],
  },
  {
    name: 'Galle',
    centroid: [6.22, 80.22],
    coordinates: [
      [79.96, 6.46],
      [80.2, 6.38],
      [80.34, 6.56],
      [80.42, 6.28],
      [80.36, 5.98],
      [80.12, 6.08],
      [79.96, 6.46],
    ],
  },
  {
    name: 'Matara',
    centroid: [6.1, 80.56],
    coordinates: [
      [80.42, 6.28],
      [80.74, 6.28],
      [80.76, 5.98],
      [80.56, 5.92],
      [80.36, 5.98],
      [80.42, 6.28],
    ],
  },
  {
    name: 'Hambantota',
    centroid: [6.24, 81.08],
    coordinates: [
      [80.74, 6.28],
      [80.86, 6.54],
      [81.22, 6.36],
      [81.44, 6.52],
      [81.3, 6.2],
      [81.04, 6.06],
      [80.76, 5.98],
      [80.74, 6.28],
    ],
  },
];

const DISTRICT_CENTROID_LOOKUP = new Map<string, [number, number]>(
  DISTRICT_GEO_DEFINITIONS.map((d) => [d.name, d.centroid])
);

const STATION_COORDS: Record<string, [number, number]> = {
  'Nagalagam Street': [6.9569, 79.8781],
  Hanwella: [6.9097, 80.0842],
  Ratnapura: [6.6828, 80.4036],
  Putupaula: [6.592, 80.068],
  Glencourse: [6.976, 80.184],
  Baddegama: [6.185, 80.193],
  Dunamale: [7.129, 80.084],
  Panadugama: [6.084, 80.506],
  Moragaswewa: [7.651, 80.264],
  Peradeniya: [7.269, 80.595],
  Manampitiya: [7.915, 81.087],
  Moraketiya: [6.284, 80.868],
  Thanthirimale: [8.579, 80.285],
};

const LAYER_OPTIONS: { id: MapLayerFilter; label: string }[] = [
  { id: 'all', label: 'All Layers' },
  { id: 'nbro', label: 'NBRO Landslides' },
  { id: 'flood', label: 'Flood & Rivers' },
  { id: 'weather', label: 'Weather' },
];

type BasemapStyle = 'esri-dark' | 'esri-imagery' | 'esri-topo';
type DistrictStatusLevel = AdvisorySeverity | 'none';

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
  const [placeQuery, setPlaceQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const mapInstanceRef = useRef<LeafletNS.Map | null>(null);
  const tileLayerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const baseDistrictLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const geoHazardLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
  const highlightLayerRef = useRef<LeafletNS.GeoJSON | null>(null);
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
        });
      }
    }

    for (const f of geoFeatures) {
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
      if (items.length >= 8) break;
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
      });
    }

    return items.slice(0, 8);
  }, [placeQuery, geoFeatures, riverGauges]);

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

    // 1. Base 25-District interactive layer (always available for district clicking & fallback shading)
    if (baseDistrictLayerRef.current) {
      baseDistrictLayerRef.current.remove();
      baseDistrictLayerRef.current = null;
    }

    const filteredGeoFeatures = geoFeatures.filter((f) => matchesHazardLayer(f, activeLayer));
    const hasHighResGeo = filteredGeoFeatures.length > 0;

    const districtFeatureCollection: GeoJSON.FeatureCollection<
      GeoJSON.Polygon,
      { name: SriLankaDistrict }
    > = {
      type: 'FeatureCollection',
      features: DISTRICT_GEO_DEFINITIONS.map((def) => ({
        type: 'Feature',
        properties: { name: def.name },
        geometry: {
          type: 'Polygon',
          coordinates: [def.coordinates],
        },
      })),
    };

    const baseLayer = L.geoJSON(districtFeatureCollection, {
      style: (feature) => {
        const distName = feature?.properties?.name as SriLankaDistrict | undefined;
        const insight = distName ? insightsRef.current.get(distName) : undefined;
        const severity: DistrictStatusLevel = insight?.severity ?? 'none';
        const palette = SEVERITY_COLORS[severity];
        const isSelected = Boolean(distName && selectedDistrictRef.current === distName);

        return {
          fillColor: palette.fillColor,
          fillOpacity: hasHighResGeo
            ? isSelected
              ? 0.16
              : 0.05
            : isSelected
              ? palette.hoverOpacity
              : palette.fillOpacity,
          color: isSelected ? '#38bdf8' : hasHighResGeo ? '#334155' : palette.stroke,
          weight: isSelected ? 2.4 : hasHighResGeo ? 0.9 : 1.3,
          opacity: hasHighResGeo ? 0.65 : 0.95,
        };
      },
      onEachFeature: (feature, layer) => {
        const distName = feature.properties.name as SriLankaDistrict;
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

    // 3. Sky-blue Highlight Layer for selected district
    if (highlightLayerRef.current) {
      highlightLayerRef.current.remove();
      highlightLayerRef.current = null;
    }

    if (selectedDistrictRef.current) {
      const def = DISTRICT_GEO_DEFINITIONS.find((d) => d.name === selectedDistrictRef.current);
      if (def) {
        const highlightCollection: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'Polygon',
                coordinates: [def.coordinates],
              },
            },
          ],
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

    // 4. River Gauge Markers on top (markerPane zIndex 600)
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
          radius: gauge.alert_status === 'Major Flood' ? 7 : 5.5,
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
  }, [activeLayer, geoFeatures, riverGauges]);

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

        // Dedicated non-blocking labels pane above polygons (mirrors weather-api-nine-rho.vercel.app)
        const labelsPane = map.createPane('labels');
        labelsPane.style.zIndex = '450';
        labelsPane.style.pointerEvents = 'none';

        map.fitBounds(SRI_LANKA_BOUNDS, { padding: [16, 16] });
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
            map.fitBounds(SRI_LANKA_BOUNDS, { padding: [16, 16] });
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
    if (!isMapReady) return;
    applyBasemapLayer(basemap);
  }, [isMapReady, basemap, applyBasemapLayer]);

  useEffect(() => {
    if (!isMapReady) return;
    renderMapOverlays();
  }, [isMapReady, renderMapOverlays, districtInsights, selectedDistrict]);

  const handleResetView = () => {
    setSelectedFeatureInfo(null);
    setSelectedFeatureUrl(null);
    setPlaceQuery('');
    onSelectDistrict(null);
    const map = mapInstanceRef.current;
    if (map) {
      map.invalidateSize({ animate: false });
      map.fitBounds(SRI_LANKA_BOUNDS, { padding: [16, 16] });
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
      map.setView(item.coords, 10, { animate: true });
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
                {geoFeatures.length > 0
                  ? `${geoFeatures.length} active spatial hazard polygons · 25 districts`
                  : '25 districts · Esri ArcGIS basemap'}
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
          <div className="absolute left-14 top-3 z-[450] w-36 rounded-lg border border-[#2A3B54] bg-[#111B2B]/92 p-2 shadow-xl backdrop-blur-md">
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
                placeholder="Search map place, river..."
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
                  'Click any district polygon, hazard zone, or river gauge pin to filter alerts.'}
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
                  25 Districts
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
