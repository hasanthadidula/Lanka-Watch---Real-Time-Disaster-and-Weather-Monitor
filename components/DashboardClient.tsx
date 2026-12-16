'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Building2,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  ExternalLink,
  Flame,
  Home,
  MapPin,
  Mountain,
  PhoneCall,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Users,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import AdvisoriesFeed, { type SeverityFilterOption } from '@/components/AdvisoriesFeed';
import RiverGaugesPanel from '@/components/RiverGaugesPanel';
import SriLankaAlertMap from '@/components/SriLankaAlertMap';
import {
  isSupabaseConfigured,
  MOCK_ADVISORIES,
  MOCK_RIVER_GAUGES,
  supabase,
} from '@/lib/supabase';
import type { WeatherDashboardData } from '@/lib/weather';
import {
  AGENCY_METADATA,
  RIVER_STATUS_RANK,
  sanitizeExternalUrl,
  SEVERITY_RANK,
  type Advisory,
  type AdvisorySeverity,
  type AdvisorySource,
  type GeoHazardFeature,
  type MapLayerFilter,
  type RiverGauge,
} from '@/types/disaster';

type ConnectionMode = 'connecting' | 'live' | 'official' | 'demo';

interface DmcDistrictImpact {
  affectedFamilies: number;
  affectedPersons: number;
  safetyCenters: number;
  damagedHouses: number;
}

interface DmcImpactMetrics extends DmcDistrictImpact {
  byDistrict?: Record<string, DmcDistrictImpact>;
  sourceUrl?: string | null;
  reportedAt?: string | null;
}

interface LiveFeedsApiResponse {
  advisories: Advisory[];
  riverGauges: RiverGauge[];
  geoFeatures?: GeoHazardFeature[];
  sourceStatus?: Record<AdvisorySource, boolean>;
  dmcMetrics?: DmcImpactMetrics;
  fetchedAt?: string;
}

function isWeatherForecastAlert(adv: Advisory): boolean {
  if (adv.id === 'meteo-daily-forecast') return true;
  if (adv.external_key?.startsWith('meteo-forecast-')) return true;
  const lowerTitle = adv.title.toLowerCase();
  return (
    lowerTitle.includes('weather forecast') ||
    lowerTitle.includes('daily weather forecast') ||
    lowerTitle.includes('weather outlook')
  );
}

function formatIstDateTime(date: Date): string {
  const d = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Colombo',
  })
    .format(date)
    .toUpperCase();
  const t = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Colombo',
  }).format(date);
  return `${d} ${t} IST`;
}

function formatAlertClock(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '--:--';
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Colombo',
  }).format(dt);
}

