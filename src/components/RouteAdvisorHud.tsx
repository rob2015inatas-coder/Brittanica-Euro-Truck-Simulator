import React, { useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Fuel,
  Gauge,
  Lightbulb,
  Map as MapIcon,
  Moon,
  Package,
  Pause,
  Sun,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { CITIES, CITY_MAP, formatGbp, ROADS } from '../data/europeNetwork';
import { ActiveAlert, ActiveJobState, CareerState, TruckTelemetry } from '../types/game';
import { TruckEngineActions } from './TruckCanvas';

interface RouteAdvisorHudProps {
  telemetry: TruckTelemetry | null;
  career: CareerState;
  activeJob: ActiveJobState | null;
  alerts: ActiveAlert[];
  actions: TruckEngineActions | null;
  onOpenMarket: () => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onOpenPause: () => void;
  onToggleMute: () => void;
}

export const RouteAdvisorHud: React.FC<RouteAdvisorHudProps> = ({
  telemetry,
  career,
  activeJob,
  alerts,
  actions,
  onOpenMarket,
  onOpenMap,
  onOpenGarage,
  onOpenPause,
  onToggleMute,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const isUk = telemetry ? telemetry.trafficSide === 'left' : true;
  const speedDisplay = telemetry
    ? Math.round(isUk ? telemetry.speedKmh * 0.621371 : telemetry.speedKmh)
    : 0;
  const limitDisplay = telemetry
    ? Math.round(isUk ? telemetry.speedLimitKmh * 0.621371 : telemetry.speedLimitKmh)
    : 60;
  const maxSpeedDisplay = telemetry
    ? Math.round(isUk ? telemetry.maxSpeedKmh * 0.621371 : telemetry.maxSpeedKmh)
    : 60;
  const speedUnit = isUk ? 'MPH' : 'KM/H';
  const speeding = speedDisplay > limitDisplay + 4;

  // Mini GPS Radar lines relative to player heading
  const miniRadar = useMemo(() => {
    if (!telemetry) return { roads: [], cities: [] };
    const range = 2600;
    const px = telemetry.posX;
    const pz = telemetry.posZ;
    const cosH = Math.cos(telemetry.headingRad);
    const sinH = Math.sin(telemetry.headingRad);

    const project = (wx: number, wz: number) => {
      const dx = wx - px;
      const dz = wz - pz;
      // Rotate world point into truck-local space (forward = -Z -> up on radar)
      const lx = dx * cosH - dz * sinH;
      const lz = dx * sinH + dz * cosH;
      return {
        rx: 75 + (lx / range) * 70,
        ry: 62 + (lz / range) * 70,
      };
    };

    const routeSet = new Set<string>();
    if (activeJob) {
      for (let i = 0; i < activeJob.routeCityIds.length - 1; i++) {
        routeSet.add(`${activeJob.routeCityIds[i]}_${activeJob.routeCityIds[i + 1]}`);
        routeSet.add(`${activeJob.routeCityIds[i + 1]}_${activeJob.routeCityIds[i]}`);
      }
    }

    const roads = ROADS.filter((r) => {
      const a = CITY_MAP[r.from];
      const b = CITY_MAP[r.to];
      return (
        Math.hypot(a.x - px, a.z - pz) < range * 1.6 ||
        Math.hypot(b.x - px, b.z - pz) < range * 1.6
      );
    }).map((r) => ({
      id: r.id,
      isFerry: r.isFerry,
      isRoute: routeSet.has(`${r.from}_${r.to}`),
      pts: r.waypoints
        .map(([wx, wz]) => {
          const { rx, ry } = project(wx, wz);
          return `${rx.toFixed(1)},${ry.toFixed(1)}`;
        })
        .join(' '),
    }));

    const cities = CITIES.filter((c) => Math.hypot(c.x - px, c.z - pz) < range * 1.3).map((c) => ({
      id: c.id,
      name: c.name,
      isDest: activeJob?.job.destinationCityId === c.id,
      ...project(c.x, c.z),
    }));

    return { roads, cities };
  }, [telemetry, activeJob]);

  const fuelPct = telemetry ? Math.round((telemetry.fuelLitres / Math.max(1, telemetry.maxFuelLitres)) * 100) : 100;
  const rawHour = telemetry?.timeOfDayHours ?? career.timeOfDayHours;
  const normHour = ((rawHour % 24) + 24) % 24;
  const clockH = Math.floor(normHour);
  const clockM = Math.floor((normHour - clockH) * 60);
  const clockStr = `${String(clockH).padStart(2, '0')}:${String(clockM).padStart(2, '0')}`;
  const isNightTime = normHour >= 19 || normHour < 6;
  const phaseLabel =
    normHour >= 5.5 && normHour < 8
      ? 'Dawn'
      : normHour >= 8 && normHour < 17
      ? 'Day'
      : normHour >= 17 && normHour < 20
      ? 'Dusk'
      : 'Night';

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4">
      {/* Top Row: Left Economy & Region Badge + Center Alerts + Right Pause */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Wallet, Region & Dynamic Clock */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-md border border-slate-700/80 bg-[#0d131c]/90 px-3.5 py-2 shadow-lg">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              {career.companyName} · Lvl {career.level}
            </div>
            <div className="text-lg font-extrabold text-emerald-400 tabular-nums leading-tight">
              {formatGbp(career.balanceGbp, true)}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-700/80" />
          <div className="text-xs">
            <div className="font-bold text-slate-100">
              {telemetry ? `${telemetry.nearestCity.name}, ${telemetry.nearestCity.countryCode}` : 'London, UK'}
            </div>
            <div className={`text-[11px] font-semibold ${isUk ? 'text-sky-300' : 'text-amber-300'}`}>
              {isUk ? 'Drive Left (UK/IE · MPH)' : 'Drive Right (EU · KM/H)'}
            </div>
          </div>
          <div className="h-8 w-px bg-slate-700/80" />
          <div className="flex items-center gap-1.5 text-xs">
            {isNightTime ? (
              <Moon className="w-3.5 h-3.5 text-sky-300" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            )}
            <div>
              <div className="font-bold text-slate-100 tabular-nums leading-tight">{clockStr}</div>
              <div className="text-[10px] text-slate-400 font-semibold">{phaseLabel}</div>
            </div>
          </div>
        </div>

        {/* Top-Center Contextual Triggers & Fines */}
        <div className="flex flex-col items-center gap-2 max-w-md">
          {telemetry?.atPickupBay && (
            <button
              onClick={() => actions?.triggerInteract()}
              className="pointer-events-auto px-4 py-2 rounded-md border border-emerald-400 bg-emerald-900/95 text-emerald-100 text-xs font-bold shadow-lg cursor-pointer"
            >
              Depot Pickup Bay · Press ENTER or Click to Hitch Trailer
            </button>
          )}
          {telemetry?.atDeliveryBay && (
            <button
              onClick={() => actions?.triggerInteract()}
              className="pointer-events-auto px-4 py-2 rounded-md border border-emerald-400 bg-emerald-800/95 text-white text-xs font-bold shadow-lg cursor-pointer"
            >
              Delivery Bay Reached · Press ENTER or Click to Unload & Collect {formatGbp(activeJob?.job.payoutGbp ?? 0)}
            </button>
          )}
          {telemetry?.atFuelStation && (
            <button
              onClick={() => actions?.refuelStep(60)}
              className="pointer-events-auto px-4 py-2 rounded-md border border-amber-400 bg-amber-950/95 text-amber-100 text-xs font-bold shadow-lg cursor-pointer"
            >
              Britannia Diesel ({formatGbp(telemetry.fuelStationPriceGbp, true)}/L) · Hold ENTER or Click (+60L)
            </button>
          )}
          {telemetry?.nearbyFerry && (
            <button
              onClick={() => actions?.triggerInteract()}
              className="pointer-events-auto px-4 py-2 rounded-md border border-sky-400 bg-sky-950/95 text-sky-100 text-xs font-bold shadow-lg cursor-pointer"
            >
              {telemetry.nearbyFerry.crossingName} ({formatGbp(telemetry.nearbyFerry.fareGbp)}) · Press ENTER to Board
            </button>
          )}
          {telemetry?.atGarage && (
            <button
              onClick={onOpenGarage}
              className="pointer-events-auto px-4 py-2 rounded-md border border-blue-400 bg-blue-950/95 text-blue-100 text-xs font-bold shadow-lg cursor-pointer"
            >
              Service Garage · Press ENTER or Click for Repair & Dealership
            </button>
          )}

          {alerts.map((al) => (
            <div
              key={al.id}
              className={`px-4 py-2 rounded-md border text-xs font-semibold shadow-lg text-center ${
                al.type === 'fine'
                  ? 'border-red-500 bg-red-950/95 text-red-100'
                  : al.type === 'border'
                  ? 'border-sky-500 bg-sky-950/95 text-sky-100'
                  : 'border-emerald-500 bg-[#0d1814]/95 text-emerald-100'
              }`}
            >
              <div className="font-bold">
                {al.title}{' '}
                {al.amountGbp !== undefined && (
                  <span className="text-red-300 tabular-nums">(-{formatGbp(al.amountGbp)})</span>
                )}
              </div>
              <div className="text-[11px] opacity-90">{al.message}</div>
            </div>
          ))}
        </div>

        {/* Top-Right Quick Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onToggleMute}
            className="p-2 rounded-md border border-slate-700/80 bg-[#0d131c]/90 hover:bg-slate-800 text-slate-200 cursor-pointer"
            title="Toggle Audio"
          >
            {career.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
          <button
            onClick={onOpenPause}
            className="px-3 py-2 rounded-md border border-slate-700/80 bg-[#0d131c]/90 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" /> Menu
          </button>
        </div>
      </div>

      {/* Bottom Row: Collapsible Bottom-Center Dock + Bottom-Right ETS2 Route Advisor */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left Subtle Key Hints */}
        <div className="hidden lg:block rounded border border-slate-800/80 bg-[#0c1118]/85 px-3 py-1.5 text-[11px] text-slate-400">
          WASD Drive · Space Brake · C Camera ({telemetry?.cameraMode.toUpperCase() ?? 'CHASE'}) · Q/E Ind · L Lights · R Cruise · Enter Action
        </div>

        {/* Bottom-Center Collapsible Control Dock */}
        <div className="pointer-events-auto flex flex-col items-center mx-auto">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-3 py-0.5 rounded-t border border-b-0 border-slate-700 bg-[#0e141e]/95 text-[10px] font-semibold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {dockCollapsed ? 'Show Controls' : 'Hide Controls'}
          </button>

          {!dockCollapsed && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-md border border-slate-700/90 bg-[#0d131c]/95 px-2.5 py-2 shadow-xl">
              <button
                onClick={() => actions?.toggleCamera()}
                className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title="Toggle Cab / Chase / Hood Camera (C)"
              >
                <Camera className="w-3.5 h-3.5 text-sky-400" />
                <span>{telemetry?.cameraMode === 'cab' ? 'Cab View' : telemetry?.cameraMode === 'chase' ? 'Chase' : telemetry?.cameraMode === 'hood' ? 'Hood' : 'Orbit'}</span>
              </button>

              <button
                onClick={() => actions?.toggleHeadlights()}
                className={`p-1.5 rounded border cursor-pointer ${
                  telemetry?.headlights
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
                title="Headlights (L)"
              >
                <Lightbulb className="w-4 h-4" />
              </button>

              <button
                onClick={() => actions?.toggleWipers()}
                className={`p-1.5 rounded border cursor-pointer ${
                  telemetry?.wipers
                    ? 'bg-sky-500/20 border-sky-500/60 text-sky-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
                title="Windscreen Wipers (P)"
              >
                <CloudRain className="w-4 h-4" />
              </button>

              <button
                onClick={() => actions?.toggleCruiseControl()}
                className={`px-2 py-1.5 rounded border text-xs font-bold tabular-nums cursor-pointer ${
                  telemetry?.cruiseControlKmh
                    ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
                title="Cruise Control (R)"
              >
                CC
              </button>

              <div className="h-5 w-px bg-slate-700 mx-0.5" />

              <button
                onClick={onOpenMarket}
                className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                title="Freight Market (J)"
              >
                <Package className="w-3.5 h-3.5" /> Freight
              </button>

              <button
                onClick={onOpenMap}
                className="px-2.5 py-1.5 rounded bg-sky-700 hover:bg-sky-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                title="UK & Europe Atlas (M)"
              >
                <MapIcon className="w-3.5 h-3.5" /> Map
              </button>

              <button
                onClick={onOpenGarage}
                className="px-2.5 py-1.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                title="Garage & Dealership (G)"
              >
                <Wrench className="w-3.5 h-3.5" /> Garage
              </button>
            </div>
          )}
        </div>

        {/* Bottom-Right ETS2 Route Advisor & Telemetry Cluster */}
        <div className="pointer-events-auto w-76 rounded-lg border border-slate-700/90 bg-[#0c121a]/95 p-3 shadow-2xl space-y-2.5">
          {/* Top Bar: Speed + Limit + Gear + Sat-Nav */}
          <div className="flex items-center gap-3">
            {/* Mini Sat-Nav Radar */}
            <div className="relative w-[150px] h-[108px] rounded border border-slate-700 bg-[#091826] overflow-hidden shrink-0">
              <svg viewBox="0 0 150 108" className="w-full h-full">
                {miniRadar.roads.map((r) => (
                  <polyline
                    key={r.id}
                    points={r.pts}
                    fill="none"
                    stroke={r.isRoute ? '#10b981' : r.isFerry ? '#38bdf8' : '#475569'}
                    strokeWidth={r.isRoute ? 3.2 : 1.8}
                    strokeDasharray={r.isFerry ? '3,3' : undefined}
                  />
                ))}
                {miniRadar.cities.map((c) => (
                  <circle
                    key={c.id}
                    cx={c.rx}
                    cy={c.ry}
                    r={c.isDest ? 4.2 : 2.6}
                    fill={c.isDest ? '#10b981' : '#e2e8f0'}
                  />
                ))}
                {/* Player Chevron */}
                <polygon points="75,54 80,66 75,63 70,66" fill="#f59e0b" />
              </svg>
              {activeJob && telemetry && (
                <div className="absolute bottom-1 left-1 right-1 flex items-center justify-between text-[10px] font-bold text-emerald-300 bg-[#09121b]/85 px-1.5 py-0.5 rounded">
                  <span className="truncate">{CITY_MAP[activeJob.job.destinationCityId]?.name}</span>
                  <span className="tabular-nums shrink-0">{telemetry.distanceRemainingKm} km</span>
                </div>
              )}
            </div>

            {/* Speed & Gear Cluster */}
            <div className="flex-1 flex flex-col justify-between h-[108px]">
              <div className="flex items-center justify-between">
                <div>
                  <div className={`text-3xl font-black tabular-nums leading-none ${speeding ? 'text-red-400' : 'text-slate-100'}`}>
                    {speedDisplay}
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 mt-0.5">
                    {speedUnit} <span className="text-slate-500">· MAX {maxSpeedDisplay}</span>
                  </div>
                </div>
                <div
                  className={`w-9 h-9 rounded-full border-2 flex items-center justify-center text-xs font-extrabold tabular-nums ${
                    speeding ? 'border-red-500 bg-red-950 text-red-200' : 'border-red-500 bg-white text-slate-900'
                  }`}
                  title="Local Speed Limit"
                >
                  {limitDisplay}
                </div>
              </div>

              <div className="flex items-center justify-between bg-[#131c28] rounded px-2 py-1 border border-slate-800">
                <span className="text-xs font-extrabold text-emerald-400 tabular-nums">
                  {telemetry?.gearLabel ?? 'D1'}
                </span>
                <span className="text-[11px] font-mono text-slate-300 tabular-nums">
                  {Math.round(telemetry?.rpm ?? 680)} rpm
                </span>
              </div>

              {/* Fuel & Wear Micro Bars */}
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[10px]">
                  <Fuel className={`w-3 h-3 ${fuelPct < 20 ? 'text-red-400' : 'text-amber-400'}`} />
                  <div className="flex-1 h-1.5 bg-slate-800 rounded overflow-hidden">
                    <div
                      className={`h-full ${fuelPct < 20 ? 'bg-red-500' : 'bg-amber-400'}`}
                      style={{ width: `${fuelPct}%` }}
                    />
                  </div>
                  <span className="tabular-nums text-slate-300 w-7 text-right">{fuelPct}%</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px]">
                  <Gauge className="w-3 h-3 text-sky-400" />
                  <div className="flex-1 h-1.5 bg-slate-800 rounded overflow-hidden">
                    <div
                      className="h-full bg-rose-500"
                      style={{ width: `${Math.min(100, Math.round(telemetry?.damagePct ?? 0))}%` }}
                    />
                  </div>
                  <span className="tabular-nums text-slate-300 w-7 text-right">
                    {Math.round(telemetry?.damagePct ?? 0)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Active Job Footer Strip */}
          {activeJob ? (
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
              <div className="truncate pr-2">
                <span className="text-slate-400">
                  {activeJob.trailerAttached ? 'Delivering: ' : 'Pick Up Trailer: '}
                </span>
                <span className="font-semibold text-slate-100">{activeJob.job.cargoName}</span>
              </div>
              <span className="font-bold text-emerald-400 tabular-nums shrink-0">
                {formatGbp(activeJob.job.payoutGbp)}
              </span>
            </div>
          ) : (
            <button
              onClick={onOpenMarket}
              className="w-full py-1.5 rounded bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" /> No Active Freight · Open Market
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
