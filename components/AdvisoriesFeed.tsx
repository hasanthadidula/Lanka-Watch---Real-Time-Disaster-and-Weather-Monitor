'use client';

import React, { useMemo } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  AGENCY_METADATA,
  describeOfficialLink,
  sanitizeExternalUrl,
  SRI_LANKA_DISTRICTS,
  type Advisory,
  type AdvisorySeverity,
  type AdvisorySource,
} from '@/types/disaster';

export type SeverityFilterOption = 'all' | 'severe' | 'warning' | 'watch_advisory';

interface AdvisoriesFeedProps {
  advisories: Advisory[];
  isLoading: boolean;
  selectedAgency: AdvisorySource | 'all';
  onChangeAgency: (agency: AdvisorySource | 'all') => void;
  selectedSeverity: SeverityFilterOption;
  onChangeSeverity: (severity: SeverityFilterOption) => void;
  selectedDistrict: string | null;
  onChangeDistrict: (district: string | null) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  onClearFilters: () => void;
  newAdvisoryIds: Set<string>;
}

const AGENCY_TABS: { id: AdvisorySource | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'meteo', label: 'Meteorology' },
  { id: 'dmc', label: 'DMC' },
  { id: 'irrigation', label: 'Irrigation' },
  { id: 'nbro', label: 'NBRO' },
];

const SEVERITY_TABS: { id: SeverityFilterOption; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'severe', label: 'Severe' },
  { id: 'warning', label: 'Warning' },
  { id: 'watch_advisory', label: 'Watch / Advisory' },
];

