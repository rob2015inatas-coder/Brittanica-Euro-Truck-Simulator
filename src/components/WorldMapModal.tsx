import React, { useMemo, useState } from 'react';
import { Compass, Navigation, Ship, X, ZoomIn, ZoomOut } from 'lucide-react';
import { CITIES, CITY_MAP, formatGbp, ROADS } from '../data/europeNetwork';
import { ActiveJobState, CityNode } from '../types/game';

interface WorldMapModalProps {
  playerX: number;
  playerZ: number;
  playerHeadingRad: number;
  discoveredCities: string[];
  activeJob: ActiveJobState | null;
  balanceGbp: number;
  onQuickTravel: (cityId: string, costGbp: number) => void;
  onClose: () => void;
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  playerX,
  playerZ,
  playerHeadingRad,
  discoveredCities,
  activeJob,
  balanceGbp,
  onQuickTravel,
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });
  const [selectedCity, setSelectedCity] = useState<CityNode | null>(null);

  // Compute SVG view bounds covering all 48 UK & European cities
  const bounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const c of CITIES) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.z < minZ) minZ = c.z;
      if (c.z > maxZ) maxZ = c.z;
    }
    const pad = 2500;
    return {
      minX: minX - pad,
      maxX: maxX + pad,
      minZ: minZ - pad,
      maxZ: maxZ + pad,
      w: maxX - minX + pad * 2,
      h: maxZ - minZ + pad * 2,
    };
  }, []);

  const toSvg = (wx: number, wz: number) => ({
    sx: ((wx - bounds.minX) / bounds.w) * 1000,
    sy: ((wz - bounds.minZ) / bounds.h) * 760,
  });

  const activeRouteEdges = useMemo(() => {
    const set = new Set<string>();
    if (!activeJob) return set;
    const ids = activeJob.routeCityIds;
    for (let i = 0; i < ids.length - 1; i++) {
      set.add(`${ids[i]}_${ids[i + 1]}`);
      set.add(`${ids[i + 1]}_${ids[i]}`);
    }
    return set;
  }, [activeJob]);

  const playerSvg = toSvg(playerX, playerZ);
  const playerDeg = (-playerHeadingRad * 180) / Math.PI;
  const transferCostGbp = 450;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#080c12]/90 p-4">
      <div className="w-full max-w-6xl h-[88vh] flex flex-col rounded-lg border border-slate-700 bg-[#0e1520] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-800 bg-[#0a0f17]">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-base font-bold text-slate-100 uppercase tracking-wide">
                UK & European Motorway Atlas
              </h2>
              <p className="text-xs text-slate-400">
                48 Cities · UK Left-Hand & Continental Right-Hand Network · Drag to pan, click a city to transfer
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setZoom((z) => Math.min(3.5, z + 0.35))}
              className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.max(1, z - 0.35))}
              className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              Reset View
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Interactive Map Canvas */}
        <div
          className="relative flex-1 bg-[#0b2336] overflow-hidden cursor-grab active:cursor-grabbing"
          onPointerDown={(e) => {
            setDragging(true);
            setDragOrigin({ x: e.clientX - pan.x, y: e.clientY - pan.y });
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            setPan({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
          }}
          onPointerUp={() => setDragging(false)}
          onPointerLeave={() => setDragging(false)}
        >
          <svg
            viewBox="0 0 1000 760"
            className="w-full h-full select-none"
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Subtle Latitude/Longitude Grid */}
            <defs>
              <pattern id="atlasGrid" width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(148, 163, 184, 0.08)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="1000" height="760" fill="url(#atlasGrid)" />

            {/* Roads & Sea Ferries */}
            {ROADS.map((road) => {
              const a = CITY_MAP[road.from];
              const b = CITY_MAP[road.to];
              if (!a || !b) return null;
              const isRoute = activeRouteEdges.has(`${road.from}_${road.to}`);
              const pts = road.waypoints
                .map(([wx, wz]) => {
                  const { sx, sy } = toSvg(wx, wz);
                  return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                })
                .join(' ');
              return (
                <polyline
                  key={road.id}
                  points={pts}
                  fill="none"
                  stroke={isRoute ? '#10b981' : road.isFerry ? '#38bdf8' : '#475569'}
                  strokeWidth={isRoute ? 4.2 / Math.sqrt(zoom) : road.isFerry ? 1.8 / Math.sqrt(zoom) : 2.3 / Math.sqrt(zoom)}
                  strokeDasharray={road.isFerry ? '5,4' : undefined}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={isRoute ? 1 : road.isFerry ? 0.72 : 0.85}
                />
              );
            })}

            {/* Cities */}
            {CITIES.map((city) => {
              const { sx, sy } = toSvg(city.x, city.z);
              const discovered = discoveredCities.includes(city.id);
              const isOrigin = activeJob?.job.originCityId === city.id;
              const isDest = activeJob?.job.destinationCityId === city.id;
              const isUk = city.trafficSide === 'left';
              return (
                <g
                  key={city.id}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedCity(city);
                  }}
                >
                  <circle
                    cx={sx}
                    cy={sy}
                    r={(isDest || isOrigin ? 6.5 : city.isCapital ? 4.8 : 3.6) / Math.sqrt(zoom)}
                    fill={isDest ? '#10b981' : isOrigin ? '#f59e0b' : discovered ? '#f8fafc' : '#64748b'}
                    stroke={isUk ? '#38bdf8' : '#0f172a'}
                    strokeWidth={1.4 / Math.sqrt(zoom)}
                  />
                  <text
                    x={sx + 6 / Math.sqrt(zoom)}
                    y={sy + 3 / Math.sqrt(zoom)}
                    fontSize={9.5 / Math.sqrt(zoom)}
                    fontWeight={city.isCapital || isDest ? '700' : '500'}
                    fill={isDest ? '#34d399' : discovered ? '#e2e8f0' : '#94a3b8'}
                  >
                    {city.name}
                  </text>
                </g>
              );
            })}

            {/* Player Truck Arrow */}
            <g transform={`translate(${playerSvg.sx}, ${playerSvg.sy}) rotate(${playerDeg})`}>
              <polygon points="0,-9 6,7 0,3 -6,7" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.2" />
            </g>
          </svg>

          {/* Map Legend */}
          <div className="absolute bottom-4 left-4 rounded border border-slate-700 bg-[#0d141e]/95 px-3.5 py-2.5 text-xs text-slate-300 space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-3 h-0.5 bg-slate-500 inline-block" /> Motorway
              <span className="w-3 h-0.5 bg-sky-400 inline-block ml-2" /> Ferry / Eurotunnel
              <span className="w-3 h-0.5 bg-emerald-400 inline-block ml-2" /> Active GPS Route
            </div>
            <div className="text-[11px] text-slate-400">
              Blue-rimmed cities: UK & Ireland (Drive Left · MPH) · Dark-rimmed: Europe (Drive Right · KM/H)
            </div>
          </div>

          {/* Selected City Action Card */}
          {selectedCity && (
            <div className="absolute top-4 right-4 w-72 rounded-lg border border-slate-700 bg-[#121a26]/98 p-4 shadow-xl">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-100">{selectedCity.name}</h3>
                  <p className="text-xs text-slate-400">
                    {selectedCity.region}, {selectedCity.country}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedCity(null)}
                  className="text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-3 space-y-1.5 text-xs text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Traffic Side:</span>
                  <span className="font-semibold text-sky-300">
                    {selectedCity.trafficSide === 'left' ? 'Left-Hand (UK/IE)' : 'Right-Hand (EU)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Local Diesel:</span>
                  <span className="font-semibold text-amber-300 tabular-nums">
                    {formatGbp(selectedCity.fuelPriceGbp, true)}/L
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Port / Tunnel:</span>
                  <span className="font-semibold flex items-center gap-1">
                    {selectedCity.hasFerry ? (
                      <>
                        <Ship className="w-3.5 h-3.5 text-sky-400" /> Available
                      </>
                    ) : (
                      'Inland Hub'
                    )}
                  </span>
                </div>
              </div>
              <button
                disabled={balanceGbp < transferCostGbp}
                onClick={() => {
                  onQuickTravel(selectedCity.id, transferCostGbp);
                  onClose();
                }}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold uppercase tracking-wide cursor-pointer"
              >
                <Navigation className="w-3.5 h-3.5" />
                Quick Transfer ({formatGbp(transferCostGbp)})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
