import React, { useMemo, useState } from 'react';
import { Package, MapPin, ShieldAlert, Sparkles, Clock, Truck, X } from 'lucide-react';
import { CITY_MAP, formatGbp, generateFreightMarket } from '../data/europeNetwork';
import { ActiveJobState, FreightJob } from '../types/game';

interface FreightMarketModalProps {
  currentCityId: string;
  playerLevel: number;
  balanceGbp: number;
  activeJob: ActiveJobState | null;
  onAcceptJob: (job: FreightJob) => void;
  onCancelJob: () => void;
  onClose: () => void;
}

export const FreightMarketModal: React.FC<FreightMarketModalProps> = ({
  currentCityId,
  playerLevel,
  balanceGbp,
  activeJob,
  onAcceptJob,
  onCancelJob,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | 'uk' | 'europe' | 'highpay'>('all');
  const currentCity = CITY_MAP[currentCityId] ?? CITY_MAP['london'];

  const jobs = useMemo(() => {
    return generateFreightMarket(currentCity.id, playerLevel);
  }, [currentCity.id, playerLevel]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      const dest = CITY_MAP[job.destinationCityId];
      if (!dest) return false;
      if (filter === 'uk') return dest.countryCode === 'UK' || dest.countryCode === 'IE';
      if (filter === 'europe') return dest.countryCode !== 'UK' && dest.countryCode !== 'IE';
      if (filter === 'highpay') return job.payoutGbp >= 2500 || job.fragile || job.adrHazardous;
      return true;
    });
  }, [jobs, filter]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/88 p-4">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-lg border border-slate-700 bg-[#121822] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0d121a]">
          <div>
            <div className="flex items-center gap-2.5">
              <Package className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-bold tracking-wide text-slate-100 uppercase">
                Freight Market — {currentCity.name} Depot
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              All haulage contracts settled in Pound Sterling (£) · Balance:{' '}
              <span className="text-emerald-400 font-semibold tabular-nums">{formatGbp(balanceGbp, true)}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Job Banner */}
        {activeJob && (
          <div className="px-6 py-3 bg-amber-950/50 border-b border-amber-700/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Truck className="w-5 h-5 text-amber-400" />
              <div className="text-sm">
                <span className="text-amber-300 font-semibold">Active Contract:</span>{' '}
                <span className="text-slate-100">{activeJob.job.cargoName}</span>{' '}
                <span className="text-slate-400">
                  ({CITY_MAP[activeJob.job.originCityId]?.name} → {CITY_MAP[activeJob.job.destinationCityId]?.name})
                </span>
              </div>
            </div>
            <button
              onClick={onCancelJob}
              className="px-3 py-1.5 text-xs font-semibold rounded bg-red-900/60 hover:bg-red-800 text-red-200 border border-red-700/60 cursor-pointer"
            >
              Abandon Job (-£250 Penalty)
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-slate-800 bg-[#151c27]">
          {(
            [
              ['all', 'All Contracts'],
              ['uk', 'UK & Ireland'],
              ['europe', 'Continental Europe'],
              ['highpay', 'High-Value / ADR'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
                filter === id
                  ? 'bg-emerald-600 text-white border-emerald-500'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Contract List */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredJobs.length === 0 ? (
            <div className="col-span-full text-center py-12 text-slate-400 text-sm">
              No contracts match this filter from {currentCity.name}. Try All Contracts.
            </div>
          ) : (
            filteredJobs.map((job) => {
              const dest = CITY_MAP[job.destinationCityId];
              const miles = Math.round(job.distanceKm * 0.621371);
              const estFuelGbp = Math.round(job.distanceKm * 0.36 * currentCity.fuelPriceGbp);
              return (
                <div
                  key={job.id}
                  className="rounded-lg border border-slate-700/80 bg-[#18202c] p-4 flex flex-col justify-between gap-3 hover:border-emerald-500/60 transition-colors"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-base font-bold text-slate-100">{job.cargoName}</div>
                        <div className="text-xs text-slate-400">
                          {job.companyName} · {job.weightTonnes}t {job.trailerStyle.toUpperCase()}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xl font-extrabold text-emerald-400 tabular-nums">
                          {formatGbp(job.payoutGbp)}
                        </div>
                        <div className="text-[11px] text-emerald-300/80 tabular-nums">
                          +{formatGbp(job.bonusPayoutGbp)} on-time bonus
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-200 bg-[#111720] px-3 py-2 rounded border border-slate-800">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span className="font-semibold">{currentCity.name}</span>
                      <span className="text-slate-500">({currentCity.countryCode})</span>
                      <span className="text-slate-500 mx-1">→</span>
                      <span className="font-semibold">{dest.name}</span>
                      <span className="text-slate-500">({dest.countryCode})</span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="tabular-nums">
                        {miles.toLocaleString('en-GB')} mi ({job.distanceKm.toLocaleString('en-GB')} km)
                      </span>
                      <span>·</span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {Math.ceil(job.deadlineSeconds / 60)} min limit
                      </span>
                      <span>·</span>
                      <span className="tabular-nums text-amber-300/90">Est. Diesel {formatGbp(estFuelGbp)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                    <div className="flex items-center gap-2">
                      {job.fragile && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800">
                          <Sparkles className="w-3 h-3" /> Fragile
                        </span>
                      )}
                      {job.adrHazardous && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-800">
                          <ShieldAlert className="w-3 h-3" /> ADR
                        </span>
                      )}
                    </div>
                    <button
                      disabled={Boolean(activeJob)}
                      onClick={() => onAcceptJob(job)}
                      className={`px-4 py-1.5 rounded text-xs font-bold uppercase tracking-wide transition-colors ${
                        activeJob
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                      }`}
                    >
                      {activeJob ? 'Finish Current Job' : 'Accept Contract'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
