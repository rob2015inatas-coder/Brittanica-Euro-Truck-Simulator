import React from 'react';
import { Wrench, Fuel, Gauge, Palette, Truck, Check, X } from 'lucide-react';
import { formatGbp, TRUCK_CATALOG } from '../data/europeNetwork';
import { CareerState } from '../types/game';

interface GarageModalProps {
  career: CareerState;
  damagePct: number;
  fuelLitres: number;
  maxFuelLitres: number;
  localFuelPriceGbp: number;
  onRepair: (costGbp: number) => void;
  onRefuelFull: (litres: number, costGbp: number) => void;
  onPaintChange: (hex: string, costGbp: number) => void;
  onBuyTruck: (specId: string) => void;
  onSelectTruck: (uid: string) => void;
  onToggleManualGearbox: () => void;
  onSetTimeOfDay: (hour: number) => void;
  onClose: () => void;
}

const PAINT_SWATCHES = [
  { name: 'British Racing Blue', hex: '#1e3a8a' },
  { name: 'Royal Crimson', hex: '#b91c1c' },
  { name: 'Caledonian Emerald', hex: '#065f46' },
  { name: 'Silver Sovereign', hex: '#64748b' },
  { name: 'Midnight Obsidian', hex: '#18181b' },
  { name: 'Highland Amber', hex: '#b45309' },
];

