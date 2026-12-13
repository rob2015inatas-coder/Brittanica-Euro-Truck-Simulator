import React from 'react';
import { Award, MapPin, Play, RotateCcw, Ship, Truck, Wrench, Package, Map as MapIcon } from 'lucide-react';
import { CITY_MAP, formatGbp } from '../data/europeNetwork';
import { CareerState, DeliverySummary, FerryPrompt } from '../types/game';

interface TitleScreenProps {
  career: CareerState;
  onStartDriving: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ career, onStartDriving }) => {
  const currentCity = CITY_MAP[career.currentCityId] ?? CITY_MAP['london'];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-8 md:p-14 pointer-events-none bg-gradient-to-r from-[#090d14]/88 via-[#090d14]/45 to-transparent">
      {/* Top Left Brand Lockup */}
      <div className="max-w-xl space-y-5 pointer-events-auto">
        <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded border border-emerald-500/40 bg-[#0d1715]/90">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <rect x="2" y="4" width="20" height="16" rx="2" stroke="#10B981" strokeWidth="2" />
            <text x="12" y="16" textAnchor="middle" fill="#34D399" fontSize="12" fontWeight="900">
              £
            </text>
          </svg>
          <span className="text-xs font-bold tracking-widest uppercase text-emerald-300">
            Pound Sterling (£) Haulage Edition
          </span>
        </div>

        <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white leading-[1.05]">
          BRITANNIA &amp; EURO
          <span className="block text-emerald-400">TRUCK SIMULATOR</span>
        </h1>

        <p className="text-sm md:text-base text-slate-300 max-w-md leading-relaxed">
          Haul freight across all 48 UK, Irish, and European hubs. Switch seamlessly between your
          right-hand-drive cab and chase cam, cross the Channel Tunnel, obey regional traffic rules,
          and build your Pound Sterling (£) haulage empire.
        </p>

        {/* Career Snapshot */}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <div className="rounded border border-slate-700/80 bg-[#0f1621]/90 px-4 py-2">
            <div className="text-[10px] uppercase text-slate-400 font-semibold">Company Balance</div>
            <div className="text-lg font-extrabold text-emerald-400 tabular-nums">
              {formatGbp(career.balanceGbp, true)}
            </div>
          </div>
          <div className="rounded border border-slate-700/80 bg-[#0f1621]/90 px-4 py-2">
            <div className="text-[10px] uppercase text-slate-400 font-semibold">Current Hub</div>
            <div className="text-sm font-bold text-slate-100 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              {currentCity.name}, {currentCity.countryCode}
            </div>
          </div>
          <div className="rounded border border-slate-700/80 bg-[#0f1621]/90 px-4 py-2">
            <div className="text-[10px] uppercase text-slate-400 font-semibold">Deliveries</div>
            <div className="text-sm font-bold text-slate-100 tabular-nums mt-0.5">
              {career.completedJobs} Completed · Lvl {career.level}
            </div>
          </div>
        </div>

        {/* Start CTA */}
        <div className="pt-2">
          <button
            onClick={onStartDriving}
            className="inline-flex items-center gap-3 px-8 py-4 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-base tracking-wide uppercase shadow-xl transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" /> Start Driving
          </button>
        </div>
      </div>

      {/* Single Flat Control Hint Line */}
      <div className="text-xs text-slate-300 font-medium tracking-wide">
        WASD Drive · Space Air-Brake · C Cab / Chase Toggle · J Freight Market · M UK &amp; Europe Atlas · G Service Garage
      </div>
    </div>
  );
};

interface FerryModalProps {
  prompt: FerryPrompt;
  balanceGbp: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const FerryCrossingModal: React.FC<FerryModalProps> = ({
  prompt,
  balanceGbp,
  onConfirm,
  onCancel,
}) => {
  const canAfford = balanceGbp >= prompt.fareGbp;
  const sideChanges = prompt.fromCity.trafficSide !== prompt.toCity.trafficSide;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080c12]/88 p-4">
      <div className="w-full max-w-md rounded-lg border border-sky-700/70 bg-[#111824] p-6 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-sky-900/60 border border-sky-700">
            <Ship className="w-6 h-6 text-sky-300" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-100">{prompt.crossingName}</h3>
            <p className="text-xs text-slate-400">
              {prompt.fromCity.name} ({prompt.fromCity.countryCode}) → {prompt.toCity.name} ({prompt.toCity.countryCode})
            </p>
          </div>
        </div>

        <div className="rounded bg-[#0b1018] border border-slate-800 p-3.5 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">Heavy Goods Crossing Fare:</span>
            <span className="text-base font-extrabold text-emerald-400 tabular-nums">
              {formatGbp(prompt.fareGbp)}
            </span>
          </div>
          {sideChanges && (
            <div className="pt-2 border-t border-slate-800 text-amber-300 font-semibold">
              Traffic Transition: {prompt.toCity.trafficSide === 'right' ? 'Switch to RIGHT-HAND driving on arrival' : 'Switch to LEFT-HAND driving on arrival'}
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-1">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase cursor-pointer"
          >
            Stay in Port
          </button>
          <button
            disabled={!canAfford}
            onClick={onConfirm}
            className="flex-1 py-2.5 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold uppercase cursor-pointer"
          >
            {canAfford ? `Board (${formatGbp(prompt.fareGbp)})` : 'Insufficient £'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface DeliveryModalProps {
  summary: DeliverySummary;
  onContinue: () => void;
}

export const DeliverySummaryModal: React.FC<DeliveryModalProps> = ({ summary, onContinue }) => {
  const origin = CITY_MAP[summary.job.originCityId];
  const dest = CITY_MAP[summary.job.destinationCityId];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080c12]/90 p-4">
      <div className="w-full max-w-lg rounded-lg border border-emerald-600/70 bg-[#111923] p-6 shadow-2xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-lg bg-emerald-900/50 border border-emerald-600/60">
            <Award className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-white uppercase tracking-wide">Delivery Completed</h2>
            <p className="text-xs text-slate-400">
              {summary.job.cargoName} · {origin?.name} → {dest?.name}
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-[#0b1018] border border-slate-800 p-4 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-400">Base Freight Contract</span>
            <span className="font-semibold text-slate-100 tabular-nums">{formatGbp(summary.basePayGbp)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">On-Time Express Bonus</span>
            <span className="font-semibold text-emerald-400 tabular-nums">+{formatGbp(summary.timeBonusGbp)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Careful Handling Bonus</span>
            <span className="font-semibold text-emerald-400 tabular-nums">+{formatGbp(summary.precisionBonusGbp)}</span>
          </div>
          {summary.damagePenaltyGbp > 0 && (
            <div className="flex justify-between">
              <span className="text-rose-400">Cargo Damage ({summary.cargoDamagePct.toFixed(1)}%)</span>
              <span className="font-semibold text-rose-400 tabular-nums">-{formatGbp(summary.damagePenaltyGbp)}</span>
            </div>
          )}
          <div className="pt-2.5 border-t border-slate-700 flex justify-between items-baseline">
            <span className="font-bold text-slate-200 uppercase text-xs tracking-wider">Net Sterling Payout</span>
            <span className="text-2xl font-black text-emerald-400 tabular-nums">
              {formatGbp(summary.netPayoutGbp)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400 px-1">
          <span>XP Earned: <strong className="text-sky-300">+{summary.xpEarned} XP</strong></span>
          <span>Driving Time: <strong className="text-slate-200 tabular-nums">{Math.round(summary.elapsedSeconds)}s</strong></span>
        </div>

        <button
          onClick={onContinue}
          className="w-full py-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm uppercase tracking-wide cursor-pointer"
        >
          Collect Payment &amp; Continue
        </button>
      </div>
    </div>
  );
};

interface PauseModalProps {
  onResume: () => void;
  onOpenMarket: () => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onResetCareer: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onOpenMarket,
  onOpenMap,
  onOpenGarage,
  onResetCareer,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#080c12]/88 p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-700 bg-[#121822] p-6 shadow-2xl space-y-3">
        <div className="flex items-center gap-2.5 pb-2 border-b border-slate-800">
          <Truck className="w-5 h-5 text-emerald-400" />
          <h2 className="text-lg font-bold text-white uppercase tracking-wide">Haulage Pause Menu</h2>
        </div>

        <button
          onClick={onResume}
          className="w-full py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase cursor-pointer"
        >
          Resume Driving (Esc)
        </button>
        <button
          onClick={onOpenMarket}
          className="w-full py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase flex items-center justify-center gap-2 cursor-pointer"
        >
          <Package className="w-4 h-4 text-emerald-400" /> Freight Market (J)
        </button>
        <button
          onClick={onOpenMap}
          className="w-full py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase flex items-center justify-center gap-2 cursor-pointer"
        >
          <MapIcon className="w-4 h-4 text-sky-400" /> UK &amp; Europe Atlas (M)
        </button>
        <button
          onClick={onOpenGarage}
          className="w-full py-2.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold uppercase flex items-center justify-center gap-2 cursor-pointer"
        >
          <Wrench className="w-4 h-4 text-amber-400" /> Service Garage (G)
        </button>

        <div className="pt-2 border-t border-slate-800">
          <button
            onClick={onResetCareer}
            className="w-full py-2 rounded bg-red-950/60 hover:bg-red-900/80 border border-red-800/60 text-red-300 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Start New Career (£15,000)
          </button>
        </div>
      </div>
    </div>
  );
};
