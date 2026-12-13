import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FreightMarketModal } from './components/FreightMarketModal';
import {
  DeliverySummaryModal,
  FerryCrossingModal,
  PauseModal,
  TitleScreen,
} from './components/GameOverlays';
import { GarageModal } from './components/GarageModal';
import { RouteAdvisorHud } from './components/RouteAdvisorHud';
import { TruckCanvas, TruckEngineActions } from './components/TruckCanvas';
import { WorldMapModal } from './components/WorldMapModal';
import { CITY_MAP, findShortestRoute, formatGbp, TRUCK_CATALOG } from './data/europeNetwork';
import { TruckAudioEngine } from './engine/audioSynth';
import {
  ActiveAlert,
  ActiveJobState,
  CareerState,
  DeliverySummary,
  FerryPrompt,
  FreightJob,
  ModalView,
  TruckTelemetry,
} from './types/game';

const STORAGE_KEY = 'brit_euro_truck_sim_gbp_v1';

function createDefaultCareer(): CareerState {
  return {
    companyName: 'Britannia Freight PLC',
    driverName: 'Captain',
    balanceGbp: 15000,
    xp: 0,
    level: 1,
    currentCityId: 'london',
    discoveredCities: ['london'],
    ownedGarages: ['london'],
    ownedTrucks: [
      {
        uid: 'truck_starter_1',
        specId: 'albion_420',
        customName: 'Sovereign I',
        paintHex: '#1e3a8a',
        wearPct: 0,
        odometerKm: 0,
      },
    ],
    activeTruckUid: 'truck_starter_1',
    completedJobs: 0,
    totalDistanceKm: 0,
    totalFinesGbp: 0,
    totalFuelSpentGbp: 0,
    manualGearbox: false,
    muted: false,
    timeOfDayHours: 16.5, // Golden afternoon light
  };
}

function loadCareer(): CareerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultCareer();
    const parsed = JSON.parse(raw) as CareerState;
    if (!parsed || !Array.isArray(parsed.ownedTrucks) || parsed.ownedTrucks.length === 0) {
      return createDefaultCareer();
    }
    return parsed;
  } catch {
    return createDefaultCareer();
  }
}