export const GarageModal: React.FC<GarageModalProps> = ({
  career,
  damagePct,
  fuelLitres,
  maxFuelLitres,
  localFuelPriceGbp,
  onRepair,
  onRefuelFull,
  onPaintChange,
  onBuyTruck,
  onSelectTruck,
  onToggleManualGearbox,
  onSetTimeOfDay,
  onClose,
}) => {
  const activeTruck = career.ownedTrucks.find((t) => t.uid === career.activeTruckUid) ?? career.ownedTrucks[0];
  const activeSpec = TRUCK_CATALOG.find((s) => s.id === activeTruck.specId) ?? TRUCK_CATALOG[0];

  const repairCostGbp = Math.round(damagePct * 65);
  const fuelNeeded = Math.max(0, maxFuelLitres - fuelLitres);
  const fuelCostGbp = Math.round(fuelNeeded * localFuelPriceGbp);
  const paintCost = 1200;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080c12]/90 p-4">
      <div className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-lg border border-slate-700 bg-[#121822] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0d121a]">
          <div className="flex items-center gap-3">
            <Wrench className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-lg font-bold text-slate-100 uppercase tracking-wide">
                Britannia Service Garage & Dealership
              </h2>
              <p className="text-xs text-slate-400">
                Active Rig: <span className="text-slate-200 font-semibold">{activeSpec.brand} {activeSpec.model}</span> ·
                Wallet: <span className="text-emerald-400 font-bold tabular-nums">{formatGbp(career.balanceGbp, true)}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Maintenance & Preferences */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-lg border border-slate-700/80 bg-[#18202c] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-sm font-bold text-slate-100">
                  <span className="flex items-center gap-2"><Wrench className="w-4 h-4 text-rose-400" /> Chassis Repair</span>
                  <span className="tabular-nums text-rose-300">{damagePct.toFixed(0)}% Wear</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">Restore engine, suspension & cab bodywork to 0% wear.</p>
              </div>
              <button
                disabled={damagePct < 1 || career.balanceGbp < repairCostGbp}
                onClick={() => onRepair(repairCostGbp)}
                className="mt-3 w-full py-2 rounded bg-sky-600 hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold uppercase cursor-pointer"
              >
                {damagePct < 1 ? 'No Repairs Needed' : `Repair All (${formatGbp(repairCostGbp)})`}
              </button>
            </div>

            <div className="rounded-lg border border-slate-700/80 bg-[#18202c] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-sm font-bold text-slate-100">
                  <span className="flex items-center gap-2"><Fuel className="w-4 h-4 text-amber-400" /> Top-Up Diesel</span>
                  <span className="tabular-nums text-amber-300">
                    {Math.round(fuelLitres)} / {Math.round(maxFuelLitres)} L
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Depot price: {formatGbp(localFuelPriceGbp, true)} per litre.
                </p>
              </div>
              <button
                disabled={fuelNeeded < 2 || career.balanceGbp < fuelCostGbp}
                onClick={() => onRefuelFull(fuelNeeded, fuelCostGbp)}
                className="mt-3 w-full py-2 rounded bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold uppercase cursor-pointer"
              >
                {fuelNeeded < 2 ? 'Tank Full' : `Fill Tank (${formatGbp(fuelCostGbp)})`}
              </button>
            </div>

            <div className="rounded-lg border border-slate-700/80 bg-[#18202c] p-4 space-y-3">
              <div className="text-sm font-bold text-slate-100">Transmission & Sky Time</div>
              <button
                onClick={onToggleManualGearbox}
                className="w-full py-1.5 px-3 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center justify-between cursor-pointer"
              >
                <span>Gearbox Mode:</span>
                <span className="text-emerald-400">{career.manualGearbox ? 'Manual (Shift/Ctrl)' : '12-Spd Automatic'}</span>
              </button>
              <div className="flex items-center gap-1.5">
                {[
                  ['Dawn', 6.5],
                  ['Noon', 13],
                  ['Dusk', 18.2],
                  ['Night', 22.5],
                ].map(([label, hr]) => (
                  <button
                    key={String(label)}
                    onClick={() => onSetTimeOfDay(Number(hr))}
                    className={`flex-1 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                      Math.abs(career.timeOfDayHours - Number(hr)) < 1.5
                        ? 'bg-sky-600 text-white border-sky-500'
                        : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Factory Specs & Livery */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-slate-700/80 bg-[#18202c] p-4 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                    <Gauge className="w-4 h-4 text-emerald-400" /> Factory Tractor Specification
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/70 text-[11px] font-bold text-emerald-300 tabular-nums">
                    {activeSpec.maxSpeedMph} MPH / {activeSpec.maxSpeedKmh} KM/H MAX
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Every chassis ships with a sealed factory speed limiter. To drive faster, purchase a higher-performance truck in the dealership below.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded bg-[#111720] border border-slate-800 p-2.5">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Top Speed</div>
                  <div className="text-sm font-extrabold text-emerald-400 tabular-nums">
                    {activeSpec.maxSpeedMph} MPH
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">{activeSpec.maxSpeedKmh} km/h</div>
                </div>
                <div className="rounded bg-[#111720] border border-slate-800 p-2.5">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Output</div>
                  <div className="text-sm font-extrabold text-slate-100 tabular-nums">
                    {activeSpec.basePowerBhp} bhp
                  </div>
                  <div className="text-[10px] text-slate-500 tabular-nums">{activeSpec.baseTorqueNm} Nm</div>
                </div>
                <div className="rounded bg-[#111720] border border-slate-800 p-2.5">
                  <div className="text-[10px] uppercase text-slate-400 font-semibold">Diesel Tank</div>
                  <div className="text-sm font-extrabold text-amber-300 tabular-nums">
                    {activeSpec.baseFuelLitres} L
                  </div>
                  <div className="text-[10px] text-slate-500">Factory Spec</div>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-700/80 bg-[#18202c] p-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                    <Palette className="w-4 h-4 text-sky-400" /> Cab Metallic Livery Respray
                  </div>
                  <span className="text-xs font-semibold text-emerald-400 tabular-nums">{formatGbp(paintCost)}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Apply custom clearcoat paint to your active tractor unit.
                </p>
                <div className="grid grid-cols-3 gap-2.5 mt-4">
                  {PAINT_SWATCHES.map((sw) => {
                    const selected = activeTruck.paintHex.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.hex}
                        disabled={selected || career.balanceGbp < paintCost}
                        onClick={() => onPaintChange(sw.hex, paintCost)}
                        className={`flex items-center gap-2 p-2 rounded border text-left text-xs transition-colors cursor-pointer ${
                          selected
                            ? 'border-emerald-500 bg-emerald-950/40 text-emerald-200'
                            : 'border-slate-700 bg-[#111720] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-sm shrink-0 border border-white/20"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span className="truncate">{sw.name.split(' ')[1] ?? sw.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Truck Dealership */}
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100 mb-3">
              <Truck className="w-4 h-4 text-amber-400" /> European & British Truck Dealership
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {TRUCK_CATALOG.map((spec) => {
                const ownedInstance = career.ownedTrucks.find((t) => t.specId === spec.id);
                const isActive = ownedInstance?.uid === activeTruck.uid;
                const locked = career.level < spec.minLevel;

                return (
                  <div
                    key={spec.id}
                    className={`rounded-lg border p-4 flex flex-col justify-between ${
                      isActive ? 'border-emerald-500 bg-[#162328]' : 'border-slate-700/80 bg-[#18202c]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-sm font-bold text-slate-100">
                            {spec.brand} {spec.model}
                          </div>
                          <div className="text-xs font-bold text-sky-300 tabular-nums mt-0.5">
                            Fixed Top Speed: {spec.maxSpeedMph} MPH ({spec.maxSpeedKmh} km/h)
                          </div>
                          <div className="text-xs text-slate-400">
                            {spec.basePowerBhp} bhp · {spec.baseTorqueNm} Nm · {spec.baseFuelLitres}L Tank
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-base font-extrabold text-emerald-400 tabular-nums">
                            {ownedInstance ? 'OWNED' : formatGbp(spec.priceGbp)}
                          </div>
                          {locked && !ownedInstance && (
                            <div className="text-[11px] text-amber-400">Requires Level {spec.minLevel}</div>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 mt-2">{spec.description}</p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-800 flex justify-end">
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                          <Check className="w-4 h-4" /> Active Tractor
                        </span>
                      ) : ownedInstance ? (
                        <button
                          onClick={() => onSelectTruck(ownedInstance.uid)}
                          className="px-4 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold uppercase cursor-pointer"
                        >
                          Drive This Truck
                        </button>
                      ) : (
                        <button
                          disabled={locked || career.balanceGbp < spec.priceGbp}
                          onClick={() => onBuyTruck(spec.id)}
                          className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold uppercase cursor-pointer"
                        >
                          Purchase ({formatGbp(spec.priceGbp)})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
