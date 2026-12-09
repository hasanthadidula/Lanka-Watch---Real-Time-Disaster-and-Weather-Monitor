'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CloudSun,
  Compass,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import type { WeatherDashboardData } from '@/lib/weather';
import {
  AGENCY_METADATA,
  type Advisory,
  type AdvisorySource,
  type RiverGauge,
} from '@/types/disaster';

interface LandingGatewayProps {
  advisories: Advisory[];
  riverGauges: RiverGauge[];
  geoFeatureCount: number;
  onSelectWeather: () => void;
  onSelectDisaster: () => void;
}

export default function LandingGateway({
  advisories,
  riverGauges,
  geoFeatureCount,
  onSelectWeather,
  onSelectDisaster,
}: LandingGatewayProps) {
  const [colomboWeather, setColomboWeather] = useState<WeatherDashboardData | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/weather?city=Colombo', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: WeatherDashboardData | null) => {
        if (active && data) setColomboWeather(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const severeCount =
    advisories.filter((a) => a.severity === 'severe').length +
    riverGauges.filter((g) => g.alert_status === 'Major Flood').length;
  const activeCount = advisories.filter((a) => a.severity !== 'normal').length;
  const elevatedRivers = riverGauges.filter((g) => g.alert_status !== 'Normal').length;

  return (
    <div className="min-h-screen bg-[#04090E] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 clean single-line zones */}
      <header className="sticky top-0 z-30 bg-[#04090E]/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            LankaWatch
          </a>

          <nav
            aria-label="Workspace Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
          >
            <a
              href="#choose-workspace"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <button
              type="button"
              onClick={onSelectWeather}
              className="hover:text-[#32D74B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Weather Forecast
            </button>
            <button
              type="button"
              onClick={onSelectDisaster}
              className="hover:text-sky-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Disaster Monitor
            </button>
            <a
              href="#official-agencies"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Official Sources
            </a>
          </nav>

          <button
            type="button"
            onClick={onSelectDisaster}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Monitor
          </button>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 flex flex-col gap-12"
      >
        {/* Proposition Hero */}
        <section id="choose-workspace" className="max-w-3xl">
          <p className="text-xs font-medium text-sky-400 tracking-wide">
            Sri Lanka Environmental &amp; Hazard Portal
          </p>
          <h1 className="mt-2.5 text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1] text-balance">
            Where would you like to go today?
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
            Choose between city-by-city weather forecasts across Sri Lanka or the real-time
            disaster management command center aggregating Meteorology, DMC, Irrigation, and NBRO.
          </p>
        </section>

        {/* Two Destination Choice Cards */}
        <section
          aria-label="Select Workspace"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
        >
          {/* Option 1: Weather Forecast Dashboard */}
          <article className="rounded-2xl bg-[#092218] border border-[#153D2C] p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#32D74B]">
                    <CloudSun className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>01. Weather Forecast Dashboard</span>
                  </div>
                  <h2 className="mt-2 text-2xl font-bold text-white tracking-tight">
                    Sri Lanka City Weather
                  </h2>
                </div>

                {colomboWeather && (
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className="text-2xl font-bold text-white">
                      {colomboWeather.current.tempC}°C
                    </div>
                    <div className="text-[11px] text-[#9DC0AF]">Colombo Now</div>
                  </div>
                )}
              </div>

              <p className="text-sm text-[#C4DBD0] leading-relaxed">
                Search any of the 25 Sri Lankan districts for hourly and 7-day temperatures, rain
                probability bars, UV index gauge, wind status, humidity, and sunrise/sunset times.
              </p>

              {/* Live Weather Telemetry Snapshot Grid (Pure UI) */}
              <div className="grid grid-cols-3 gap-3 bg-[#06160F] border border-[#174632] rounded-xl p-4">
                <div>
                  <div className="text-xs text-[#9DC0AF]">Humidity</div>
                  <div className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
                    {colomboWeather ? `${colomboWeather.current.humidity}%` : '--'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9DC0AF]">Wind Speed</div>
                  <div className="mt-1 text-2xl font-bold text-[#32D74B] font-mono tabular-nums">
                    {colomboWeather ? `${colomboWeather.current.windSpeedKmh} km/h` : '--'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9DC0AF]">UV Index</div>
                  <div className="mt-1 text-2xl font-bold text-emerald-300 font-mono tabular-nums">
                    {colomboWeather ? `${colomboWeather.current.uvIndex}/10` : '--'}
                  </div>
                </div>
              </div>

              {/* Regional Cities Live Summary */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(colomboWeather?.otherCities.slice(0, 4) ?? [
                  { city: 'Kandy', province: 'Central', tempC: 0, label: 'Loading', precipChance: 0 },
                  { city: 'Galle', province: 'Southern', tempC: 0, label: 'Loading', precipChance: 0 },
                  { city: 'Nuwara Eliya', province: 'Central', tempC: 0, label: 'Loading', precipChance: 0 },
                  { city: 'Jaffna', province: 'Northern', tempC: 0, label: 'Loading', precipChance: 0 },
                ]).map((item) => (
                  <div
                    key={item.city}
                    className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#06160F]/80 border border-[#174632]"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-white truncate">{item.city}</div>
                      <div className="text-[11px] text-[#9DC0AF] truncate">{item.label}</div>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-[#32D74B] shrink-0">
                      {colomboWeather ? `${item.tempC}°C` : '--'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#153D2C]">
              <span className="text-xs text-[#9DC0AF] tabular-nums">
                25 Cities · Hourly &amp; 7-Day · °C / °F
              </span>
              <button
                type="button"
                onClick={onSelectWeather}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#32D74B] hover:bg-[#46E35E] text-[#04120B] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Weather Forecast</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Option 2: Real-Time Disaster Management Monitor */}
          <article className="rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-7 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>02. Real-Time Hazard Operations</span>
                  </div>
                  <h2 className="mt-2 text-2xl font-bold text-white tracking-tight">
                    Disaster Management Monitor
                  </h2>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-2xl font-bold text-red-400">{severeCount}</div>
                  <div className="text-[11px] text-slate-400">Red / Major Alerts</div>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                Track active severe weather advisories, Level 1–3 NBRO landslide warnings, Irrigation
                river flood gauges, and DMC situation reports across an interactive Esri ArcGIS map.
              </p>

              {/* Live Operational Snapshot Grid */}
              <div className="grid grid-cols-3 gap-3 bg-slate-950/80 border border-slate-800 rounded-xl p-4">
                <div>
                  <div className="text-xs text-slate-400">Active Bulletins</div>
                  <div className="mt-1 text-2xl font-bold text-white font-mono tabular-nums">
                    {activeCount}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Rivers Above Alert</div>
                  <div className="mt-1 text-2xl font-bold text-orange-300 font-mono tabular-nums">
                    {elevatedRivers}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Map Polygons</div>
                  <div className="mt-1 text-2xl font-bold text-sky-300 font-mono tabular-nums">
                    {geoFeatureCount || 25}
                  </div>
                </div>
              </div>

              {/* Monitored Agencies Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {(['meteo', 'dmc', 'irrigation', 'nbro'] as AdvisorySource[]).map((key) => {
                  const meta = AGENCY_METADATA[key];
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-950/60 border border-slate-800/90"
                    >
                      <span className="font-medium text-slate-200 truncate">{meta.shortName}</span>
                      <a
                        href={meta.directReportsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 shrink-0"
                      >
                        <span>Direct feed</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-800">
              <span className="text-xs text-slate-400 tabular-nums">
                4 National Agencies · Esri Map · River Telemetry
              </span>
              <button
                type="button"
                onClick={onSelectDisaster}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Disaster Monitor</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        </section>
      </main>

      {/* Quiet Official Agencies Footer */}
      <footer
        id="official-agencies"
        className="border-t border-slate-800/80 bg-[#04090E] py-6 px-4 sm:px-6"
      >
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <span>
              LankaWatch · Direct feeds from Meteorology, DMC, Irrigation &amp; NBRO Sri Lanka.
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
