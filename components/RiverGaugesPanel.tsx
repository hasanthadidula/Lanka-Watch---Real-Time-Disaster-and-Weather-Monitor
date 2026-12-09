'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Droplets,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import {
  AGENCY_METADATA,
  describeOfficialLink,
  RIVER_STATUS_RANK,
  sanitizeExternalUrl,
  type RiverAlertStatus,
  type RiverGauge,
} from '@/types/disaster';

type StatusFilter = 'all' | 'elevated' | RiverAlertStatus;
type SortKey = 'severity' | 'water_level_m' | 'station_name' | 'recorded_at';

interface RiverGaugesPanelProps {
  gauges: RiverGauge[];
  isLoading: boolean;
  selectedDistrict: string | null;
  onSelectDistrict: (district: string | null) => void;
  updatedGaugeIds: Set<string>;
  officialReportUrl?: string | null;
}

const STATUS_STYLE: Record<
  RiverAlertStatus,
  {
    badgeClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  'Major Flood': {
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40',
    Icon: AlertOctagon,
  },
  'Minor Flood': {
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    Icon: ShieldAlert,
  },
  Alert: {
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    Icon: AlertTriangle,
  },
  Normal: {
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    Icon: CheckCircle2,
  },
};

const STATUS_FILTER_OPTIONS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'elevated', label: 'Above Alert' },
  { id: 'Major Flood', label: 'Major Flood' },
  { id: 'Minor Flood', label: 'Minor Flood' },
  { id: 'Alert', label: 'Alert' },
  { id: 'Normal', label: 'Normal' },
];

function formatRecordedTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-LK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export default function RiverGaugesPanel({
  gauges,
  isLoading,
  selectedDistrict,
  onSelectDistrict,
  updatedGaugeIds,
  officialReportUrl,
}: RiverGaugesPanelProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('severity');
  const [sortAsc, setSortAsc] = useState(false);

  const fallbackReportUrl = sanitizeExternalUrl(
    officialReportUrl,
    AGENCY_METADATA.irrigation.directReportsUrl
  );

  const filteredAndSortedGauges = useMemo(() => {
    const filtered = gauges.filter((gauge) => {
      if (selectedDistrict && gauge.district !== selectedDistrict) {
        return false;
      }
      if (statusFilter === 'elevated') {
        return gauge.alert_status !== 'Normal';
      }
      if (statusFilter !== 'all' && gauge.alert_status !== statusFilter) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'severity') {
        cmp = RIVER_STATUS_RANK[a.alert_status] - RIVER_STATUS_RANK[b.alert_status];
        if (cmp === 0) {
          cmp = (a.water_level_m ?? 0) - (b.water_level_m ?? 0);
        }
      } else if (sortKey === 'water_level_m') {
        cmp = (a.water_level_m ?? -1) - (b.water_level_m ?? -1);
      } else if (sortKey === 'station_name') {
        cmp = a.station_name.localeCompare(b.station_name);
      } else if (sortKey === 'recorded_at') {
        cmp = new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime();
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [gauges, selectedDistrict, statusFilter, sortKey, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(key === 'station_name');
    }
  };

  return (
    <section
      id="rivers-section"
      aria-label="River Basin Water Levels"
      className="bg-[#111B2B] border border-[#23334B] rounded-xl p-4 sm:p-6 flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Droplets className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="text-lg font-semibold text-slate-100 tracking-tight">
              River Basin Water Levels
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            Irrigation Department telemetry · {filteredAndSortedGauges.length} of {gauges.length}{' '}
            gauging stations
            {selectedDistrict ? ` in ${selectedDistrict}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <a
            href={fallbackReportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg hover:bg-sky-500/20 hover:text-sky-200 transition-colors whitespace-nowrap"
          >
            <span>{describeOfficialLink(fallbackReportUrl).label}</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>

          {selectedDistrict && (
            <button
              type="button"
              onClick={() => onSelectDistrict(null)}
              className="px-2.5 py-1.5 text-xs font-medium text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg hover:bg-sky-500/20 transition-colors cursor-pointer whitespace-nowrap"
            >
              Show all districts
            </button>
          )}
          <label htmlFor="river-sort-select" className="sr-only">
            Sort river stations
          </label>
          <select
            id="river-sort-select"
            value={sortKey}
            onChange={(e) => handleSort(e.target.value as SortKey)}
            className="bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-1.5 focus:outline-none focus:border-sky-500 min-h-[36px]"
          >
            <option value="severity">Sort: Alert Severity</option>
            <option value="water_level_m">Sort: Water Level (m)</option>
            <option value="station_name">Sort: Station Name</option>
            <option value="recorded_at">Sort: Last Recorded</option>
          </select>
        </div>
      </div>

      {/* Status Filter Bar */}
      <div
        role="group"
        aria-label="Filter river stations by flood status"
        className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto"
      >
        {STATUS_FILTER_OPTIONS.map((opt) => {
          const active = statusFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2" aria-busy="true" aria-label="Loading river gauge telemetry">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-11 rounded-lg bg-slate-950/60 border border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : filteredAndSortedGauges.length === 0 ? (
        <div className="py-10 px-4 text-center bg-slate-950/50 border border-slate-800/80 rounded-lg">
          <p className="text-sm font-medium text-slate-200">
            No river gauging stations match the current filter.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {selectedDistrict
              ? `No Irrigation Department gauge is currently filtered for ${selectedDistrict}.`
              : 'Adjust the flood status filter to view all monitored stations.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              if (selectedDistrict) onSelectDistrict(null);
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors cursor-pointer"
          >
            Show all stations
          </button>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet High-Density Data Table */}
          <div className="hidden md:block overflow-x-auto border border-slate-800 rounded-lg bg-slate-950/60">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-medium text-slate-400">
                  <th className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('station_name')}
                      className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                    >
                      <span>Station</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">River Basin</th>
                  <th className="py-2.5 px-4">District</th>
                  <th className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('water_level_m')}
                      className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer ml-auto"
                    >
                      <span>Water Level</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => handleSort('severity')}
                      className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                    >
                      <span>Flood Status</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('recorded_at')}
                      className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer ml-auto"
                    >
                      <span>Recorded</span>
                      <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4 text-right">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-xs">
                {filteredAndSortedGauges.map((gauge) => {
                  const statusCfg = STATUS_STYLE[gauge.alert_status];
                  const StatusIcon = statusCfg.Icon;
                  const isUpdated = updatedGaugeIds.has(gauge.id);

                  return (
                    <tr
                      key={gauge.id}
                      className="hover:bg-slate-900/80 transition-colors h-[44px]"
                    >
                      <td className="py-2.5 px-4 font-medium text-slate-100 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span>{gauge.station_name}</span>
                          {isUpdated && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/40 rounded">
                              NEW
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-300 whitespace-nowrap">
                        {gauge.river_basin ?? '—'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {gauge.district ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectDistrict(
                                selectedDistrict === gauge.district ? null : gauge.district
                              )
                            }
                            className="text-slate-300 hover:text-sky-300 underline-offset-2 hover:underline cursor-pointer"
                          >
                            {gauge.district}
                          </button>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-100 whitespace-nowrap">
                        {gauge.water_level_m !== null
                          ? `${Number(gauge.water_level_m).toFixed(2)} m`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border ${statusCfg.badgeClass}`}
                        >
                          <StatusIcon className="w-3 h-3" aria-hidden="true" />
                          <span>{gauge.alert_status}</span>
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-400 whitespace-nowrap">
                        {formatRecordedTime(gauge.recorded_at)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <a
                          href={sanitizeExternalUrl(gauge.source_url, fallbackReportUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
                          title="Open official Irrigation Hydrology report"
                        >
                          <span>
                            {sanitizeExternalUrl(gauge.source_url, fallbackReportUrl)
                              .toLowerCase()
                              .endsWith('.pdf')
                              ? 'PDF'
                              : 'Official'}
                          </span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (zero horizontal overflow) */}
          <div className="md:hidden divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950/60">
            {filteredAndSortedGauges.map((gauge) => {
              const statusCfg = STATUS_STYLE[gauge.alert_status];
              const StatusIcon = statusCfg.Icon;
              const isUpdated = updatedGaugeIds.has(gauge.id);

              return (
                <div key={gauge.id} className="p-3.5 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">
                          {gauge.station_name}
                        </span>
                        {isUpdated && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-sky-500/20 text-sky-300 border border-sky-400/40 rounded">
                            NEW
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {gauge.river_basin ?? 'River Basin'} · {gauge.district ?? 'Sri Lanka'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border shrink-0 ${statusCfg.badgeClass}`}
                    >
                      <StatusIcon className="w-3 h-3" aria-hidden="true" />
                      <span>{gauge.alert_status}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 gap-2">
                    <span className="font-mono tabular-nums font-semibold text-sky-300">
                      {gauge.water_level_m !== null
                        ? `${Number(gauge.water_level_m).toFixed(2)} m`
                        : '—'}
                    </span>
                    <div className="flex items-center gap-3">
                      <time
                        dateTime={gauge.recorded_at}
                        className="font-mono tabular-nums text-slate-400"
                      >
                        {formatRecordedTime(gauge.recorded_at)}
                      </time>
                      <a
                        href={sanitizeExternalUrl(gauge.source_url, fallbackReportUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-medium"
                      >
                        <span>Official</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
