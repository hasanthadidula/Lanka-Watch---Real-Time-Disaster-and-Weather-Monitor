'use client';

import React, { useCallback, useEffect, useState } from 'react';
import DashboardClient from '@/components/DashboardClient';
import LandingGateway from '@/components/LandingGateway';
import WeatherDashboard from '@/components/WeatherDashboard';
import { MOCK_ADVISORIES, MOCK_RIVER_GAUGES } from '@/lib/supabase';
import type { Advisory, RiverGauge } from '@/types/disaster';

type ActiveView = 'landing' | 'weather' | 'disaster';

function readInitialViewFromUrl(): ActiveView {
  if (typeof window === 'undefined') return 'landing';
  const param = new URLSearchParams(window.location.search).get('view');
  if (param === 'weather' || param === 'disaster') return param;
  return 'landing';
}

export default function LankaWatchApp() {
  const [activeView, setActiveView] = useState<ActiveView>(() => readInitialViewFromUrl());
  const [disasterDistrict, setDisasterDistrict] = useState<string | null>(null);
  const [advisories, setAdvisories] = useState<Advisory[]>([]);
  const [riverGauges, setRiverGauges] = useState<RiverGauge[]>([]);
  const [geoFeatureCount, setGeoFeatureCount] = useState<number>(0);

  // Preload live feeds so both Landing Gateway snapshot and Weather city alerts have real data
  useEffect(() => {
    let mounted = true;
    fetch('/api/live-feeds', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            advisories?: Advisory[];
            riverGauges?: RiverGauge[];
            geoFeatures?: unknown[];
          } | null
        ) => {
          if (!mounted) return;
          if (payload && (payload.advisories?.length || payload.riverGauges?.length)) {
            setAdvisories(payload.advisories ?? []);
            setRiverGauges(payload.riverGauges ?? []);
            setGeoFeatureCount(Array.isArray(payload.geoFeatures) ? payload.geoFeatures.length : 0);
          } else {
            setAdvisories(MOCK_ADVISORIES);
            setRiverGauges(MOCK_RIVER_GAUGES);
          }
        }
      )
      .catch(() => {
        if (!mounted) return;
        setAdvisories(MOCK_ADVISORIES);
        setRiverGauges(MOCK_RIVER_GAUGES);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveView(readInitialViewFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((nextView: ActiveView, district?: string | null) => {
    if (district !== undefined) {
      setDisasterDistrict(district);
    }
    setActiveView(nextView);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (nextView === 'landing') {
        url.searchParams.delete('view');
      } else {
        url.searchParams.set('view', nextView);
      }
      window.history.pushState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  if (activeView === 'weather') {
    return (
      <WeatherDashboard
        advisories={advisories}
        onGoLanding={() => navigateTo('landing')}
        onGoDisasterMonitor={(dist) => navigateTo('disaster', dist ?? null)}
      />
    );
  }

  if (activeView === 'disaster') {
    return (
      <DashboardClient
        onGoLanding={() => navigateTo('landing')}
        onGoWeather={() => navigateTo('weather')}
        initialDistrict={disasterDistrict}
      />
    );
  }

  return (
    <LandingGateway
      advisories={advisories}
      riverGauges={riverGauges}
      geoFeatureCount={geoFeatureCount}
      onSelectWeather={() => navigateTo('weather')}
      onSelectDisaster={() => navigateTo('disaster', null)}
    />
  );
}