const SEVERITY_STYLES: Record<
  AdvisorySeverity,
  {
    label: string;
    badgeClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  severe: {
    label: 'Severe',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/40',
    Icon: AlertOctagon,
  },
  warning: {
    label: 'Warning',
    badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
    Icon: ShieldAlert,
  },
  watch: {
    label: 'Watch',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    Icon: AlertTriangle,
  },
  advisory: {
    label: 'Advisory',
    badgeClass: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/40',
    Icon: Info,
  },
  normal: {
    label: 'Normal',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    Icon: CheckCircle2,
  },
};

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('en-LK', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export default function AdvisoriesFeed({
  advisories,
  isLoading,
  selectedAgency,
  onChangeAgency,
  selectedSeverity,
  onChangeSeverity,
  selectedDistrict,
  onChangeDistrict,
  searchQuery,
  onChangeSearchQuery,
  onClearFilters,
  newAdvisoryIds,
}: AdvisoriesFeedProps) {
  const filteredAdvisories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return advisories.filter((adv) => {
      if (selectedAgency !== 'all' && adv.source !== selectedAgency) {
        return false;
      }

      if (selectedSeverity === 'severe' && adv.severity !== 'severe') {
        return false;
      }
      if (selectedSeverity === 'warning' && adv.severity !== 'warning') {
        return false;
      }
      if (
        selectedSeverity === 'watch_advisory' &&
        adv.severity !== 'watch' &&
        adv.severity !== 'advisory'
      ) {
        return false;
      }

      if (selectedDistrict && !adv.districts.includes(selectedDistrict)) {
        return false;
      }

      if (query) {
        const haystack = [
          adv.title,
          adv.summary ?? '',
          AGENCY_METADATA[adv.source].name,
          ...adv.districts,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }

      return true;
    });
  }, [advisories, selectedAgency, selectedSeverity, selectedDistrict, searchQuery]);

  const hasActiveFilters =
    selectedAgency !== 'all' ||
    selectedSeverity !== 'all' ||
    selectedDistrict !== null ||
    searchQuery.trim().length > 0;

  return (
    <section
      id="advisories-section"
      aria-label="Live Agency Advisories Feed"
      className="bg-[#111B2B] border border-[#23334B] rounded-xl p-4 sm:p-5 flex flex-col gap-3.5"
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100 tracking-tight">
            Live Agency Advisories
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            Showing {filteredAdvisories.length} of {advisories.length} bulletins
            {selectedDistrict ? ` in ${selectedDistrict}` : ''}
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col gap-3 pb-3 border-b border-slate-800">
        {/* Agency filter tabs */}
        <div
          role="group"
          aria-label="Filter advisories by agency"
          className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto"
        >
          {AGENCY_TABS.map((tab) => {
            const active = selectedAgency === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeAgency(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Severity + District + Search rows */}
        <div className="flex flex-col gap-2.5">
          {/* Severity selector */}
          <div
            role="group"
            aria-label="Filter advisories by severity"
            className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg overflow-x-auto"
          >
            {SEVERITY_TABS.map((tab) => {
              const active = selectedSeverity === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeSeverity(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-800 text-slate-100 border border-slate-700'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            {/* District dropdown */}
            <div className="sm:col-span-5">
              <label htmlFor="advisory-district-filter" className="sr-only">
                Filter by district
              </label>
              <select
                id="advisory-district-filter"
                value={selectedDistrict ?? ''}
                onChange={(e) => onChangeDistrict(e.target.value ? e.target.value : null)}
                className="w-full bg-slate-950 border border-slate-800 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500 min-h-[38px]"
              >
                <option value="">All 25 Districts</option>
                {SRI_LANKA_DISTRICTS.map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>

            {/* Search input */}
            <div className="sm:col-span-7 relative">
              <label htmlFor="advisory-search" className="sr-only">
                Search advisories
              </label>
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="advisory-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Search bulletins or districts..."
                className="w-full bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-500 text-xs rounded-lg pl-8 pr-3 py-2 focus:outline-none focus:border-sky-500 min-h-[38px]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Feed Content */}
      {isLoading ? (
        <div className="flex-1 space-y-3" aria-busy="true" aria-label="Loading advisories">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="p-4 rounded-lg bg-slate-950/60 border border-slate-800 animate-pulse space-y-2.5"
            >
              <div className="h-3.5 w-48 bg-slate-800 rounded" />
              <div className="h-4 w-4/5 bg-slate-800 rounded" />
              <div className="h-3 w-full bg-slate-800/80 rounded" />
            </div>
          ))}
        </div>
      ) : filteredAdvisories.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 px-4 text-center bg-slate-950/50 border border-slate-800/80 rounded-lg">
          <p className="text-sm font-medium text-slate-200">
            No advisories match your active filters.
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Try clearing the district filter or broadening your severity selection.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Clear all filters</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex-1 min-h-0 divide-y divide-slate-800/90 max-h-[520px] lg:max-h-[560px] overflow-y-auto pr-1">
          {filteredAdvisories.map((advisory) => {
            const agency = AGENCY_METADATA[advisory.source];
            const sev = SEVERITY_STYLES[advisory.severity];
            const SeverityIcon = sev.Icon;
            const isNew = newAdvisoryIds.has(advisory.id);

            return (
              <article
                key={advisory.id}
                className="py-4 first:pt-1 last:pb-1 flex flex-col gap-2"
              >
                {/* Top metadata + severity */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                    <span className="font-semibold text-sky-400">{agency.shortName}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <time
                      dateTime={advisory.published_at}
                      className="font-mono tabular-nums text-slate-400"
                    >
                      {formatTimestamp(advisory.published_at)}
                    </time>
                    {isNew && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="px-1.5 py-0.5 text-[10px] font-semibold tracking-wide bg-sky-500/20 text-sky-300 border border-sky-400/40 rounded">
                          NEW
                        </span>
                      </>
                    )}
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border whitespace-nowrap shrink-0 ${sev.badgeClass}`}
                  >
                    <SeverityIcon className="w-3 h-3" aria-hidden="true" />
                    <span>{sev.label}</span>
                  </span>
                </div>

                {/* Title */}
                <h3 className="text-[15px] font-semibold text-slate-100 leading-snug">
                  {advisory.title}
                </h3>

                {/* Summary */}
                {advisory.summary && (
                  <p className="text-xs sm:text-[13px] text-slate-300 leading-relaxed">
                    {advisory.summary}
                  </p>
                )}

                {/* Districts + Official Source Link */}
                <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    {advisory.districts.length > 0 ? (
                      [...new Set(advisory.districts)].map((dist) => {
                        const isSelected = selectedDistrict === dist;
                        return (
                          <button
                            key={`${advisory.id}-${dist}`}
                            type="button"
                            onClick={() => onChangeDistrict(isSelected ? null : dist)}
                            className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                                : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700 hover:text-white'
                            }`}
                          >
                            {dist}
                          </button>
                        );
                      })
                    ) : (
                      <span className="text-slate-500">Islandwide</span>
                    )}
                  </div>

                  <a
                    href={sanitizeExternalUrl(
                      advisory.source_url,
                      agency.directReportsUrl || agency.officialUrl
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-md hover:bg-sky-500/20 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      {
                        describeOfficialLink(
                          sanitizeExternalUrl(
                            advisory.source_url,
                            agency.directReportsUrl || agency.officialUrl
                          )
                        ).label
                      }
                    </span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