function agencyBadgeStyle(source: AdvisorySource): { label: string; cls: string } {
  switch (source) {
    case 'dmc':
      return { label: 'DMC', cls: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
    case 'nbro':
      return { label: 'NBRO', cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40' };
    case 'irrigation':
      return { label: 'IRRIGATION', cls: 'bg-red-500/20 text-red-300 border-red-500/40' };
    case 'meteo':
      return { label: 'MET DEPT', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
}

function timelineColor(severity: AdvisorySeverity): { dot: string; border: string } {
  switch (severity) {
    case 'severe':
      return { dot: 'bg-red-500 ring-red-500/30', border: 'border-l-red-500' };
    case 'warning':
      return { dot: 'bg-orange-500 ring-orange-500/30', border: 'border-l-orange-500' };
    case 'watch':
      return { dot: 'bg-amber-400 ring-amber-400/30', border: 'border-l-amber-400' };
    case 'advisory':
      return { dot: 'bg-sky-400 ring-sky-400/30', border: 'border-l-sky-400' };
    default:
      return { dot: 'bg-emerald-400 ring-emerald-400/30', border: 'border-l-emerald-400' };
  }
}

interface DashboardClientProps {
  onGoLanding?: () => void;
  onGoWeather?: () => void;
  initialDistrict?: string | null;
}

export default function DashboardClient({
  onGoLanding,
  onGoWeather,
  initialDistrict = null,
}: DashboardClientProps) {
  const [advisories, setAdvisories] = useState<Advisory[]>([]);
  const [riverGauges, setRiverGauges] = useState<RiverGauge[]>([]);
  const [geoFeatures, setGeoFeatures] = useState<GeoHazardFeature[]>([]);
  const [sourceStatus, setSourceStatus] = useState<Record<AdvisorySource, boolean>>({
    meteo: true,
    dmc: true,
    irrigation: true,
    nbro: true,
  });
  const [dmcMetrics, setDmcMetrics] = useState<DmcImpactMetrics>({
    affectedFamilies: 0,
    affectedPersons: 0,
    safetyCenters: 0,
    damagedHouses: 0,
    byDistrict: {},
    sourceUrl: null,
    reportedAt: null,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('connecting');
  const [lastUpdated, setLastUpdated] = useState<Date>(() => new Date());

  // Weather telemetry state (real Open-Meteo for selectedDistrict or Colombo)
  const [weatherData, setWeatherData] = useState<WeatherDashboardData | null>(null);

  // Shared cross-filter & UI state
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(initialDistrict);
  const [selectedAgency, setSelectedAgency] = useState<AdvisorySource | 'all'>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<SeverityFilterOption>('all');
  const [mapLayer, setMapLayer] = useState<MapLayerFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    if (initialDistrict !== undefined) {
      setSelectedDistrict(initialDistrict);
    }
  }, [initialDistrict]);

  // Fetch live Open-Meteo data for active district (or Colombo baseline)
  useEffect(() => {
    let active = true;
    const cityQuery = encodeURIComponent(selectedDistrict ?? 'Colombo');
    fetch(`/api/weather?city=${cityQuery}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WeatherDashboardData | null) => {
        if (active && data) setWeatherData(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [selectedDistrict]);

  const [newAdvisoryIds, setNewAdvisoryIds] = useState<Set<string>>(() => new Set());
  const [updatedGaugeIds, setUpdatedGaugeIds] = useState<Set<string>>(() => new Set());
  const timersRef = useRef<number[]>([]);

  const markAdvisoryNew = useCallback((id: string) => {
    setNewAdvisoryIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    const timer = window.setTimeout(() => {
      setNewAdvisoryIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 30_000);
    timersRef.current.push(timer);
  }, []);

  const markGaugeUpdated = useCallback((id: string) => {
    setUpdatedGaugeIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    const timer = window.setTimeout(() => {
      setUpdatedGaugeIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 30_000);
    timersRef.current.push(timer);
  }, []);

  const fetchOfficialLiveFeeds = useCallback(async (forceRefresh = false): Promise<boolean> => {
    try {
      const res = await fetch(`/api/live-feeds${forceRefresh ? '?refresh=1' : ''}`, {
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const payload = (await res.json()) as LiveFeedsApiResponse;
      if (
        (!payload.advisories || payload.advisories.length === 0) &&
        (!payload.riverGauges || payload.riverGauges.length === 0)
      ) {
        return false;
      }

      setAdvisories((payload.advisories ?? []).filter((a) => !isWeatherForecastAlert(a)));
      setRiverGauges(payload.riverGauges ?? []);
      if (Array.isArray(payload.geoFeatures)) {
        setGeoFeatures(payload.geoFeatures);
      }
      if (payload.sourceStatus) {
        setSourceStatus(payload.sourceStatus);
      }
      if (payload.dmcMetrics) {
        setDmcMetrics(payload.dmcMetrics);
      }
      setLastUpdated(payload.fetchedAt ? new Date(payload.fetchedAt) : new Date());
      setConnectionMode('official');
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function bootstrap() {
      if (isSupabaseConfigured && supabase) {
        setIsLoading(true);
        try {
          const [advRes, gaugeRes] = await Promise.all([
            supabase
              .from('advisories')
              .select('*')
              .order('published_at', { ascending: false })
              .limit(100),
            supabase
              .from('river_gauges')
              .select('*')
              .order('recorded_at', { ascending: false })
              .limit(100),
          ]);

          if (!isMounted) return;

          if (!advRes.error && !gaugeRes.error && (advRes.data?.length || gaugeRes.data?.length)) {
            setAdvisories(
              ((advRes.data ?? []) as Advisory[]).filter((a) => !isWeatherForecastAlert(a))
            );
            setRiverGauges((gaugeRes.data ?? []) as RiverGauge[]);
            setLastUpdated(new Date());
            setIsLoading(false);
            fetch('/api/live-feeds', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .then((payload: LiveFeedsApiResponse | null) => {
                if (!isMounted || !payload) return;
                if (Array.isArray(payload.geoFeatures)) {
                  setGeoFeatures(payload.geoFeatures);
                }
                if (payload.sourceStatus) {
                  setSourceStatus(payload.sourceStatus);
                }
                if (payload.dmcMetrics) {
                  setDmcMetrics(payload.dmcMetrics);
                }
              })
              .catch(() => undefined);
            return;
          }
        } catch {
          // Fall through to live official feeds
        }
      }

      const ok = await fetchOfficialLiveFeeds(false);
      if (!isMounted) return;

      if (!ok) {
        setAdvisories(MOCK_ADVISORIES);
        setRiverGauges(MOCK_RIVER_GAUGES);
        setConnectionMode('demo');
      }
      setIsLoading(false);
    }

    void bootstrap();

    let pollTimer: number | null = null;
    if (!isSupabaseConfigured || !supabase) {
      pollTimer = window.setInterval(() => {
        void fetchOfficialLiveFeeds(false);
      }, 180_000);

      return () => {
        isMounted = false;
        if (pollTimer !== null) window.clearInterval(pollTimer);
        timersRef.current.forEach((id) => window.clearTimeout(id));
        timersRef.current = [];
      };
    }

    const client = supabase;
    const channel = client
      .channel('sri-lanka-disaster-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'advisories' },
        (payload) => {
          const incoming = payload.new as Advisory;
          if (isWeatherForecastAlert(incoming)) return;
          setAdvisories((prev) => {
            const withoutDup = prev.filter((item) => item.id !== incoming.id);
            return [incoming, ...withoutDup].sort(
              (a, b) =>
                new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
            );
          });
          markAdvisoryNew(incoming.id);
          setLastUpdated(new Date());
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'advisories' },
        (payload) => {
          const updated = payload.new as Advisory;
          if (isWeatherForecastAlert(updated)) {
            setAdvisories((prev) => prev.filter((item) => item.id !== updated.id));
            return;
          }
          setAdvisories((prev) => {
            const exists = prev.some((item) => item.id === updated.id);
            const next = exists
              ? prev.map((item) => (item.id === updated.id ? updated : item))
              : [updated, ...prev];
            return next.sort(
              (a, b) =>
                new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
            );
          });
          markAdvisoryNew(updated.id);
          setLastUpdated(new Date());
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'river_gauges' },
        (payload) => {
          const incoming = payload.new as RiverGauge;
          setRiverGauges((prev) => {
            const withoutDup = prev.filter((item) => item.id !== incoming.id);
            return [incoming, ...withoutDup];
          });
          markGaugeUpdated(incoming.id);
          setLastUpdated(new Date());
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'river_gauges' },
        (payload) => {
          const updated = payload.new as RiverGauge;
          setRiverGauges((prev) => {
            const exists = prev.some((item) => item.id === updated.id);
            return exists
              ? prev.map((item) => (item.id === updated.id ? updated : item))
              : [updated, ...prev];
          });
          markGaugeUpdated(updated.id);
          setLastUpdated(new Date());
        }
      )
      .subscribe((status) => {
        if (!isMounted) return;
        if (status === 'SUBSCRIBED') {
          setConnectionMode((prev) => (prev === 'official' || prev === 'demo' ? prev : 'live'));
        }
      });

    return () => {
      isMounted = false;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      void client.removeChannel(channel);
    };
  }, [fetchOfficialLiveFeeds, markAdvisoryNew, markGaugeUpdated]);

  const handleManualRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchOfficialLiveFeeds(true);
    setIsRefreshing(false);
  }, [fetchOfficialLiveFeeds]);

  const handleClearFilters = useCallback(() => {
    setSelectedDistrict(null);
    setSelectedAgency('all');
    setSelectedSeverity('all');
    setMapLayer('all');
    setSearchQuery('');
  }, []);

  // Filtered advisories for right timeline (reacts to search, district & agency)
  const timelineAdvisories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...advisories]
      .filter((adv) => {
        if (selectedDistrict && !adv.districts.includes(selectedDistrict)) return false;
        if (selectedAgency !== 'all' && adv.source !== selectedAgency) return false;
        if (q) {
          const text = `${adv.title} ${adv.summary ?? ''} ${adv.districts.join(' ')} ${
            AGENCY_METADATA[adv.source].shortName
          }`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
        if (sevDiff !== 0) return sevDiff;
        return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
      });
  }, [advisories, searchQuery, selectedAgency, selectedDistrict]);

  const prioritizedGauges = useMemo(() => {
    const base = selectedDistrict
      ? riverGauges.filter((g) => g.district === selectedDistrict)
      : riverGauges;
    return [...base].sort((a, b) => {
      const rankDiff = RIVER_STATUS_RANK[b.alert_status] - RIVER_STATUS_RANK[a.alert_status];
      if (rankDiff !== 0) return rankDiff;
      return (b.water_level_m ?? 0) - (a.water_level_m ?? 0);
    });
  }, [riverGauges, selectedDistrict]);

  const latestIrrigationReportUrl = useMemo(() => {
    const irrPdf = advisories.find(
      (a) => a.source === 'irrigation' && a.source_url && a.source_url.toLowerCase().endsWith('.pdf')
    );
    if (irrPdf?.source_url) return irrPdf.source_url;
    const irrAny = advisories.find((a) => a.source === 'irrigation' && a.source_url);
    return irrAny?.source_url ?? AGENCY_METADATA.irrigation.directReportsUrl;
  }, [advisories]);

  // Multi-hazard Quick Summary Cards (100% derived from live feeds)
  const hazardCards = useMemo(() => {
    const floodAdvisories = advisories.filter((a) => a.source === 'irrigation');
    const nbroAdvisories = advisories.filter((a) => a.source === 'nbro');
    const meteoAdvisories = advisories.filter((a) => a.source === 'meteo');
    const dmcAdvisories = advisories.filter((a) => a.source === 'dmc');

    const elevatedGauges = riverGauges.filter((g) => g.alert_status !== 'Normal');
    const majorFloodCount = riverGauges.filter((g) => g.alert_status === 'Major Flood').length;
    const minorFloodCount = riverGauges.filter((g) => g.alert_status === 'Minor Flood').length;
    const risingBasins = [
      ...new Set(elevatedGauges.map((g) => g.river_basin).filter((b): b is string => Boolean(b))),
    ];

    const floodStatus =
      majorFloodCount > 0
        ? { label: 'HIGH ALERT · MAJOR', color: 'text-red-400' }
        : minorFloodCount > 0 || floodAdvisories.some((a) => a.severity === 'severe')
          ? { label: 'HIGH ALERT', color: 'text-red-400' }
          : elevatedGauges.length > 0 || floodAdvisories.some((a) => a.severity !== 'normal')
            ? { label: 'ADVISORY', color: 'text-amber-300' }
            : { label: 'NORMAL', color: 'text-emerald-400' };

    const nbroSevere = nbroAdvisories.some((a) => a.severity === 'severe');
    const nbroWarn = nbroAdvisories.some((a) => a.severity === 'warning');
    const nbroDistricts = [
      ...new Set(nbroAdvisories.flatMap((a) => a.districts)),
    ];
    const landslideStatus = nbroSevere
      ? { label: 'LEVEL 3 RED', color: 'text-red-400' }
      : nbroWarn
        ? { label: 'LEVEL 2 AMBER', color: 'text-orange-400' }
        : nbroAdvisories.length > 0
          ? { label: 'WATCH / LEVEL 1', color: 'text-amber-300' }
          : { label: 'NORMAL', color: 'text-emerald-400' };

    const meteoTop = [...meteoAdvisories].sort(
      (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]
    )[0];
    const weatherStatus =
      meteoTop?.severity === 'severe'
        ? { label: 'SEVERE WARNING', color: 'text-red-400' }
        : meteoTop?.severity === 'warning'
          ? { label: 'WARNING', color: 'text-orange-400' }
          : meteoTop && meteoTop.severity !== 'normal'
            ? { label: 'WATCH / ADVISORY', color: 'text-amber-300' }
            : { label: 'NORMAL', color: 'text-emerald-400' };

    const dmcTop = [...dmcAdvisories].sort(
      (a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]
    )[0];
    const dmcDistricts = [...new Set(dmcAdvisories.flatMap((a) => a.districts))];
    const dmcStatus =
      dmcTop?.severity === 'severe' || dmcTop?.severity === 'warning'
        ? { label: 'HIGH IMPACT', color: 'text-orange-400' }
        : dmcAdvisories.length > 0
          ? { label: 'MONITORING', color: 'text-amber-300' }
          : { label: 'NORMAL', color: 'text-emerald-400' };

    const maxRainGauge = riverGauges.reduce<RiverGauge | null>((best, g) => {
      if (g.rainfall_mm == null) return best;
      if (!best || (best.rainfall_mm ?? -1) < g.rainfall_mm) return g;
      return best;
    }, null);
    const maxRainMm = maxRainGauge?.rainfall_mm ?? 0;
    const rainStatus =
      maxRainMm >= 100
        ? { label: 'HIGH INTENSITY', color: 'text-red-400' }
        : maxRainMm >= 50
          ? { label: 'MODERATE / WATCH', color: 'text-amber-300' }
          : { label: 'MONITORING', color: 'text-emerald-400' };

    return [
      {
        id: 'flood',
        title: 'Heavy Rainfall / Floods',
        status: floodStatus.label,
        statusColor: floodStatus.color,
        detail:
          risingBasins.length > 0
            ? `${risingBasins.slice(0, 2).join(' & ')} rising`
            : `${riverGauges.length} river stations tracked`,
        iconBg: 'bg-red-500/15 border-red-500/35 text-red-400',
        Icon: Waves,
        active: mapLayer === 'flood' || selectedAgency === 'irrigation',
        onClick: () => {
          setMapLayer((prev) => (prev === 'flood' ? 'all' : 'flood'));
          setSelectedAgency((prev) => (prev === 'irrigation' ? 'all' : 'irrigation'));
        },
      },
      {
        id: 'landslide',
        title: 'Landslides (NBRO)',
        status: landslideStatus.label,
        statusColor: landslideStatus.color,
        detail:
          nbroDistricts.length > 0
            ? nbroDistricts.slice(0, 3).join(', ')
            : 'Slope stability normal',
        iconBg: 'bg-orange-500/15 border-orange-500/35 text-orange-400',
        Icon: Mountain,
        active: mapLayer === 'nbro' || selectedAgency === 'nbro',
        onClick: () => {
          setMapLayer((prev) => (prev === 'nbro' ? 'all' : 'nbro'));
          setSelectedAgency((prev) => (prev === 'nbro' ? 'all' : 'nbro'));
        },
      },
      {
        id: 'weather',
        title: 'Severe Weather / Storms',
        status: weatherStatus.label,
        statusColor: weatherStatus.color,
        detail: meteoTop?.title ?? 'No active Meteo CAP warnings',
        iconBg: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
        Icon: Wind,
        active: mapLayer === 'weather' || selectedAgency === 'meteo',
        onClick: () => {
          setMapLayer((prev) => (prev === 'weather' ? 'all' : 'weather'));
          setSelectedAgency((prev) => (prev === 'meteo' ? 'all' : 'meteo'));
        },
      },
      {
        id: 'dmc',
        title: 'DMC Impact & Relief',
        status:
          dmcMetrics.affectedFamilies > 0
            ? `${dmcMetrics.affectedFamilies.toLocaleString()} FAMILIES`
            : dmcStatus.label,
        statusColor: dmcStatus.color,
        detail:
          dmcMetrics.affectedPersons > 0
            ? `${dmcMetrics.affectedPersons.toLocaleString()} persons · ${dmcDistricts.length || Object.keys(dmcMetrics.byDistrict ?? {}).length} districts`
            : dmcDistricts.length > 0
              ? `${dmcDistricts.slice(0, 3).join(', ')} (${dmcDistricts.length} districts)`
              : 'National sitreps active',
        iconBg: 'bg-sky-500/15 border-sky-500/35 text-sky-400',
        Icon: ShieldAlert,
        active: selectedAgency === 'dmc',
        onClick: () => {
          setMapLayer('all');
          setSelectedAgency((prev) => (prev === 'dmc' ? 'all' : 'dmc'));
        },
      },
      {
        id: 'rainfall',
        title: '24h Gauge Rainfall',
        status: rainStatus.label,
        statusColor: rainStatus.color,
        detail: maxRainGauge
          ? `Peak ${maxRainMm.toFixed(1)} mm at ${maxRainGauge.station_name}`
          : '24h gauge monitoring',
        iconBg: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-400',
        Icon: CloudRain,
        active: false,
        onClick: () => {
          if (maxRainGauge?.district) {
            setSelectedDistrict(maxRainGauge.district);
          } else {
            handleClearFilters();
          }
        },
      },
    ];
  }, [advisories, dmcMetrics, handleClearFilters, mapLayer, riverGauges, selectedAgency]);

  const focusedDmcImpact = useMemo(() => {
    if (selectedDistrict && dmcMetrics.byDistrict && dmcMetrics.byDistrict[selectedDistrict]) {
      return {
        ...dmcMetrics.byDistrict[selectedDistrict],
        scopeLabel: selectedDistrict,
      };
    }
    return {
      affectedFamilies: dmcMetrics.affectedFamilies,
      affectedPersons: dmcMetrics.affectedPersons,
      safetyCenters: dmcMetrics.safetyCenters,
      damagedHouses: dmcMetrics.damagedHouses,
      scopeLabel: selectedDistrict ? `${selectedDistrict} (0 reported)` : 'Islandwide',
    };
  }, [dmcMetrics, selectedDistrict]);

  // National Summary Stats + Bottom 4 Telemetry Metrics
  const stats = useMemo(() => {
    const activeAdvisories = advisories.filter((a) => a.severity !== 'normal').length;
    const severeAlerts = advisories.filter((a) => a.severity === 'severe').length;
    const majorFloodStations = riverGauges.filter(
      (g) => g.alert_status === 'Major Flood'
    ).length;
    const riversAboveAlert = riverGauges.filter((g) => g.alert_status !== 'Normal').length;

    const affectedSet = new Set<string>();
    for (const a of advisories) {
      if (a.severity !== 'normal') {
        for (const d of a.districts) affectedSet.add(d);
      }
    }
    for (const g of riverGauges) {
      if (g.alert_status !== 'Normal' && g.district) affectedSet.add(g.district);
    }

    const rainReadings = riverGauges
      .map((g) => g.rainfall_mm)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    const avgRainMm =
      rainReadings.length > 0
        ? rainReadings.reduce((acc, v) => acc + v, 0) / rainReadings.length
        : 0;
    const peakRainMm = rainReadings.length > 0 ? Math.max(...rainReadings) : 0;

    let riskLabel = 'LOW (Level 1)';
    let riskClass = 'text-emerald-400';
    if (majorFloodStations > 0 || severeAlerts >= 3) {
      riskLabel = 'ELEVATED (Level 3)';
      riskClass = 'text-red-400';
    } else if (severeAlerts > 0 || riversAboveAlert >= 2) {
      riskLabel = 'HIGH (Level 2)';
      riskClass = 'text-orange-400';
    } else if (activeAdvisories > 0 || riversAboveAlert > 0) {
      riskLabel = 'ADVISORY';
      riskClass = 'text-amber-300';
    }

    const activeFeedsOnline = Object.values(sourceStatus).filter(Boolean).length;

    return {
      activeAdvisories,
      riversAboveAlert,
      affectedDistricts: affectedSet.size,
      riskLabel,
      riskClass,
      avgRainMm,
      peakRainMm,
      activeFeedsOnline,
    };
  }, [advisories, riverGauges, sourceStatus]);

  // Mini Sparkline SVG data for bottom 4 telemetry tiles
  const rainSparkline = useMemo(() => {
    const slots = (weatherData?.hourlyTrend ?? weatherData?.hourly ?? []).slice(0, 8);
    if (slots.length === 0) return '';
    const maxVal = Math.max(...slots.map((s) => s.precipChance), 20);
    return slots
      .map((s, i) => {
        const x = (i / Math.max(1, slots.length - 1)) * 120;
        const y = 24 - (s.precipChance / maxVal) * 20;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [weatherData]);

  return (
    <div className="min-h-screen bg-[#0B121D] text-slate-100 flex flex-col">
      {/* TOP COMMAND HEADER */}
      <header className="sticky top-0 z-40 bg-[#0D1624]/95 backdrop-blur-md border-b border-[#23334B] px-4 sm:px-5 py-2.5">
        <div className="max-w-[1680px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          {/* Left: Emblem & Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onGoLanding}
              title="Back to LankaWatch Portal Home"
              className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/35 flex items-center justify-center shrink-0 hover:bg-amber-500/20 transition-colors cursor-pointer"
            >
              <Shield className="w-5 h-5 text-amber-300" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <div className="text-sm sm:text-base lg:text-[17px] font-bold tracking-wide text-white truncate">
                SRI LANKA DISASTER MANAGEMENT MONITOR
              </div>
              <div className="text-[10.5px] font-medium tracking-wider text-slate-400 truncate">
                METEOROLOGY · DMC · IRRIGATION · NBRO MULTI-HAZARD EARLY WARNING
              </div>
            </div>
          </div>

          {/* Center: Live Telemetry Pill & IST Timestamp */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="rounded-lg bg-[#111B2B] border border-[#23334B] px-3 py-1 flex flex-col items-start">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide whitespace-nowrap">
                <span
                  className={`w-2 h-2 rounded-full ${
                    connectionMode === 'demo'
                      ? 'bg-amber-400'
                      : connectionMode === 'connecting'
                        ? 'bg-sky-400'
                        : 'bg-emerald-400'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={
                    connectionMode === 'demo'
                      ? 'text-amber-300'
                      : connectionMode === 'connecting'
                        ? 'text-sky-300'
                        : 'text-emerald-300'
                  }
                >
                  {connectionMode === 'demo'
                    ? 'PREVIEW · DEMO DATA'
                    : connectionMode === 'connecting'
                      ? 'SYNCING OFFICIAL FEEDS'
                      : 'LIVE MONITORING · ACTIVE'}
                </span>
              </div>
              <span className="font-mono tabular-nums text-[10.5px] text-slate-400 whitespace-nowrap">
                {formatIstDateTime(lastUpdated)}
              </span>
            </div>
          </div>

          {/* Right: Search + 117/119 Hotline + Refresh + Weather/Home */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
            <div className="relative w-44 sm:w-52">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search alerts, rivers, or districts"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search district or alert..."
                className="h-9 w-full rounded-lg bg-[#111B2B] border border-[#23334B] pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>

            <a
              href={AGENCY_METADATA.dmc.directReportsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg bg-red-600/90 hover:bg-red-500 text-white text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0"
              title="Disaster Management Centre Emergency Hotline 117 / 119"
            >
              <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
              <span>117 / 119</span>
            </a>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="h-9 inline-flex items-center justify-center px-2.5 rounded-lg bg-[#111B2B] border border-[#23334B] text-slate-200 hover:border-sky-400 hover:text-sky-300 transition-colors cursor-pointer disabled:opacity-60"
              title="Refresh all department feeds"
              aria-label="Refresh all department feeds"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>

            {onGoWeather && (
              <button
                type="button"
                onClick={onGoWeather}
                className="h-9 hidden md:inline-flex items-center gap-1.5 px-3 rounded-lg bg-[#0B2218] border border-[#1B4A35] text-[#32D74B] hover:bg-[#103022] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CloudSun className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Weather</span>
              </button>
            )}

            {onGoLanding && (
              <button
                type="button"
                onClick={onGoLanding}
                className="h-9 hidden sm:inline-flex items-center gap-1.5 px-2.5 rounded-lg bg-[#111B2B] border border-[#23334B] text-slate-300 hover:text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Back to Workspace Selector"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN COMMAND CENTER WORKSPACE */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto p-3.5 sm:p-4 space-y-4">
        {/* Active Filter Banner if user selected a district or agency */}
        {(selectedDistrict || selectedAgency !== 'all' || mapLayer !== 'all') && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-lg bg-[#111B2B] border border-sky-500/35 text-xs">
            <div className="flex items-center gap-2 text-slate-200 flex-wrap">
              <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span>Active focus:</span>
              {selectedDistrict && (
                <span className="font-semibold text-sky-300">{selectedDistrict} District</span>
              )}
              {selectedAgency !== 'all' && (
                <span className="font-semibold text-amber-300">
                  {AGENCY_METADATA[selectedAgency].name}
                </span>
              )}
              {mapLayer !== 'all' && (
                <span className="text-slate-300 capitalize">({mapLayer} layer)</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Filters</span>
            </button>
          </div>
        )}

        {/* 3-COLUMN COMMAND CENTER VIEWPORT */}
        <section
          aria-label="Multi-Hazard Situation Overview"
          className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch"
        >
          {/* LEFT COLUMN (3 cols): Multi-Hazard Quick Summary + Situation Stats */}
          <div className="xl:col-span-3 flex flex-col gap-4">
            {/* Multi-Hazard Quick Summary */}
            <div className="bg-[#111B2B] border border-[#23334B] rounded-xl p-3.5 flex flex-col gap-2.5 flex-1">
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#23334B]">
                <h2 className="text-xs font-bold tracking-wider uppercase text-slate-200">
                  Multi-Hazard Quick Summary
                </h2>
                <span className="text-[10.5px] font-mono text-slate-400">Filter</span>
              </div>

              <div className="flex flex-col gap-2">
                {hazardCards.map((card) => {
                  const Icon = card.Icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={card.onClick}
                      aria-pressed={card.active}
                      className={`w-full text-left rounded-lg border p-2.5 flex items-start gap-3 transition-colors cursor-pointer ${
                        card.active
                          ? 'bg-[#192840] border-sky-400/60'
                          : 'bg-[#152134] border-[#23334B] hover:border-slate-500/60'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${card.iconBg}`}
                      >
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {card.title}
                        </div>
                        <div className={`text-[11px] font-bold tracking-wide mt-0.5 ${card.statusColor}`}>
                          {card.status}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {card.detail}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* National Situation Metrics Panel (bottom-left block) */}
            <div className="bg-[#111B2B] border border-[#23334B] rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#23334B]">
                <span className="text-[11px] font-bold tracking-wider uppercase text-slate-300">
                  DMC Situation Impact · {focusedDmcImpact.scopeLabel}
                </span>
                {dmcMetrics.sourceUrl && (
                  <a
                    href={sanitizeExternalUrl(dmcMetrics.sourceUrl, AGENCY_METADATA.dmc.directReportsUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10.5px] font-medium text-sky-400 hover:text-sky-300"
                  >
                    <span>SitRep PDF</span>
                    <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#1D2C43]">
                <span className="inline-flex items-center gap-2 text-slate-200 font-medium">
                  <Home className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>Affected Families</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-amber-300 text-sm">
                  {focusedDmcImpact.affectedFamilies.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#1D2C43]">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <Users className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  <span>Affected Persons</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {focusedDmcImpact.affectedPersons > 0
                    ? focusedDmcImpact.affectedPersons.toLocaleString()
                    : dmcMetrics.affectedPersons > 0
                      ? '0'
                      : `${stats.riversAboveAlert} Elevated Basins`}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#1D2C43]">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <Building2 className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                  <span>Safety Centres Open</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {focusedDmcImpact.safetyCenters.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#1D2C43]">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <Flame className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                  <span>Active Advisories</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {stats.activeAdvisories}
                </span>
              </div>

              <div className="flex items-center justify-between py-1 border-b border-[#1D2C43]">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                  <span>Affected Districts</span>
                </span>
                <span className="font-mono tabular-nums font-bold text-white">
                  {stats.affectedDistricts} / 25
                </span>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="inline-flex items-center gap-2 text-slate-300">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>National Risk Level</span>
                </span>
                <span className={`font-mono font-bold ${stats.riskClass}`}>{stats.riskLabel}</span>
              </div>
            </div>
          </div>

          {/* CENTER COLUMN (6 cols): Interactive Sri Lanka Map + 4 Mini Telemetry Sparkline Cards */}
          <div className="xl:col-span-6 flex flex-col gap-4">
            <div className="flex-1 flex flex-col">
              <SriLankaAlertMap
                layoutVariant="command"
                advisories={advisories}
                riverGauges={riverGauges}
                geoFeatures={geoFeatures}
                selectedDistrict={selectedDistrict}
                onSelectDistrict={setSelectedDistrict}
                activeLayer={mapLayer}
                onChangeLayer={setMapLayer}
              />
            </div>

            {/* Bottom 4 Mini-Telemetry Cards underneath Map */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {/* 1. 24h Rainfall Trend */}
              <div className="bg-[#111B2B] border border-[#23334B] rounded-xl p-3 flex flex-col justify-between gap-1.5">
                <div className="flex items-center gap-2">
                  <CloudRain className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-300 truncate">
                      24h Rainfall
                    </div>
                    <div className="text-xs font-bold text-white font-mono tabular-nums">
                      Peak {stats.peakRainMm.toFixed(0)} mm · Avg {stats.avgRainMm.toFixed(0)} mm
                    </div>
                  </div>
                </div>
                <svg viewBox="0 0 120 26" className="w-full h-6" aria-hidden="true">
                  {rainSparkline ? (
                    <path
                      d={rainSparkline}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  ) : (
                    <line x1="0" y1="18" x2="120" y2="18" stroke="#23334B" strokeWidth="1.5" />
                  )}
                </svg>
              </div>

              {/* 2. River Level Gauge */}
              <a
                href="#rivers-section"
                className="bg-[#111B2B] border border-[#23334B] hover:border-sky-400/50 rounded-xl p-3 flex flex-col justify-between gap-1.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-medium text-slate-300 truncate">
                    River Level Gauge
                  </span>
                  <Waves className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
                </div>
                <div className="grid grid-cols-3 gap-1 items-end h-7 pt-1">
                  {prioritizedGauges.slice(0, 3).map((g) => {
                    const barColor =
                      g.alert_status === 'Major Flood'
                        ? 'bg-red-500'
                        : g.alert_status === 'Minor Flood'
                          ? 'bg-orange-500'
                          : g.alert_status === 'Alert'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400';
                    const pct = Math.min(100, Math.max(25, ((g.water_level_m ?? 2) / 10) * 100));
                    return (
                      <div key={g.id} className="flex flex-col items-center gap-0.5 min-w-0">
                        <div className="w-full h-4 bg-[#0B121D] rounded-sm flex items-end overflow-hidden">
                          <div className={`w-full ${barColor}`} style={{ height: `${pct}%` }} />
                        </div>
                        <span className="text-[9px] text-slate-400 truncate w-full text-center">
                          {g.station_name.split(' ')[0]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </a>

              {/* 3. Live Weather Telemetry */}
              <button
                type="button"
                onClick={onGoWeather}
                className="text-left bg-[#111B2B] border border-[#23334B] hover:border-[#32D74B]/50 rounded-xl p-3 flex flex-col justify-between gap-1.5 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-300 truncate">
                      {weatherData?.city ?? 'Colombo'} Wind
                    </div>
                    <div className="text-xs font-bold text-white font-mono tabular-nums truncate">
                      {weatherData
                        ? `${weatherData.current.tempC}°C · ${weatherData.current.windSpeedKmh} km/h`
                        : '--'}
                    </div>
                  </div>
                </div>
                <div className="text-[10.5px] text-slate-400 truncate">
                  {weatherData ? `${weatherData.current.conditionLabel} · Open Weather` : 'Loading...'}
                </div>
              </button>

              {/* 4. Official Agency Feeds */}
              <a
                href="#advisories-section"
                className="bg-[#111B2B] border border-[#23334B] hover:border-sky-400/50 rounded-xl p-3 flex flex-col justify-between gap-1.5 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-300 truncate">
                      Official Feeds
                    </div>
                    <div className="text-xs font-bold text-emerald-400 font-mono tabular-nums">
                      {stats.activeFeedsOnline}/4 Active Feeds
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {(['meteo', 'dmc', 'irrigation', 'nbro'] as AdvisorySource[]).map((k) => (
                    <span
                      key={k}
                      className={`flex-1 h-1.5 rounded-full ${
                        sourceStatus[k] ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      title={AGENCY_METADATA[k].shortName}
                    />
                  ))}
                </div>
              </a>
            </div>
          </div>

          {/* RIGHT COLUMN (3 cols): Recent Updates & Live Alerts Timeline + Emergency Contact */}
          <div className="xl:col-span-3 flex flex-col gap-4">
            {/* Recent Updates & Live Alerts */}
            <div className="bg-[#111B2B] border border-[#23334B] rounded-xl p-3.5 flex flex-col gap-3 flex-1">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#23334B]">
                <h2 className="text-xs font-bold tracking-wider uppercase text-slate-200">
                  Recent Updates &amp; Live Alerts
                </h2>
                <a
                  href="#advisories-section"
                  className="text-[11px] font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
                >
                  View All
                </a>
              </div>

              {/* Timeline Feed */}
              <div className="relative pl-4 space-y-2.5 flex-1">
                <div
                  className="absolute left-[5px] top-2 bottom-2 w-px bg-[#23334B]"
                  aria-hidden="true"
                />

                {timelineAdvisories.slice(0, 5).map((adv) => {
                  const badge = agencyBadgeStyle(adv.source);
                  const tone = timelineColor(adv.severity);
                  const meta = AGENCY_METADATA[adv.source];
                  const officialUrl = sanitizeExternalUrl(adv.source_url, meta.directReportsUrl);

                  return (
                    <div key={adv.id} className="relative">
                      <span
                        className={`absolute -left-4 top-3 w-2.5 h-2.5 rounded-full ring-4 ${tone.dot}`}
                        aria-hidden="true"
                      />
                      <div
                        className={`rounded-lg bg-[#152134] border border-[#23334B] border-l-2 ${tone.border} p-2.5 space-y-1.5`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[11.5px] font-bold text-white leading-snug line-clamp-2">
                            <span className="font-mono text-slate-300 mr-1.5">
                              {formatAlertClock(adv.published_at)}
                            </span>
                            <span>{adv.title}</span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 text-[9.5px] font-bold rounded border whitespace-nowrap shrink-0 ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>

                        {adv.summary && (
                          <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                            {adv.summary}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px]">
                          <span className="text-slate-400 truncate">
                            {adv.districts.slice(0, 2).join(', ') || 'Islandwide'}
                          </span>
                          <a
                            href={officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium shrink-0"
                          >
                            <span>Official source</span>
                            <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {timelineAdvisories.length === 0 && (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No active alerts match current filters.
                  </div>
                )}
              </div>

              {/* Compact River & Polygon Status Line */}
              <div className="pt-2 border-t border-[#23334B] flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400 tabular-nums">
                  {stats.riversAboveAlert} Elevated Gauges · {geoFeatures.length || 25} Zones
                </span>
                <a
                  href="#rivers-section"
                  className="text-sky-400 hover:text-sky-300 font-medium whitespace-nowrap"
                >
                  Stations →
                </a>
              </div>
            </div>

            {/* Emergency Contact Card (bottom-right block) */}
            <div className="bg-[#111B2B] border border-[#23334B] rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold tracking-wider uppercase text-slate-200">
                  Emergency Contact
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-400 font-mono">
                  <Radio className="w-3 h-3" aria-hidden="true" />
                  <span>24/7 Ops</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-200">
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-red-400">
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>117 / 119</span>
                </span>
                <span className="text-slate-600">|</span>
                <a
                  href="https://www.dmc.gov.lk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                >
                  <span>dmc.gov.lk</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
                <span className="text-slate-600">|</span>
                <span className="text-[11px] text-slate-400">Early Warning Div.</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[10.5px]">
                {(['meteo', 'dmc', 'irrigation', 'nbro'] as AdvisorySource[]).map((key) => {
                  const meta = AGENCY_METADATA[key];
                  return (
                    <a
                      key={key}
                      href={meta.directReportsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-1 px-2 py-1.5 rounded bg-[#152134] border border-[#23334B] hover:border-sky-400/50 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="truncate">{meta.shortName}</span>
                      <ExternalLink className="w-2.5 h-2.5 text-sky-400 shrink-0" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* FULL SEARCHABLE ADVISORIES & RIVER GAUGE EXPLORER BELOW */}
        <section
          aria-label="Detailed Agency Bulletins and River Gauges"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start"
        >
          <div className="lg:col-span-6">
            <AdvisoriesFeed
              advisories={advisories}
              isLoading={isLoading}
              selectedAgency={selectedAgency}
              onChangeAgency={setSelectedAgency}
              selectedSeverity={selectedSeverity}
              onChangeSeverity={setSelectedSeverity}
              selectedDistrict={selectedDistrict}
              onChangeDistrict={setSelectedDistrict}
              searchQuery={searchQuery}
              onChangeSearchQuery={setSearchQuery}
              onClearFilters={handleClearFilters}
              newAdvisoryIds={newAdvisoryIds}
            />
          </div>

          <div className="lg:col-span-6">
            <RiverGaugesPanel
              gauges={riverGauges}
              isLoading={isLoading}
              selectedDistrict={selectedDistrict}
              onSelectDistrict={setSelectedDistrict}
              updatedGaugeIds={updatedGaugeIds}
              officialReportUrl={latestIrrigationReportUrl}
            />
          </div>
        </section>
      </main>

      <footer className="border-t border-[#23334B] bg-[#0B121D] py-4 px-4 sm:px-6 mt-4">
        <div className="max-w-[1680px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span>
              Sri Lanka Disaster Management Monitor · Direct official feeds from Meteorology, DMC,
              Irrigation &amp; NBRO.
            </span>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            {(['meteo', 'dmc', 'irrigation', 'nbro'] as AdvisorySource[]).map((key) => {
              const meta = AGENCY_METADATA[key];
              return (
                <a
                  key={key}
                  href={meta.directReportsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-slate-200 transition-colors"
                >
                  <span>{meta.shortName}</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}
