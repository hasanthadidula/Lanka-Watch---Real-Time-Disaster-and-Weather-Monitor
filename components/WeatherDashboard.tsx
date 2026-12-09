'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudSun,
  ExternalLink,
  LayoutGrid,
  LogOut,
  MapPin,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Zap,
} from 'lucide-react';
import {
  SRI_LANKA_CITIES,
  type WeatherConditionKind,
  type WeatherDashboardData,
} from '@/lib/weather';
import {
  AGENCY_METADATA,
  describeOfficialLink,
  sanitizeExternalUrl,
  type Advisory,
  type SriLankaDistrict,
} from '@/types/disaster';

interface WeatherDashboardProps {
  advisories: Advisory[];
  onGoLanding: () => void;
  onGoDisasterMonitor: (district?: string | null) => void;
}

function WeatherIllustration({
  kind,
  size = 'md',
}: {
  kind: WeatherConditionKind;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim =
    size === 'lg' ? 'w-32 h-28 sm:w-36 sm:h-32' : size === 'md' ? 'w-14 h-12' : 'w-9 h-8';

  if (kind === 'sunny') {
    return (
      <svg viewBox="0 0 120 100" className={dim} aria-hidden="true">
        <defs>
          <radialGradient id="lw-sun-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFE066" />
            <stop offset="65%" stopColor="#FF9F1C" />
            <stop offset="100%" stopColor="#F97316" />
          </radialGradient>
        </defs>
        <g stroke="#FBBF24" strokeWidth="3.5" strokeLinecap="round">
          <line x1="60" y1="8" x2="60" y2="18" />
          <line x1="60" y1="82" x2="60" y2="92" />
          <line x1="18" y1="50" x2="28" y2="50" />
          <line x1="92" y1="50" x2="102" y2="50" />
          <line x1="30" y1="20" x2="37" y2="27" />
          <line x1="83" y1="73" x2="90" y2="80" />
          <line x1="90" y1="20" x2="83" y2="27" />
          <line x1="37" y1="73" x2="30" y2="80" />
        </g>
        <circle cx="60" cy="50" r="24" fill="url(#lw-sun-glow)" />
      </svg>
    );
  }

  if (kind === 'partly-cloudy') {
    return (
      <svg viewBox="0 0 140 110" className={dim} aria-hidden="true">
        <defs>
          <radialGradient id="lw-pc-sun" cx="45%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#FFF099" />
            <stop offset="60%" stopColor="#FF9F1C" />
            <stop offset="100%" stopColor="#EA580C" />
          </radialGradient>
          <linearGradient id="lw-pc-cloud" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#B8E1FF" />
          </linearGradient>
        </defs>
        <g stroke="#FBBF24" strokeWidth="3" strokeLinecap="round">
          <line x1="88" y1="10" x2="88" y2="19" />
          <line x1="118" y1="40" x2="127" y2="40" />
          <line x1="109" y1="19" x2="103" y2="25" />
          <line x1="67" y1="19" x2="73" y2="25" />
          <line x1="110" y1="60" x2="104" y2="54" />
        </g>
        <circle cx="88" cy="40" r="22" fill="url(#lw-pc-sun)" />
        <path
          d="M34 86h60a17 17 0 0 0 2-33.8A25 25 0 0 0 47.5 46a20 20 0 0 0-13.5 40Z"
          fill="url(#lw-pc-cloud)"
        />
      </svg>
    );
  }

  if (kind === 'rain' || kind === 'storm') {
    return (
      <svg viewBox="0 0 140 115" className={dim} aria-hidden="true">
        <defs>
          <linearGradient id="lw-rain-cloud" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#DCEEFF" />
            <stop offset="100%" stopColor="#5CA4D6" />
          </linearGradient>
        </defs>
        <path
          d="M32 68h68a17 17 0 0 0 2-33.8A26 26 0 0 0 51.5 27a21 21 0 0 0-19.5 41Z"
          fill="url(#lw-rain-cloud)"
        />
        {kind === 'storm' ? (
          <g fill="#FACC15">
            <polygon points="62,72 53,88 61,88 57,104 74,83 65,83" />
            <polygon points="86,74 80,86 85,86 82,96 94,82 88,82" opacity="0.85" />
          </g>
        ) : (
          <g fill="#60A5FA">
            <path d="M46 76c0 5-4 9-4 12a4 4 0 0 0 8 0c0-3-4-7-4-12Z" />
            <path d="M68 78c0 5-4 9-4 12a4 4 0 0 0 8 0c0-3-4-7-4-12Z" />
            <path d="M90 76c0 5-4 9-4 12a4 4 0 0 0 8 0c0-3-4-7-4-12Z" />
          </g>
        )}
      </svg>
    );
  }

  // Cloudy
  return (
    <svg viewBox="0 0 140 100" className={dim} aria-hidden="true">
      <defs>
        <linearGradient id="lw-cl-cloud" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F0F7FF" />
          <stop offset="100%" stopColor="#93C5FD" />
        </linearGradient>
      </defs>
      <path
        d="M34 76h64a17 17 0 0 0 2-33.8A25 25 0 0 0 50.5 35a20 20 0 0 0-16.5 41Z"
        fill="url(#lw-cl-cloud)"
      />
    </svg>
  );
}

function FloodWaveGraphic() {
  return (
    <svg viewBox="0 0 64 42" className="w-12 h-8 text-[#32D74B]" aria-hidden="true">
      <path
        d="M4 11c7 0 7-6 14-6s7 6 14 6 7-6 14-6 7 6 14 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M4 22c7 0 7-6 14-6s7 6 14 6 7-6 14-6 7 6 14 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M4 33c7 0 7-6 14-6s7 6 14 6 7-6 14-6 7 6 14 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

export default function WeatherDashboard({
  advisories,
  onGoLanding,
  onGoDisasterMonitor,
}: WeatherDashboardProps) {
  const [selectedCity, setSelectedCity] = useState<SriLankaDistrict>('Colombo');
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [horizon, setHorizon] = useState<'today' | 'week'>('today');
  const [showAllCities, setShowAllCities] = useState<boolean>(false);
  const [cityQuery, setCityQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [weather, setWeather] = useState<WeatherDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const loadWeather = useCallback(async (city: SriLankaDistrict) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as WeatherDashboardData;
      setWeather(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch city forecast');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeather(selectedCity);
  }, [selectedCity, loadWeather]);

  const formatTemp = useCallback(
    (tempC: number) => {
      if (unit === 'F') {
        return Math.round((tempC * 9) / 5 + 32);
      }
      return Math.round(tempC);
    },
    [unit]
  );

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return SRI_LANKA_CITIES.slice(0, 8);
    return SRI_LANKA_CITIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.province.toLowerCase().includes(q)
    ).slice(0, 8);
  }, [cityQuery]);

  // Cross-reference active alerts per city from live agencies
  const cityAdvisoryMap = useMemo(() => {
    const map = new Map<string, Advisory>();
    for (const adv of advisories) {
      if (adv.severity === 'normal') continue;
      for (const dist of adv.districts) {
        if (!map.has(dist)) {
          map.set(dist, adv);
        }
      }
    }
    return map;
  }, [advisories]);

  const activeCityAlert = cityAdvisoryMap.get(selectedCity) ?? null;

  const windSpectrumBars = useMemo(() => {
    const speed = weather?.current.windSpeedKmh ?? 12;
    const peakIndex = Math.min(13, Math.max(2, Math.round((speed / 45) * 14)));
    return Array.from({ length: 16 }, (_, idx) => {
      const dist = Math.abs(idx - 7.5);
      const heightPct = Math.max(24, Math.round(96 - dist * 9));
      const isPeak = idx === peakIndex || idx === peakIndex - 1;
      return { idx, heightPct, isPeak };
    });
  }, [weather]);

  const uvScore = weather?.current.uvIndex ?? 5;
  const uvArcLength = 157; // semicircle radius 50 -> pi*50 ~= 157
  const uvOffset = uvArcLength - (Math.min(10, Math.max(0, uvScore)) / 10) * uvArcLength;

  const displayedOtherCities = useMemo(() => {
    const list = weather?.otherCities ?? [];
    return showAllCities ? list : list.slice(0, 2);
  }, [weather, showAllCities]);

  const observedClock = useMemo(() => {
    if (!weather?.observedAt) return 'Live';
    const m = weather.observedAt.match(/T(\d{2}:\d{2})/);
    return m ? `${m[1]} IST` : 'Live';
  }, [weather]);

  const forecastSlots = useMemo(() => {
    if (!weather) return [];
    if (horizon === 'today') {
      return weather.hourly.map((slot) => ({
        key: slot.timeLabel,
        label: slot.timeLabel,
        tempC: slot.tempC,
        condition: slot.condition,
      }));
    }
    return weather.daily.slice(0, 5).map((slot) => ({
      key: slot.dayLabel,
      label: slot.dayLabel,
      tempC: slot.tempMaxC,
      condition: slot.condition,
    }));
  }, [weather, horizon]);

  const handleCitySelect = (city: SriLankaDistrict) => {
    setSelectedCity(city);
    setCityQuery('');
    setSearchFocused(false);
  };

  return (
    <div className="min-h-screen bg-[#030A07] text-[#F1F7F4] flex flex-col md:flex-row">
      {/* Left Navigation Sidebar Rail (matches reference layout) */}
      <aside
        aria-label="Weather Dashboard Navigation"
        className="md:w-[72px] shrink-0 bg-[#071911] border-b md:border-b-0 md:border-r border-[#123325] px-4 py-3 md:py-6 flex md:flex-col items-center justify-between gap-4"
      >
        <div className="flex md:flex-col items-center gap-3 md:gap-5">
          <button
            type="button"
            onClick={onGoLanding}
            title="Return to workspace chooser"
            className="w-10 h-10 rounded-xl bg-[#143A2A] text-white flex items-center justify-center hover:bg-[#1B4D38] transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => searchInputRef.current?.focus()}
            title="Search Sri Lankan cities"
            className="w-10 h-10 rounded-xl text-[#87A899] hover:text-white hover:bg-[#0D2B1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <MapPin className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => void loadWeather(selectedCity)}
            title="Weather forecast (Active)"
            className="w-10 h-10 rounded-xl text-[#32D74B] bg-[#0F3122] flex items-center justify-center cursor-pointer"
          >
            <CloudSun className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onGoDisasterMonitor(selectedCity)}
            title="Switch to Real-Time Disaster Monitor"
            className="w-10 h-10 rounded-xl text-[#87A899] hover:text-[#38BDF8] hover:bg-[#0D2B1E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Zap className="w-5 h-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setUnit((prev) => (prev === 'C' ? 'F' : 'C'))}
            title={`Toggle temperature unit (currently °${unit})`}
            className="hidden sm:flex w-10 h-10 rounded-xl text-[#87A899] hover:text-white hover:bg-[#0D2B1E] items-center justify-center transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onGoLanding}
          title="Back to mode selector"
          className="w-10 h-10 rounded-xl text-[#87A899] hover:text-white hover:bg-[#0D2B1E] flex items-center justify-center transition-colors cursor-pointer"
        >
          <LogOut className="w-5 h-5" aria-hidden="true" />
        </button>
      </aside>

      {/* Main Weather Workspace */}
      <div className="flex-1 min-w-0 max-w-[1360px] mx-auto w-full p-4 sm:p-6 lg:p-7 flex flex-col gap-5">
        {/* Top Row: Pill Search City + Direct Disaster Monitor Switch */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search
              className="w-4 h-4 text-[#87A899] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={cityQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
              onChange={(e) => {
                setCityQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search City (Colombo, Kandy, Galle...)"
              aria-label="Search Sri Lankan city"
              className="w-full h-11 rounded-full bg-[#092218] border border-[#133829] pl-11 pr-4 text-sm text-white placeholder:text-[#7D9C8D] focus:outline-none focus:border-[#32D74B]"
            />

            {searchFocused && filteredCities.length > 0 && (
              <ul className="absolute left-0 right-0 top-12 z-40 rounded-2xl bg-[#092218] border border-[#174230] p-1.5 shadow-2xl max-h-64 overflow-y-auto">
                {filteredCities.map((c) => (
                  <li key={c.name}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleCitySelect(c.name);
                      }}
                      className="w-full flex items-center justify-between px-3.5 py-2 text-left text-xs rounded-xl hover:bg-[#123828] text-white cursor-pointer"
                    >
                      <span className="font-medium">{c.name}</span>
                      <span className="text-[#87A899]">{c.province}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <button
              type="button"
              onClick={() => void loadWeather(selectedCity)}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-[#092218] border border-[#133829] text-xs font-medium text-[#CFE2D8] hover:border-[#32D74B]/60 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              title="Refresh live weather reading"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => onGoDisasterMonitor(selectedCity)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#092218] border border-[#174230] text-xs font-semibold text-white hover:border-[#38BDF8] hover:text-[#38BDF8] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4 text-[#32D74B]" aria-hidden="true" />
              <span>Disaster Monitor</span>
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="rounded-2xl bg-[#092218] border border-amber-500/40 px-4 py-3 text-xs text-amber-200 flex items-center justify-between">
            <span>Unable to refresh live Open-Meteo reading: {errorMsg}</span>
            <button
              type="button"
              onClick={() => void loadWeather(selectedCity)}
              className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Two-Column Weather Layout Matching Attached Reference */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LEFT COLUMN: Hero Weather + Today / Week + Sunrise/Sunset */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            {/* Hero Current Weather Card */}
            <section
              aria-label="Current City Weather"
              className="rounded-2xl bg-[#092218] border border-[#133829] p-5 sm:p-6 flex flex-col justify-between gap-4 min-h-[250px]"
            >
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => searchInputRef.current?.focus()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white text-[#071911] text-xs font-semibold hover:bg-[#E7F2EC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{weather?.city ?? selectedCity}</span>
                </button>

                <div
                  role="group"
                  aria-label="Temperature unit toggle"
                  className="inline-flex items-center rounded-full bg-[#06160F] border border-[#153D2C] p-0.5 text-xs font-semibold"
                >
                  <button
                    type="button"
                    onClick={() => setUnit('F')}
                    className={`w-8 h-7 rounded-full transition-colors cursor-pointer ${
                      unit === 'F' ? 'bg-white text-[#071911]' : 'text-[#8CB09F] hover:text-white'
                    }`}
                  >
                    F
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnit('C')}
                    className={`w-8 h-7 rounded-full transition-colors cursor-pointer ${
                      unit === 'C' ? 'bg-white text-[#071911]' : 'text-[#8CB09F] hover:text-white'
                    }`}
                  >
                    C
                  </button>
                </div>
              </div>

              <div className="flex items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-semibold text-white">Weather</h1>
                  <p className="text-xs text-[#91B5A4] mt-0.5">
                    Now · {weather?.current.conditionLabel ?? 'Syncing...'}
                  </p>
                  <div className="mt-4 text-5xl sm:text-[56px] leading-none font-semibold text-white tabular-nums tracking-tight">
                    {weather ? `${formatTemp(weather.current.tempC)}°${unit}` : '—'}
                  </div>
                  <p className="mt-2.5 text-xs text-[#91B5A4] tabular-nums">
                    Feels like {weather ? `${formatTemp(weather.current.feelsLikeC)}°` : '—'}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <WeatherIllustration
                    kind={weather?.current.condition ?? 'partly-cloudy'}
                    size="lg"
                  />
                  <div className="flex items-center gap-3 text-xs text-[#C5DDD1] tabular-nums">
                    <span>
                      High: {weather ? `${formatTemp(weather.current.highC)}°` : '—'}
                    </span>
                    <span>
                      Low: {weather ? `${formatTemp(weather.current.lowC)}°` : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Today / Week + Sunrise/Sunset Card */}
            <section
              aria-label="Hourly and Weekly Forecast"
              className="rounded-2xl bg-[#092218] border border-[#133829] p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-white">Today / Week</h2>
                <div
                  role="group"
                  aria-label="Forecast horizon"
                  className="inline-flex items-center gap-1 rounded-full bg-[#06160F] border border-[#133829] p-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setHorizon('today')}
                    className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                      horizon === 'today'
                        ? 'bg-[#174532] text-white'
                        : 'text-[#87A899] hover:text-white'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setHorizon('week')}
                    className={`px-3 py-1 rounded-full font-medium transition-colors cursor-pointer ${
                      horizon === 'week'
                        ? 'bg-[#174532] text-white'
                        : 'text-[#87A899] hover:text-white'
                    }`}
                  >
                    Week
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch flex-1">
                <div className="sm:col-span-8 flex flex-col justify-between gap-3.5">
                  <div className="grid grid-cols-5 gap-2">
                    {forecastSlots.map((slot, idx) => (
                      <div
                        key={slot.key}
                        className={`rounded-2xl px-2 py-3 flex flex-col items-center justify-between gap-2 border ${
                          idx === 0
                            ? 'bg-[#103424] border-[#1F563E]'
                            : 'bg-[#071911] border-[#133829]'
                        }`}
                      >
                        <span className="text-[11px] font-medium text-[#B8D2C6] whitespace-nowrap">
                          {slot.label}
                        </span>
                        <WeatherIllustration kind={slot.condition} size="sm" />
                        <span className="text-sm font-semibold text-white tabular-nums">
                          {formatTemp(slot.tempC)}°
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Tomorrow Highlight Strip */}
                  <div className="rounded-2xl bg-[#071911] border border-[#133829] px-4 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-white">Tomorrow</div>
                      <div className="text-[11px] text-[#87A899]">
                        {weather?.tomorrow.label ?? 'Forecast'}
                      </div>
                    </div>
                    <div className="text-2xl sm:text-3xl font-semibold text-white tabular-nums">
                      {weather ? `${formatTemp(weather.tomorrow.tempC)}°${unit}` : '—'}
                    </div>
                    <WeatherIllustration
                      kind={weather?.tomorrow.condition ?? 'storm'}
                      size="md"
                    />
                  </div>
                </div>

                {/* Daylight & Sun Panel */}
                <div className="sm:col-span-4 rounded-2xl bg-[#071911] border border-[#133829] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#87A899]">Sunrise</div>
                    <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
                      {weather?.sun.sunrise ?? '6:10 AM'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#87A899]">Sunset</div>
                    <div className="text-lg font-semibold text-white tabular-nums mt-0.5">
                      {weather?.sun.sunset ?? '5:55 PM'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#87A899]">Day Length</div>
                    <div className="text-base font-semibold text-white tabular-nums mt-0.5">
                      {weather?.sun.dayLength ?? '11 hr 45 min'}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Today's Highlight (2x2) + Other Cities */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-5">
            {/* Today's Highlight 2x2 Bento */}
            <section
              aria-label="Today's Weather Highlights"
              className="rounded-2xl bg-[#092218] border border-[#133829] p-5 sm:p-6 flex flex-col gap-4"
            >
              <h2 className="text-lg font-semibold text-white">Today&apos;s Highlight</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Chances of Rain */}
                <div className="rounded-2xl bg-[#071911] border border-[#133829] p-4 flex flex-col justify-between gap-3 min-h-[154px]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#D6E6DE]">Chances of Rain</span>
                    <span className="text-xs font-semibold text-[#32D74B] tabular-nums">
                      {weather ? `${weather.current.precipChance}%` : '—'}
                    </span>
                  </div>

                  <div className="flex items-end justify-between gap-2 h-20 pt-2">
                    {(weather?.rainTimeline ?? []).map((item, idx) => (
                      <div key={item.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                        <div className="w-2.5 rounded-full bg-[#102E20] h-full flex items-end overflow-hidden">
                          <div
                            className={`w-full rounded-full ${
                              idx % 2 === 0 ? 'bg-[#32D74B]' : 'bg-[#D6E6DE]'
                            }`}
                            style={{ height: `${Math.max(18, item.chance)}%` }}
                          />
                        </div>
                        <span className="text-[10px] text-[#87A899] whitespace-nowrap">
                          {item.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* UV Index Arc Gauge */}
                <div className="rounded-2xl bg-[#071911] border border-[#133829] p-4 flex flex-col justify-between gap-2 min-h-[154px]">
                  <span className="text-xs font-medium text-[#D6E6DE]">UV Index</span>

                  <div className="relative flex flex-col items-center justify-center pt-1">
                    <svg viewBox="0 0 120 70" className="w-36 h-20" aria-hidden="true">
                      <path
                        d="M 10 60 A 50 50 0 0 1 110 60"
                        fill="none"
                        stroke="#193C2C"
                        strokeWidth="6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 10 60 A 50 50 0 0 1 110 60"
                        fill="none"
                        stroke="#32D74B"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={uvArcLength}
                        strokeDashoffset={uvOffset}
                      />
                    </svg>
                    <div className="absolute bottom-1 flex flex-col items-center">
                      <span className="text-base font-semibold text-white tabular-nums">
                        {uvScore}/10
                      </span>
                      <span className="text-[11px] text-[#87A899]">
                        {weather?.current.uvLabel ?? 'High'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Wind Status */}
                <div className="rounded-2xl bg-[#071911] border border-[#133829] p-4 flex flex-col justify-between gap-3 min-h-[154px]">
                  <span className="text-xs font-medium text-[#D6E6DE]">Wind Status</span>

                  <div className="flex items-end justify-between gap-1 h-14 px-1">
                    {windSpectrumBars.map((bar) => (
                      <div
                        key={bar.idx}
                        className={`w-1.5 rounded-full ${
                          bar.isPeak ? 'bg-[#32D74B]' : 'bg-[#D6E6DE]/80'
                        }`}
                        style={{ height: `${bar.heightPct}%` }}
                      />
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#9DC0AF] tabular-nums">
                    <span className="font-semibold text-white">
                      {weather ? `${weather.current.windSpeedKmh} km/h` : '—'}
                    </span>
                    <span>{observedClock}</span>
                  </div>
                </div>

                {/* Humidity */}
                <div className="rounded-2xl bg-[#071911] border border-[#133829] p-4 flex flex-col justify-between gap-2 min-h-[154px]">
                  <span className="text-xs font-medium text-[#D6E6DE]">Humidity</span>

                  <div className="flex items-center justify-center py-0.5">
                    <WeatherIllustration kind="rain" size="md" />
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#9DC0AF] tabular-nums">
                    <span className="font-semibold text-white">
                      {weather ? `${weather.current.humidity}%` : '—'}
                    </span>
                    <span>
                      {(weather?.current.humidity ?? 70) >= 80
                        ? 'Humid · Tropical Air'
                        : 'Comfortable Air'}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Other Cities Section */}
            <section aria-label="Other Sri Lankan Cities" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-white">Other Cities</h2>
                <button
                  type="button"
                  onClick={() => setShowAllCities((prev) => !prev)}
                  className="px-4 py-1.5 rounded-full bg-[#092218] border border-[#133829] text-xs font-medium text-[#D6E6DE] hover:border-[#32D74B]/60 hover:text-white transition-colors cursor-pointer"
                >
                  {showAllCities ? 'Show Less' : 'Show All'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {displayedOtherCities.map((cityItem) => {
                  const activeAlert = cityAdvisoryMap.get(cityItem.city);
                  const hasFloodOrLandslide =
                    activeAlert &&
                    (activeAlert.source === 'irrigation' ||
                      activeAlert.source === 'nbro' ||
                      activeAlert.title.toLowerCase().includes('flood'));

                  return (
                    <button
                      key={cityItem.city}
                      type="button"
                      onClick={() => handleCitySelect(cityItem.city)}
                      className="rounded-2xl bg-[#092218] border border-[#133829] hover:border-[#32D74B]/60 p-5 flex items-end justify-between gap-3 text-left transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="text-3xl font-semibold text-white tabular-nums">
                          {formatTemp(cityItem.tempC)}°{unit}
                        </div>
                        <div className="mt-2 text-sm font-semibold text-white">
                          {cityItem.city}
                        </div>
                        <div className="text-[11px] text-[#8CB09F] mt-0.5">
                          {hasFloodOrLandslide
                            ? 'Chances of flood / alert'
                            : cityItem.label}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {hasFloodOrLandslide ? (
                          <FloodWaveGraphic />
                        ) : (
                          <WeatherIllustration kind={cityItem.condition} size="md" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>

        {/* Official Direct Agency Notice Strip for Selected City */}
        {activeCityAlert ? (
          <div className="rounded-2xl bg-[#092218] border border-amber-500/35 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="text-[#E2EFE8] truncate">
                <strong className="text-white">{selectedCity}:</strong> {activeCityAlert.title}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <a
                href={sanitizeExternalUrl(
                  activeCityAlert.source_url,
                  AGENCY_METADATA[activeCityAlert.source].directReportsUrl
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#32D74B] hover:underline font-medium whitespace-nowrap"
              >
                <span>
                  {
                    describeOfficialLink(
                      sanitizeExternalUrl(
                        activeCityAlert.source_url,
                        AGENCY_METADATA[activeCityAlert.source].directReportsUrl
                      )
                    ).label
                  }
                </span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => onGoDisasterMonitor(selectedCity)}
                className="px-3 py-1 rounded-full bg-[#133829] text-white hover:bg-[#1A4B37] transition-colors cursor-pointer whitespace-nowrap"
              >
                View in Disaster Monitor
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#071911] border border-[#133829] px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#8CB09F]">
            <span>
              Live Sri Lanka district forecast · Official bulletins from Department of Meteorology.
            </span>
            <a
              href={AGENCY_METADATA.meteo.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#32D74B] hover:underline font-medium shrink-0"
            >
              <span>Official Source · meteo.gov.lk</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