export default function App() {
  const [gamePhase, setGamePhase] = useState<'title' | 'playing'>('title');
  const [modalView, setModalView] = useState<ModalView>('none');
  const [career, setCareer] = useState<CareerState>(loadCareer);
  const [activeJob, setActiveJob] = useState<ActiveJobState | null>(null);
  const [telemetry, setTelemetry] = useState<TruckTelemetry | null>(null);
  const [alerts, setAlerts] = useState<ActiveAlert[]>([]);
  const [ferryPrompt, setFerryPrompt] = useState<FerryPrompt | null>(null);
  const [deliverySummary, setDeliverySummary] = useState<DeliverySummary | null>(null);

  const engineActionsRef = useRef<TruckEngineActions | null>(null);
  const audioEngine = useMemo(() => new TruckAudioEngine(), []);
  const alertCounterRef = useRef(1);

  // Persist career in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(career));
    } catch {
      // Ignore quota errors
    }
  }, [career]);

  // Sync mute state
  useEffect(() => {
    audioEngine.setMuted(career.muted);
  }, [career.muted, audioEngine]);

  const pushAlert = useCallback(
    (type: ActiveAlert['type'], title: string, message: string, amountGbp?: number) => {
      const id = alertCounterRef.current++;
      const expiresAt = Date.now() + 4800;
      setAlerts((prev) => [...prev.slice(-2), { id, type, title, message, amountGbp, expiresAt }]);
    },
    []
  );

  // Expire alerts cleanly
  useEffect(() => {
    if (alerts.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setAlerts((prev) => prev.filter((a) => a.expiresAt > now));
    }, 450);
    return () => window.clearInterval(timer);
  }, [alerts.length]);

  // Elapsed timer for active job
  useEffect(() => {
    if (gamePhase !== 'playing' || modalView !== 'none' || !activeJob) return;
    const timer = window.setInterval(() => {
      setActiveJob((prev) => (prev ? { ...prev, elapsedSeconds: prev.elapsedSeconds + 1 } : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gamePhase, modalView, Boolean(activeJob)]);

  const handleStartDriving = useCallback(() => {
    audioEngine.init();
    setGamePhase('playing');
    if (!activeJob) {
      pushAlert(
        'info',
        'Welcome to Britannia & Euro Haulage',
        'Press J for Freight Market contracts or drive out on the M20/M40!'
      );
    }
  }, [audioEngine, activeJob, pushAlert]);

  // Global keyboard shortcuts for modals & Title screen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (gamePhase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartDriving();
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (modalView !== 'none') {
          setModalView('none');
          setFerryPrompt(null);
        } else {
          setModalView('pause');
        }
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        setModalView((v) => (v === 'market' ? 'none' : 'market'));
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setModalView((v) => (v === 'map' ? 'none' : 'map'));
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        setModalView((v) => (v === 'garage' ? 'none' : 'garage'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gamePhase, modalView, handleStartDriving]);

  const handleFine = useCallback(
    (amountGbp: number, reason: string) => {
      setCareer((prev) => ({
        ...prev,
        balanceGbp: Math.max(0, prev.balanceGbp - amountGbp),
        totalFinesGbp: prev.totalFinesGbp + amountGbp,
      }));
      pushAlert('fine', reason, 'Penalty deducted in Pound Sterling', amountGbp);
    },
    [pushAlert]
  );

  const handleTollPaid = useCallback(
    (amountGbp: number, roadName: string) => {
      setCareer((prev) => ({
        ...prev,
        balanceGbp: Math.max(0, prev.balanceGbp - amountGbp),
      }));
      pushAlert('info', `Motorway Toll Paid (-${formatGbp(amountGbp)})`, `${roadName} · Barrier Open`);
    },
    [pushAlert]
  );

  const handleSpendFuel = useCallback(
    (litres: number, costGbp: number) => {
      setCareer((prev) => ({
        ...prev,
        balanceGbp: Math.max(0, prev.balanceGbp - costGbp),
        totalFuelSpentGbp: prev.totalFuelSpentGbp + costGbp,
      }));
      pushAlert('fuel', `Refuelled +${Math.round(litres)}L Diesel`, `Paid ${formatGbp(costGbp, true)}`);
    },
    [pushAlert]
  );

  const handleAcceptJob = useCallback(
    (job: FreightJob) => {
      const route = findShortestRoute(job.originCityId, job.destinationCityId);
      setActiveJob({
        job,
        trailerAttached: false,
        elapsedSeconds: 0,
        cargoDamagePct: 0,
        routeCityIds: route.cityIds,
        routeDistanceMeters: route.totalMeters,
      });
      setModalView('none');
      const originName = CITY_MAP[job.originCityId]?.name ?? 'Depot';
      const destName = CITY_MAP[job.destinationCityId]?.name ?? 'Destination';
      pushAlert(
        'depot',
        `Contract Accepted (${formatGbp(job.payoutGbp)})`,
        `Head into the green ${originName} Depot Bay to hitch trailer for ${destName}.`
      );
    },
    [pushAlert]
  );

  const handleCancelJob = useCallback(() => {
    setActiveJob(null);
    setCareer((prev) => ({ ...prev, balanceGbp: Math.max(0, prev.balanceGbp - 250) }));
    pushAlert('fine', 'Contract Abandoned', 'Breach of haulage fee', 250);
  }, [pushAlert]);

  const handlePickupTrailer = useCallback(() => {
    setActiveJob((prev) => (prev ? { ...prev, trailerAttached: true } : null));
    pushAlert('depot', 'Trailer Coupled!', 'Follow the green sat-nav route to your destination.');
  }, [pushAlert]);

  const handleDeliverTrailer = useCallback(
    (cargoDamagePct: number) => {
      if (!activeJob) return;
      const { job, elapsedSeconds } = activeJob;
      const basePayGbp = job.payoutGbp;
      const timeBonusGbp = elapsedSeconds <= job.deadlineSeconds ? job.bonusPayoutGbp : 0;
      const precisionBonusGbp = cargoDamagePct < 2 ? Math.round(basePayGbp * 0.08) : 0;
      const damagePenaltyGbp = Math.round((cargoDamagePct / 100) * basePayGbp * 0.45);
      const netPayoutGbp = Math.max(100, basePayGbp + timeBonusGbp + precisionBonusGbp - damagePenaltyGbp);
      const xpEarned = Math.round(job.distanceKm * 0.65 + (timeBonusGbp > 0 ? 120 : 40));

      setCareer((prev) => {
        const nextXp = prev.xp + xpEarned;
        const nextLevel = 1 + Math.floor(nextXp / 1200);
        return {
          ...prev,
          balanceGbp: prev.balanceGbp + netPayoutGbp,
          xp: nextXp,
          level: nextLevel,
          completedJobs: prev.completedJobs + 1,
          currentCityId: job.destinationCityId,
        };
      });

      setDeliverySummary({
        job,
        basePayGbp,
        timeBonusGbp,
        precisionBonusGbp,
        damagePenaltyGbp,
        netPayoutGbp,
        xpEarned,
        elapsedSeconds,
        cargoDamagePct,
      });
      setActiveJob(null);
      setModalView('delivery');
    },
    [activeJob]
  );

  const handleDiscoverCity = useCallback(
    (cityId: string) => {
      const city = CITY_MAP[cityId];
      if (!city) return;
      setCareer((prev) => {
        if (prev.discoveredCities.includes(cityId)) return prev;
        return {
          ...prev,
          currentCityId: cityId,
          discoveredCities: [...prev.discoveredCities, cityId],
          xp: prev.xp + 75,
        };
      });
      pushAlert('info', `Discovered ${city.name}`, `${city.country} · +75 XP`);
    },
    [pushAlert]
  );

  const handleDistanceTick = useCallback((kmDelta: number) => {
    setCareer((prev) => ({
      ...prev,
      totalDistanceKm: prev.totalDistanceKm + kmDelta,
    }));
  }, []);

  const handleTimeSync = useCallback((hour: number) => {
    setCareer((prev) => ({
      ...prev,
      timeOfDayHours: hour,
    }));
  }, []);

  const handleConfirmFerry = useCallback(() => {
    if (!ferryPrompt) return;
    if (career.balanceGbp < ferryPrompt.fareGbp) return;

    setCareer((prev) => ({
      ...prev,
      balanceGbp: prev.balanceGbp - ferryPrompt.fareGbp,
      currentCityId: ferryPrompt.toCity.id,
      discoveredCities: prev.discoveredCities.includes(ferryPrompt.toCity.id)
        ? prev.discoveredCities
        : [...prev.discoveredCities, ferryPrompt.toCity.id],
    }));

    engineActionsRef.current?.teleportToCity(ferryPrompt.toCity.id, true);
    audioEngine.playPayoutChime();
    pushAlert(
      'border',
      `Arrived in ${ferryPrompt.toCity.name}, ${ferryPrompt.toCity.country}`,
      ferryPrompt.toCity.trafficSide === 'left'
        ? 'Remember: Drive on the LEFT (MPH)'
        : 'Remember: Drive on the RIGHT (KM/H)'
    );
    setFerryPrompt(null);
    setModalView('none');
  }, [ferryPrompt, career.balanceGbp, audioEngine, pushAlert]);

  const handleQuickTravel = useCallback(
    (cityId: string, costGbp: number) => {
      if (career.balanceGbp < costGbp) return;
      setCareer((prev) => ({
        ...prev,
        balanceGbp: prev.balanceGbp - costGbp,
        currentCityId: cityId,
        discoveredCities: prev.discoveredCities.includes(cityId)
          ? prev.discoveredCities
          : [...prev.discoveredCities, cityId],
      }));
      engineActionsRef.current?.teleportToCity(cityId, false);
      const city = CITY_MAP[cityId];
      if (city) {
        pushAlert('info', `Transferred to ${city.name}`, `Coach & Freight Transfer: -${formatGbp(costGbp)}`);
      }
    },
    [career.balanceGbp, pushAlert]
  );

  const activeCityId = telemetry?.nearestCity.id ?? career.currentCityId;
  const activeOwnedTruck =
    career.ownedTrucks.find((t) => t.uid === career.activeTruckUid) ?? career.ownedTrucks[0];
  const activeSpec = TRUCK_CATALOG.find((s) => s.id === activeOwnedTruck.specId) ?? TRUCK_CATALOG[0];
  const maxFuelLitres = activeSpec.baseFuelLitres;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0e1319]">
      {/* Isolated Full-Bleed 3D WebGL Engine */}
      <TruckCanvas
        gamePhase={gamePhase}
        modalView={modalView}
        career={career}
        activeJob={activeJob}
        audioEngine={audioEngine}
        engineActionsRef={engineActionsRef}
        onTelemetry={setTelemetry}
        onFine={handleFine}
        onTollPaid={handleTollPaid}
        onSpendFuel={handleSpendFuel}
        onPickupTrailer={handlePickupTrailer}
        onDeliverTrailer={handleDeliverTrailer}
        onPromptFerry={(p) => {
          setFerryPrompt(p);
          setModalView('ferry');
        }}
        onOpenGarage={() => setModalView('garage')}
        onDiscoverCity={handleDiscoverCity}
        onAlert={(type, title, msg) => pushAlert(type, title, msg)}
        onDistanceTick={handleDistanceTick}
        onTimeSync={handleTimeSync}
      />

      {/* Title Screen */}
      {gamePhase === 'title' && (
        <TitleScreen career={career} onStartDriving={handleStartDriving} />
      )}

      {/* Low-Occlusion ETS2 Route Advisor HUD */}
      {gamePhase === 'playing' && (
        <RouteAdvisorHud
          telemetry={telemetry}
          career={career}
          activeJob={activeJob}
          alerts={alerts}
          actions={engineActionsRef.current}
          onOpenMarket={() => setModalView('market')}
          onOpenMap={() => setModalView('map')}
          onOpenGarage={() => setModalView('garage')}
          onOpenPause={() => setModalView('pause')}
          onToggleMute={() => setCareer((p) => ({ ...p, muted: !p.muted }))}
        />
      )}

      {/* Modals */}
      {modalView === 'market' && (
        <FreightMarketModal
          currentCityId={activeCityId}
          playerLevel={career.level}
          balanceGbp={career.balanceGbp}
          activeJob={activeJob}
          onAcceptJob={handleAcceptJob}
          onCancelJob={handleCancelJob}
          onClose={() => setModalView('none')}
        />
      )}

      {modalView === 'map' && (
        <WorldMapModal
          playerX={telemetry?.posX ?? 0}
          playerZ={telemetry?.posZ ?? 0}
          playerHeadingRad={telemetry?.headingRad ?? 0}
          discoveredCities={career.discoveredCities}
          activeJob={activeJob}
          balanceGbp={career.balanceGbp}
          onQuickTravel={handleQuickTravel}
          onClose={() => setModalView('none')}
        />
      )}

      {modalView === 'garage' && (
        <GarageModal
          career={career}
          damagePct={telemetry?.damagePct ?? activeOwnedTruck.wearPct}
          fuelLitres={telemetry?.fuelLitres ?? maxFuelLitres}
          maxFuelLitres={maxFuelLitres}
          localFuelPriceGbp={telemetry?.fuelStationPriceGbp ?? 1.49}
          onRepair={(cost) => {
            setCareer((prev) => ({
              ...prev,
              balanceGbp: Math.max(0, prev.balanceGbp - cost),
              ownedTrucks: prev.ownedTrucks.map((t) =>
                t.uid === prev.activeTruckUid ? { ...t, wearPct: 0 } : t
              ),
            }));
          }}
          onRefuelFull={(litres, cost) => {
            engineActionsRef.current?.refuelStep(litres);
            if (cost > 0) {
              setCareer((prev) => ({ ...prev, balanceGbp: Math.max(0, prev.balanceGbp - 0) }));
            }
          }}
          onPaintChange={(hex, cost) => {
            setCareer((prev) => ({
              ...prev,
              balanceGbp: Math.max(0, prev.balanceGbp - cost),
              ownedTrucks: prev.ownedTrucks.map((t) =>
                t.uid === prev.activeTruckUid ? { ...t, paintHex: hex } : t
              ),
            }));
          }}
          onBuyTruck={(specId) => {
            const spec = TRUCK_CATALOG.find((s) => s.id === specId);
            if (!spec || career.balanceGbp < spec.priceGbp) return;
            const uid = `truck_${spec.id}_${Date.now()}`;
            setCareer((prev) => ({
              ...prev,
              balanceGbp: prev.balanceGbp - spec.priceGbp,
              activeTruckUid: uid,
              ownedTrucks: [
                ...prev.ownedTrucks,
                {
                  uid,
                  specId: spec.id,
                  customName: spec.model,
                  paintHex: spec.cabColor,
                  wearPct: 0,
                  odometerKm: 0,
                },
              ],
            }));
          }}
          onSelectTruck={(uid) => {
            setCareer((prev) => ({ ...prev, activeTruckUid: uid }));
          }}
          onToggleManualGearbox={() => {
            setCareer((prev) => ({ ...prev, manualGearbox: !prev.manualGearbox }));
          }}
          onSetTimeOfDay={(hour) => {
            setCareer((prev) => ({ ...prev, timeOfDayHours: hour }));
          }}
          onClose={() => setModalView('none')}
        />
      )}

      {modalView === 'ferry' && ferryPrompt && (
        <FerryCrossingModal
          prompt={ferryPrompt}
          balanceGbp={career.balanceGbp}
          onConfirm={handleConfirmFerry}
          onCancel={() => {
            setFerryPrompt(null);
            setModalView('none');
          }}
        />
      )}

      {modalView === 'delivery' && deliverySummary && (
        <DeliverySummaryModal
          summary={deliverySummary}
          onContinue={() => {
            setDeliverySummary(null);
            setModalView('none');
          }}
        />
      )}

      {modalView === 'pause' && (
        <PauseModal
          onResume={() => setModalView('none')}
          onOpenMarket={() => setModalView('market')}
          onOpenMap={() => setModalView('map')}
          onOpenGarage={() => setModalView('garage')}
          onResetCareer={() => {
            const fresh = createDefaultCareer();
            setCareer(fresh);
            setActiveJob(null);
            engineActionsRef.current?.teleportToCity('london', false);
            setModalView('none');
          }}
        />
      )}
    </div>
  );
}
