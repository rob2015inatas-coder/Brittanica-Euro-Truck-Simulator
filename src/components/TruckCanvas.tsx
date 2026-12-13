import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CITY_MAP, findNearestCity, getConnectedRoads, TRUCK_CATALOG } from '../data/europeNetwork';
import { TruckAudioEngine } from '../engine/audioSynth';
import { buildAiVehicleMesh, buildTractorRig, buildTrailerRig, TractorRig, TrailerRig } from '../engine/truckModels';
import {
  BASE_ROAD_Y,
  buildEuropeanWorld,
  computeBridgeElevation,
  getSurfaceHeightAt,
  RoadSplineSample,
} from '../engine/worldBuilder';
import {
  ActiveJobState,
  CameraMode,
  CareerState,
  FerryPrompt,
  ModalView,
  TruckTelemetry,
} from '../types/game';

export interface TruckEngineActions {
  toggleCamera: () => void;
  setCameraMode: (mode: CameraMode) => void;
  toggleHeadlights: () => void;
  toggleWipers: () => void;
  toggleHazards: () => void;
  toggleLeftIndicator: () => void;
  toggleRightIndicator: () => void;
  toggleCruiseControl: () => void;
  toggleHandbrake: () => void;
  honkHorn: () => void;
  refuelStep: (litres?: number) => void;
  teleportToCity: (cityId: string, spawnAtFerryPort?: boolean) => void;
  triggerInteract: () => void;
}

interface TruckCanvasProps {
  gamePhase: 'title' | 'playing';
  modalView: ModalView;
  career: CareerState;
  activeJob: ActiveJobState | null;
  audioEngine: TruckAudioEngine;
  engineActionsRef: React.MutableRefObject<TruckEngineActions | null>;
  onTelemetry: (t: TruckTelemetry) => void;
  onFine: (amountGbp: number, reason: string) => void;
  onTollPaid: (amountGbp: number, roadName: string) => void;
  onSpendFuel: (litres: number, costGbp: number) => void;
  onPickupTrailer: () => void;
  onDeliverTrailer: (cargoDamagePct: number) => void;
  onPromptFerry: (prompt: FerryPrompt) => void;
  onOpenGarage: () => void;
  onDiscoverCity: (cityId: string) => void;
  onAlert: (type: 'border' | 'info' | 'depot', title: string, message: string) => void;
  onDistanceTick: (kmDelta: number) => void;
  onTimeSync: (hour: number) => void;
}

interface AiAgent {
  mesh: THREE.Group;
  roadIdx: number;
  t: number;
  dir: 1 | -1;
  speedMs: number;
  laneOffset: number;
  x: number;
  y: number;
  z: number;
  radius: number;
}

// Pre-allocated scratch objects for zero GC inside rAF
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _eulerA = new THREE.Euler(0, 0, 0, 'YXZ');

export const TruckCanvas: React.FC<TruckCanvasProps> = ({
  gamePhase,
  modalView,
  career,
  activeJob,
  audioEngine,
  engineActionsRef,
  onTelemetry,
  onFine,
  onTollPaid,
  onSpendFuel,
  onPickupTrailer,
  onDeliverTrailer,
  onPromptFerry,
  onOpenGarage,
  onDiscoverCity,
  onAlert,
  onDistanceTick,
  onTimeSync,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    gamePhase,
    modalView,
    career,
    activeJob,
    onTelemetry,
    onFine,
    onTollPaid,
    onSpendFuel,
    onPickupTrailer,
    onDeliverTrailer,
    onPromptFerry,
    onOpenGarage,
    onDiscoverCity,
    onAlert,
    onDistanceTick,
    onTimeSync,
  });
  propsRef.current = {
    gamePhase,
    modalView,
    career,
    activeJob,
    onTelemetry,
    onFine,
    onTollPaid,
    onSpendFuel,
    onPickupTrailer,
    onDeliverTrailer,
    onPromptFerry,
    onOpenGarage,
    onDiscoverCity,
    onAlert,
    onDistanceTick,
    onTimeSync,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const skyDay = new THREE.Color(0x87b7de);
    const skyDawn = new THREE.Color(0xe68b67);
    const skyDusk = new THREE.Color(0xd9734e);
    const skyNight = new THREE.Color(0x070d1a);
    const activeSky = new THREE.Color().copy(skyDay);
    const sunColorDay = new THREE.Color(0xfff2d6);
    const sunColorWarm = new THREE.Color(0xff9452);
    const moonColor = new THREE.Color(0x8bb4e6);
    const hemiSkyDay = new THREE.Color(0xcbe4ff);
    const hemiSkyNight = new THREE.Color(0x203254);
    const hemiGroundDay = new THREE.Color(0x3b4d34);
    const hemiGroundNight = new THREE.Color(0x0b1018);

    scene.background = activeSky;
    scene.fog = new THREE.FogExp2(activeSky.getHex(), 0.0011);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.7,
      2400
    );

    const hemiLight = new THREE.HemisphereLight(0xcbe4ff, 0x3b4d34, 0.88);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 180;
    const d = 52;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // Celestial Bodies: Sun Disc, Moon Disc & Night Starfield
    const sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(58, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe4a0, fog: false })
    );
    scene.add(sunDisc);

    const moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(38, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false })
    );
    scene.add(moonDisc);

    const starCount = 340;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.08 + Math.random() * 0.92);
      const r = 1880;
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 6.5,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    const starField = new THREE.Points(starGeo, starMat);
    starField.frustumCulled = false;
    scene.add(starField);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const world = buildEuropeanWorld(scene, maxAniso);

    // Build Player Tractor Rig
    const activeOwned =
      propsRef.current.career.ownedTrucks.find((t) => t.uid === propsRef.current.career.activeTruckUid) ??
      propsRef.current.career.ownedTrucks[0];
    const activeSpec = TRUCK_CATALOG.find((s) => s.id === activeOwned.specId) ?? TRUCK_CATALOG[0];
    const tractor: TractorRig = buildTractorRig(activeOwned.paintHex, maxAniso, isSoftwareGl);
    scene.add(tractor.group);

    // Setup Three Live Rear-View Mirror RenderTargets & Cameras
    const mSize = isSoftwareGl ? 128 : 256;
    const leftMirrorRT = new THREE.WebGLRenderTarget(mSize, mSize, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const rightMirrorRT = new THREE.WebGLRenderTarget(mSize, mSize, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const centerMirrorRT = new THREE.WebGLRenderTarget(mSize, isSoftwareGl ? 64 : 128, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

    (tractor.leftMirrorMesh.material as THREE.MeshBasicMaterial).map = leftMirrorRT.texture;
    (tractor.leftMirrorMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    (tractor.rightMirrorMesh.material as THREE.MeshBasicMaterial).map = rightMirrorRT.texture;
    (tractor.rightMirrorMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
    (tractor.centerMirrorMesh.material as THREE.MeshBasicMaterial).map = centerMirrorRT.texture;
    (tractor.centerMirrorMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;

    const leftMirrorCam = new THREE.PerspectiveCamera(46, 0.72, 0.5, 900);
    const rightMirrorCam = new THREE.PerspectiveCamera(46, 0.72, 0.5, 900);
    const centerMirrorCam = new THREE.PerspectiveCamera(54, 2.2, 0.5, 900);

    let trailer: TrailerRig | null = null;
    let currentJobId: string | null = null;

    const startCity = CITY_MAP[propsRef.current.career.currentCityId] ?? CITY_MAP['london'];
    const sim = {
      x: startCity.x,
      y: BASE_ROAD_Y,
      z: startCity.z + 18,
      heading: 0,
      pitch: 0,
      speedMs: 0,
      steerAngle: 0,
      wheelSpin: 0,
      rpm: 680,
      gear: 1,
      fuelLitres: activeSpec.baseFuelLitres * 0.88,
      damagePct: activeOwned.wearPct,
      cargoDamagePct: 0,
      cruiseKmh: null as number | null,
      handbrake: false,
      headlights: true,
      wipers: false,
      wiperPhase: 0,
      leftInd: false,
      rightInd: false,
      hazards: false,
      cameraMode: 'chase' as CameraMode,
      camOrbitYaw: 0,
      camOrbitPitch: 0.14,
      trailerX: startCity.x,
      trailerY: BASE_ROAD_Y,
      trailerZ: startCity.z + 28,
      trailerHeading: 0,
      trailerPitch: 0,
      shakeIntensity: 0,
      lastCountry: startCity.country,
      lastTrafficSide: startCity.trafficSide,
      fineCooldown: 0,
      ferryCooldown: 0,
      fuelTickAcc: 0,
      kmAcc: 0,
      activeColor: activeOwned.paintHex,
      activeTruckUid: activeOwned.uid,
      engineRunning: true,
      mirrorFrameCounter: 0,
      timeOfDayHours: propsRef.current.career.timeOfDayHours,
      lastPropTimeHours: propsRef.current.career.timeOfDayHours,
      lastSyncedTimeHours: propsRef.current.career.timeOfDayHours,
      timeSyncAcc: 0,
      wasNightPeriod:
        propsRef.current.career.timeOfDayHours >= 18.5 || propsRef.current.career.timeOfDayHours < 6.0,
    };

    const camPos = new THREE.Vector3(sim.x, 5, sim.z + 16);
    const camLook = new THREE.Vector3(sim.x, 2, sim.z);

    // Spawn AI Traffic Agents
    const aiAgents: AiAgent[] = [];
    const roadCount = world.roadSamples.length;
    const aiTotal = Math.min(28, roadCount * 2);
    for (let i = 0; i < aiTotal; i++) {
      const roadIdx = (i * 3) % roadCount;
      const kind = i % 5 === 0 ? 'truck' : i % 3 === 0 ? 'van' : 'car';
      const mesh = buildAiVehicleMesh(kind);
      scene.add(mesh);
      aiAgents.push({
        mesh,
        roadIdx,
        t: (i * 0.17) % 1,
        dir: i % 2 === 0 ? 1 : -1,
        speedMs: kind === 'truck' ? 19 : 23 + (i % 4) * 2,
        laneOffset: 4.1,
        x: 0,
        y: 0.2,
        z: 0,
        radius: kind === 'truck' ? 2.6 : 1.7,
      });
    }

    const keys = new Set<string>();
    const justPressed = new Set<string>();
    let pointerDown = false;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      if (!keys.has(code)) {
        justPressed.add(code);
      }
      keys.add(code);
      audioEngine.init();
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const handleBlur = () => {
      keys.clear();
      justPressed.clear();
      pointerDown = false;
    };
    const handlePointerDown = (e: PointerEvent) => {
      pointerDown = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      audioEngine.init();
    };
    const handlePointerMove = (e: PointerEvent) => {
      if (!pointerDown) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      sim.camOrbitYaw = THREE.MathUtils.clamp(sim.camOrbitYaw - dx * 0.005, -2.4, 2.4);
      sim.camOrbitPitch = THREE.MathUtils.clamp(sim.camOrbitPitch + dy * 0.004, -0.15, 0.75);
    };
    const handlePointerUp = () => {
      pointerDown = false;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    const teleportToCity = (cityId: string, spawnAtFerryPort = false) => {
      const target = CITY_MAP[cityId];
      if (!target) return;
      const zone = world.cityZones[cityId];
      if (spawnAtFerryPort && zone?.ferryPos) {
        sim.x = zone.ferryPos.x;
        sim.z = zone.ferryPos.z - 12;
      } else {
        sim.x = target.x;
        sim.z = target.z + 18;
      }
      sim.y = getSurfaceHeightAt(sim.x, sim.z, world);
      sim.heading = 0;
      sim.pitch = 0;
      sim.speedMs = 0;
      sim.steerAngle = 0;
      sim.cruiseKmh = null;
      sim.trailerX = sim.x;
      sim.trailerZ = sim.z + 9.5;
      sim.trailerY = getSurfaceHeightAt(sim.trailerX, sim.trailerZ, world);
      sim.trailerHeading = 0;
      sim.ferryCooldown = 5.0;
      camPos.set(sim.x, 5.5, sim.z + 15);
      camLook.set(sim.x, 2, sim.z);
    };

    const handleInteract = () => {
      const { activeJob: jobState, modalView: mv } = propsRef.current;
      if (mv !== 'none') return;
      const nearest = findNearestCity(sim.x, sim.z);
      const zone = world.cityZones[nearest.id];
      if (!zone) return;

      const distDepot = Math.hypot(sim.x - zone.depotPos.x, sim.z - zone.depotPos.z);
      if (distDepot < 14 && jobState) {
        if (!jobState.trailerAttached && nearest.id === jobState.job.originCityId) {
          audioEngine.playAirBrake();
          propsRef.current.onPickupTrailer();
          return;
        }
        if (jobState.trailerAttached && nearest.id === jobState.job.destinationCityId && Math.abs(sim.speedMs) < 3.5) {
          audioEngine.playPayoutChime();
          propsRef.current.onDeliverTrailer(sim.cargoDamagePct);
          sim.cargoDamagePct = 0;
          return;
        }
      }

      if (zone.ferryPos && Math.hypot(sim.x - zone.ferryPos.x, sim.z - zone.ferryPos.z) < 14) {
        const ferryEdges = getConnectedRoads(nearest.id).filter((r) => r.isFerry);
        if (ferryEdges.length > 0) {
          let chosen = ferryEdges[0];
          if (jobState) {
            const match = ferryEdges.find(
              (r) => jobState.routeCityIds.includes(r.from) && jobState.routeCityIds.includes(r.to)
            );
            if (match) chosen = match;
          }
          const destId = chosen.from === nearest.id ? chosen.to : chosen.from;
          const destCity = CITY_MAP[destId];
          if (destCity) {
            propsRef.current.onPromptFerry({
              edgeId: chosen.id,
              fromCity: nearest,
              toCity: destCity,
              fareGbp: chosen.ferryFareGbp,
              crossingName: chosen.name,
            });
            return;
          }
        }
      }

      if (zone.garagePos && Math.hypot(sim.x - zone.garagePos.x, sim.z - zone.garagePos.z) < 12) {
        propsRef.current.onOpenGarage();
        return;
      }

      if (Math.hypot(sim.x - zone.fuelPos.x, sim.z - zone.fuelPos.z) < 13) {
        const owned =
          propsRef.current.career.ownedTrucks.find((t) => t.uid === propsRef.current.career.activeTruckUid) ??
          propsRef.current.career.ownedTrucks[0];
        const spec = TRUCK_CATALOG.find((s) => s.id === owned.specId) ?? TRUCK_CATALOG[0];
        const maxFuel = spec.baseFuelLitres;
        const needed = Math.min(60, maxFuel - sim.fuelLitres);
        if (needed > 1) {
          const cost = needed * nearest.fuelPriceGbp;
          if (propsRef.current.career.balanceGbp >= cost) {
            sim.fuelLitres += needed;
            audioEngine.playRefuelTick();
            propsRef.current.onSpendFuel(needed, cost);
          }
        }
      }
    };

    engineActionsRef.current = {
      toggleCamera: () => {
        const order: CameraMode[] = ['cab', 'chase', 'hood', 'orbit'];
        const next = order[(order.indexOf(sim.cameraMode) + 1) % order.length];
        sim.cameraMode = next;
        sim.camOrbitYaw = 0;
        sim.camOrbitPitch = next === 'cab' ? 0.04 : 0.14;
      },
      setCameraMode: (mode: CameraMode) => {
        sim.cameraMode = mode;
        sim.camOrbitYaw = 0;
        sim.camOrbitPitch = mode === 'cab' ? 0.04 : 0.14;
      },
      toggleHeadlights: () => {
        sim.headlights = !sim.headlights;
      },
      toggleWipers: () => {
        sim.wipers = !sim.wipers;
      },
      toggleHazards: () => {
        sim.hazards = !sim.hazards;
        if (sim.hazards) {
          sim.leftInd = false;
          sim.rightInd = false;
        }
      },
      toggleLeftIndicator: () => {
        sim.hazards = false;
        sim.leftInd = !sim.leftInd;
        if (sim.leftInd) sim.rightInd = false;
      },
      toggleRightIndicator: () => {
        sim.hazards = false;
        sim.rightInd = !sim.rightInd;
        if (sim.rightInd) sim.leftInd = false;
      },
      toggleCruiseControl: () => {
        if (sim.cruiseKmh !== null) {
          sim.cruiseKmh = null;
        } else if (sim.speedMs > 5) {
          sim.cruiseKmh = Math.round(sim.speedMs * 3.6);
        }
      },
      toggleHandbrake: () => {
        sim.handbrake = !sim.handbrake;
        audioEngine.playAirBrake();
      },
      honkHorn: () => {
        audioEngine.playHorn();
      },
      refuelStep: (litres = 50) => {
        const nearest = findNearestCity(sim.x, sim.z);
        const owned =
          propsRef.current.career.ownedTrucks.find((t) => t.uid === propsRef.current.career.activeTruckUid) ??
          propsRef.current.career.ownedTrucks[0];
        const spec = TRUCK_CATALOG.find((s) => s.id === owned.specId) ?? TRUCK_CATALOG[0];
        const maxFuel = spec.baseFuelLitres;
        const needed = Math.min(litres, maxFuel - sim.fuelLitres);
        if (needed <= 0.5) return;
        const cost = needed * nearest.fuelPriceGbp;
        if (propsRef.current.career.balanceGbp >= cost) {
          sim.fuelLitres += needed;
          audioEngine.playRefuelTick();
          propsRef.current.onSpendFuel(needed, cost);
        }
      },
      teleportToCity,
      triggerInteract: handleInteract,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let lastTime = performance.now();
    let telemetryTimer = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const {
        gamePhase: phase,
        modalView: mv,
        career: cr,
        activeJob: jobState,
      } = propsRef.current;

      const owned = cr.ownedTrucks.find((t) => t.uid === cr.activeTruckUid) ?? cr.ownedTrucks[0];
      const spec = TRUCK_CATALOG.find((s) => s.id === owned.specId) ?? TRUCK_CATALOG[0];

      if (sim.activeTruckUid !== owned.uid) {
        sim.activeTruckUid = owned.uid;
        sim.damagePct = owned.wearPct;
        sim.fuelLitres = spec.baseFuelLitres;
      }
      if (sim.activeColor !== owned.paintHex) {
        sim.activeColor = owned.paintHex;
        tractor.cabBodyMat.color.set(owned.paintHex);
      }
      if (owned.wearPct < sim.damagePct) {
        sim.damagePct = owned.wearPct;
      }

      const maxFuelLitres = spec.baseFuelLitres;
      if (sim.fuelLitres > maxFuelLitres) sim.fuelLitres = maxFuelLitres;

      if (jobState) {
        if (currentJobId !== jobState.job.id) {
          if (trailer) scene.remove(trailer.group);
          trailer = buildTrailerRig(
            jobState.job.trailerStyle,
            jobState.job.trailerColor,
            jobState.job.companyName,
            jobState.job.cargoCategory,
            maxAniso
          );
          scene.add(trailer.group);
          currentJobId = jobState.job.id;
          sim.cargoDamagePct = 0;

          const originZone = world.cityZones[jobState.job.originCityId];
          if (originZone && !jobState.trailerAttached) {
            sim.trailerX = originZone.depotPos.x;
            sim.trailerY = originZone.depotPos.y;
            sim.trailerZ = originZone.depotPos.z - 4.5;
            sim.trailerHeading = 0;
          }
        }
      } else if (trailer) {
        scene.remove(trailer.group);
        trailer = null;
        currentJobId = null;
      }

      if (phase === 'playing' && mv === 'none') {
        if (justPressed.has('KeyC')) engineActionsRef.current?.toggleCamera();
        if (justPressed.has('KeyL')) engineActionsRef.current?.toggleHeadlights();
        if (justPressed.has('KeyP')) engineActionsRef.current?.toggleWipers();
        if (justPressed.has('KeyF')) engineActionsRef.current?.toggleHazards();
        if (justPressed.has('KeyQ') || justPressed.has('BracketLeft')) engineActionsRef.current?.toggleLeftIndicator();
        if (justPressed.has('KeyE') || justPressed.has('BracketRight')) engineActionsRef.current?.toggleRightIndicator();
        if (justPressed.has('KeyR')) engineActionsRef.current?.toggleCruiseControl();
        if (justPressed.has('Space')) engineActionsRef.current?.toggleHandbrake();
        if (justPressed.has('KeyH')) engineActionsRef.current?.honkHorn();
        if (justPressed.has('Enter')) handleInteract();

        if (cr.manualGearbox) {
          if (justPressed.has('ShiftLeft') || justPressed.has('ShiftRight')) {
            sim.gear = Math.min(12, sim.gear + 1);
          }
          if (justPressed.has('ControlLeft') || justPressed.has('ControlRight')) {
            sim.gear = Math.max(-1, sim.gear - 1);
          }
        }
      }
      justPressed.clear();

      let throttle = 0;
      let brakeInput = 0;
      let steerInput = 0;

      if (phase === 'playing' && mv === 'none') {
        if (keys.has('KeyW') || keys.has('ArrowUp')) throttle = 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) brakeInput = 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) steerInput += 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) steerInput -= 1;

        if (brakeInput > 0) sim.cruiseKmh = null;
      }

      if (sim.cruiseKmh !== null && throttle === 0 && brakeInput === 0 && !sim.handbrake && sim.fuelLitres > 0) {
        const targetMs = sim.cruiseKmh / 3.6;
        if (sim.speedMs < targetMs) {
          throttle = THREE.MathUtils.clamp((targetMs - sim.speedMs) * 0.35, 0, 0.85);
        }
      }

      const powerFactor = spec.basePowerBhp / 420;
      const cargoMassFactor = jobState?.trailerAttached ? 1 / (1 + jobState.job.weightTonnes * 0.014) : 1.0;
      // Fixed top speed determined solely by the purchased truck model
      const maxForwardMs = spec.maxSpeedKmh / 3.6;

      if (sim.fuelLitres <= 0.1) {
        throttle = 0;
        sim.engineRunning = false;
      } else {
        sim.engineRunning = true;
      }

      const accelRate = 7.4 * powerFactor * cargoMassFactor;
      if (sim.handbrake) {
        sim.speedMs = THREE.MathUtils.damp(sim.speedMs, 0, 5.5, dt);
      } else if (cr.manualGearbox) {
        if (sim.gear === -1) {
          if (throttle > 0) sim.speedMs -= accelRate * 0.55 * throttle * dt;
        } else if (sim.gear > 0) {
          const gearTop = (sim.gear / 12) * maxForwardMs;
          if (throttle > 0 && sim.speedMs < gearTop) {
            sim.speedMs += accelRate * (1.25 - sim.gear * 0.05) * throttle * dt;
          }
        }
        if (brakeInput > 0) {
          sim.speedMs = THREE.MathUtils.damp(sim.speedMs, 0, 4.8, dt);
        }
      } else {
        if (throttle > 0) {
          if (sim.speedMs < -0.5) {
            sim.speedMs += 14 * dt;
          } else {
            const speedRatio = Math.max(0, sim.speedMs / maxForwardMs);
            sim.speedMs += accelRate * (1.15 - speedRatio * 0.55) * throttle * dt;
          }
        }
        if (brakeInput > 0) {
          if (sim.speedMs > 0.6) {
            sim.speedMs -= 16 * brakeInput * dt;
          } else {
            sim.speedMs -= 5.2 * brakeInput * dt;
          }
        }
        if (sim.speedMs < -0.3) {
          sim.gear = -1;
        } else if (Math.abs(sim.speedMs) < 0.25 && throttle === 0) {
          sim.gear = 1;
        } else {
          sim.gear = Math.max(1, Math.min(12, Math.ceil((Math.max(0, sim.speedMs) / maxForwardMs) * 12)));
        }
      }

      sim.speedMs = THREE.MathUtils.clamp(sim.speedMs, -7.5, maxForwardMs);
      if (throttle === 0 && brakeInput === 0 && !sim.handbrake) {
        sim.speedMs = THREE.MathUtils.damp(sim.speedMs, 0, 0.42, dt);
      }

      const speedKmhAbs = Math.abs(sim.speedMs) * 3.6;
      const targetRpm =
        sim.gear === -1
          ? 750 + Math.abs(sim.speedMs) * 110
          : 660 + ((speedKmhAbs % 14) / 14) * 1150 + throttle * 420;
      sim.rpm = THREE.MathUtils.damp(sim.rpm, THREE.MathUtils.clamp(targetRpm, 620, 2450), 7, dt);

      const speedSteerScale = 1 - Math.min(0.62, Math.abs(sim.speedMs) / 38);
      const targetSteer = steerInput * 0.48 * speedSteerScale;
      sim.steerAngle = THREE.MathUtils.damp(sim.steerAngle, targetSteer, 8.5, dt);

      const wheelbase = 3.9;
      if (Math.abs(sim.speedMs) > 0.05) {
        const angularVel = (sim.speedMs / wheelbase) * Math.tan(sim.steerAngle);
        sim.heading += angularVel * dt;
      }

      const fwdX = -Math.sin(sim.heading);
      const fwdZ = -Math.cos(sim.heading);
      sim.x += fwdX * sim.speedMs * dt;
      sim.z += fwdZ * sim.speedMs * dt;

      // Sample Road / Bridge / Plaza Surface Height & Pitch for Tractor
      const yCenter = getSurfaceHeightAt(sim.x, sim.z, world);
      const yFront = getSurfaceHeightAt(sim.x + fwdX * 2.5, sim.z + fwdZ * 2.5, world);
      const yRear = getSurfaceHeightAt(sim.x - fwdX * 2.5, sim.z - fwdZ * 2.5, world);
      sim.y = THREE.MathUtils.damp(sim.y, yCenter, 14, dt);
      const bridgePitch = Math.atan2(yFront - yRear, 5.0);

      const distMeters = Math.abs(sim.speedMs) * dt;
      if (distMeters > 0.001) {
        const fuelBurn = distMeters * (0.00055 + throttle * 0.00045) * (jobState?.trailerAttached ? 1.25 : 0.85);
        sim.fuelLitres = Math.max(0, sim.fuelLitres - fuelBurn);
        sim.kmAcc += (distMeters / 1000) * 38;
        if (sim.kmAcc >= 2) {
          propsRef.current.onDistanceTick(Math.round(sim.kmAcc));
          sim.kmAcc = 0;
        }
      }

      // Update Tractor Transform & Wheel Animations
      tractor.group.position.set(sim.x, sim.y, sim.z);
      tractor.group.rotation.order = 'YXZ';
      tractor.group.rotation.y = sim.heading;
      const suspPitch = (brakeInput * 0.02 - throttle * 0.014) * (sim.speedMs > 0.5 ? 1 : 0);
      sim.pitch = THREE.MathUtils.damp(sim.pitch, bridgePitch + suspPitch, 10, dt);
      tractor.group.rotation.x = sim.pitch;
      tractor.group.rotation.z = THREE.MathUtils.damp(
        tractor.group.rotation.z,
        -sim.steerAngle * Math.min(1, Math.abs(sim.speedMs) / 14) * 0.08,
        8,
        dt
      );

      sim.wheelSpin -= (sim.speedMs * dt) / 0.52;
      for (const fw of tractor.frontWheels) fw.rotation.y = sim.steerAngle;
      for (const sw of tractor.allSpinWheels) sw.rotation.x = sim.wheelSpin;
      tractor.steeringWheel.rotation.z = -sim.steerAngle * 3.8;

      // Articulated Semi-Trailer Kinematics with Bridge Elevation
      if (trailer) {
        if (jobState?.trailerAttached) {
          const fwWorldX = sim.x - fwdX * tractor.fifthWheelLocalZ;
          const fwWorldZ = sim.z - fwdZ * tractor.fifthWheelLocalZ;

          const tFwdX = -Math.sin(sim.trailerHeading);
          const tFwdZ = -Math.cos(sim.trailerHeading);
          const axleX = sim.trailerX - tFwdX * 8.35;
          const axleZ = sim.trailerZ - tFwdZ * 8.35;

          const desiredHeading = Math.atan2(-(fwWorldX - axleX), -(fwWorldZ - axleZ));
          let diff = desiredHeading - sim.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          diff = THREE.MathUtils.clamp(diff, -1.25, 1.25);

          sim.trailerHeading = sim.heading + diff;
          sim.trailerX = fwWorldX;
          sim.trailerZ = fwWorldZ;

          const tAxleY = getSurfaceHeightAt(axleX, axleZ, world);
          sim.trailerY = sim.y;
          sim.trailerPitch = Math.atan2(sim.y - tAxleY, 8.35);

          for (const tw of trailer.spinWheels) tw.rotation.x = sim.wheelSpin;
        }
        trailer.group.position.set(sim.trailerX, sim.trailerY, sim.trailerZ);
        trailer.group.rotation.order = 'YXZ';
        trailer.group.rotation.y = sim.trailerHeading;
        trailer.group.rotation.x = sim.trailerPitch;
      }

      // Lights, Brake Lamps, Indicators & Wipers
      const blinkOn = Math.floor(now / 380) % 2 === 0;
      const leftActive = (sim.leftInd || sim.hazards) && blinkOn;
      const rightActive = (sim.rightInd || sim.hazards) && blinkOn;

      tractor.leftIndMat.emissiveIntensity = leftActive ? 2.5 : 0;
      tractor.rightIndMat.emissiveIntensity = rightActive ? 2.5 : 0;
      tractor.brakeMat.emissiveIntensity = brakeInput > 0 || sim.handbrake ? 2.4 : sim.headlights ? 0.55 : 0.15;
      tractor.headlightLeft.intensity = sim.headlights ? 42 : 0;
      tractor.headlightRight.intensity = sim.headlights ? 42 : 0;

      if (trailer) {
        trailer.leftIndMat.emissiveIntensity = leftActive ? 2.5 : 0;
        trailer.rightIndMat.emissiveIntensity = rightActive ? 2.5 : 0;
        trailer.brakeMat.emissiveIntensity = tractor.brakeMat.emissiveIntensity;
      }

      if (sim.wipers) {
        sim.wiperPhase += dt * 5.5;
        const sweep = Math.sin(sim.wiperPhase) * 0.65;
        tractor.wiperLeft.rotation.z = sweep;
        tractor.wiperRight.rotation.z = sweep;
      } else {
        tractor.wiperLeft.rotation.z = THREE.MathUtils.damp(tractor.wiperLeft.rotation.z, 0, 8, dt);
        tractor.wiperRight.rotation.z = THREE.MathUtils.damp(tractor.wiperRight.rotation.z, 0, 8, dt);
      }

      // Building Colliders
      for (const col of world.colliders) {
        const dx = sim.x - col.x;
        const dz = sim.z - col.z;
        const dist = Math.hypot(dx, dz);
        const minR = col.radius + 2.2;
        if (dist < minR && dist > 0.01) {
          const push = minR - dist;
          sim.x += (dx / dist) * push;
          sim.z += (dz / dist) * push;
          if (Math.abs(sim.speedMs) > 3) {
            audioEngine.playCollision(Math.min(1, Math.abs(sim.speedMs) / 20));
            sim.shakeIntensity = 0.35;
            sim.damagePct = Math.min(100, sim.damagePct + 2.5);
            if (jobState?.trailerAttached) sim.cargoDamagePct = Math.min(100, sim.cargoDamagePct + 1.8);
          }
          sim.speedMs *= -0.25;
        }
      }

      // AI Traffic Update (with Bridge Elevation + UK Left / EU Right Rules)
      for (const ai of aiAgents) {
        const sample: RoadSplineSample = world.roadSamples[ai.roadIdx];
        const fromCity = CITY_MAP[sample.edge.from];
        const toCity = CITY_MAP[sample.edge.to];
        const isLeftHandRoad = fromCity.trafficSide === 'left' || toCity.trafficSide === 'left';

        const arcStep = (ai.speedMs * dt) / Math.max(100, sample.edge.lengthMeters);
        ai.t += arcStep * ai.dir;
        if (ai.t > 1) {
          ai.t = 1;
          ai.dir = -1;
        } else if (ai.t < 0) {
          ai.t = 0;
          ai.dir = 1;
        }

        const pt = sample.curve.getPoint(ai.t, _vec3A);
        const tan = sample.curve.getTangent(ai.t, _vec3B);
        const dirSign = ai.dir;
        const travelTanX = tan.x * dirSign;
        const travelTanZ = tan.z * dirSign;
        const rightNormX = -travelTanZ;
        const rightNormZ = travelTanX;

        const laneSign = isLeftHandRoad ? -1 : 1;
        ai.x = pt.x + rightNormX * ai.laneOffset * laneSign;
        ai.z = pt.z + rightNormZ * ai.laneOffset * laneSign;
        ai.y = computeBridgeElevation(ai.t, Boolean(sample.edge.isBridge));

        ai.mesh.position.set(ai.x, ai.y, ai.z);
        ai.mesh.rotation.y = Math.atan2(-travelTanX, -travelTanZ);

        const dx = sim.x - ai.x;
        const dz = sim.z - ai.z;
        const dist = Math.hypot(dx, dz);
        if (dist < ai.radius + 2.3 && Math.abs(sim.y - ai.y) < 3.5 && phase === 'playing') {
          const push = ai.radius + 2.3 - dist;
          if (dist > 0.01) {
            sim.x += (dx / dist) * push;
            sim.z += (dz / dist) * push;
          }
          if (sim.fineCooldown <= 0 && Math.abs(sim.speedMs) > 4.5) {
            audioEngine.playCollision(0.85);
            sim.shakeIntensity = 0.45;
            sim.damagePct = Math.min(100, sim.damagePct + 4);
            if (jobState?.trailerAttached) sim.cargoDamagePct = Math.min(100, sim.cargoDamagePct + 3.5);
            sim.speedMs *= 0.35;
            sim.fineCooldown = 6.0;
            propsRef.current.onFine(350, 'Traffic Collision Penalty');
          }
        }
      }

      // Motorway Toll Plazas (£) — Lift Barriers & Charge Toll Automatically
      for (const plaza of world.tollPlazas) {
        if (plaza.paidCooldown > 0) plaza.paidCooldown -= dt;
        const distPlaza = Math.hypot(sim.x - plaza.x, sim.z - plaza.z);
        const targetAngle = distPlaza < 38 ? 1.38 : 0;
        plaza.armAngle = THREE.MathUtils.damp(plaza.armAngle, targetAngle, 9, dt);
        plaza.barrierArmLeft.rotation.z = plaza.armAngle;
        plaza.barrierArmRight.rotation.z = -plaza.armAngle;

        if (phase === 'playing' && distPlaza < 14 && plaza.paidCooldown <= 0) {
          plaza.paidCooldown = 14.0;
          audioEngine.playPayoutChime();
          propsRef.current.onTollPaid(plaza.tollGbp, plaza.roadName);
        }
      }

      // Speed Camera Flash Animation & Enforcement
      if (sim.fineCooldown > 0) sim.fineCooldown -= dt;
      if (sim.ferryCooldown > 0) sim.ferryCooldown -= dt;

      for (const cam of world.speedCameras) {
        if (cam.flashTimer > 0) {
          cam.flashTimer = Math.max(0, cam.flashTimer - dt);
          cam.flashMat.emissiveIntensity = 0.15 + (cam.flashTimer / 0.4) * 14;
        }
        if (
          phase === 'playing' &&
          sim.fineCooldown <= 0 &&
          Math.abs(sim.y - cam.y) < 4.5 &&
          Math.hypot(sim.x - cam.x, sim.z - cam.z) < 22
        ) {
          if (speedKmhAbs > cam.limitKmh + 5) {
            sim.fineCooldown = 6.0;
            cam.flashTimer = 0.4;
            cam.flashMat.emissiveIntensity = 14;
            audioEngine.playCameraFlash();
            propsRef.current.onFine(140, `Speed Camera (${cam.roadName})`);
          }
        }
      }

      const nearestCity = findNearestCity(sim.x, sim.z);
      const nearestZone = world.cityZones[nearestCity.id];
      const distCityCenter = Math.hypot(sim.x - nearestCity.x, sim.z - nearestCity.z);

      if (distCityCenter < 110 && !cr.discoveredCities.includes(nearestCity.id)) {
        propsRef.current.onDiscoverCity(nearestCity.id);
      }
      if (nearestCity.country !== sim.lastCountry) {
        const prevSide = sim.lastTrafficSide;
        sim.lastCountry = nearestCity.country;
        sim.lastTrafficSide = nearestCity.trafficSide;
        if (prevSide !== nearestCity.trafficSide) {
          propsRef.current.onAlert(
            'border',
            `Entered ${nearestCity.country}`,
            nearestCity.trafficSide === 'left'
              ? 'UK/Ireland Rule: DRIVE ON THE LEFT (MPH)'
              : 'Continental Rule: DRIVE ON THE RIGHT (KM/H)'
          );
        } else {
          propsRef.current.onAlert('border', `Welcome to ${nearestCity.country}`, `Approaching ${nearestCity.name}`);
        }
      }

      const atFuel = nearestZone
        ? Math.hypot(sim.x - nearestZone.fuelPos.x, sim.z - nearestZone.fuelPos.z) < 13
        : false;
      if (atFuel && keys.has('Enter') && phase === 'playing' && mv === 'none') {
        sim.fuelTickAcc += dt;
        if (sim.fuelTickAcc >= 0.25) {
          sim.fuelTickAcc = 0;
          engineActionsRef.current?.refuelStep(28);
        }
      }

      // Compute Route Info for In-Dash Sat-Nav & HUD
      let distanceRemainingKm = 0;
      let etaSeconds = 0;
      let nextTurnBearingDeg = 0;
      let nextWaypointName = nearestCity.name;
      let speedLimitKmh = nearestCity.trafficSide === 'left' ? 96 : 85;

      for (const rs of world.roadSamples) {
        const mid = rs.points[Math.floor(rs.points.length / 2)];
        if (Math.hypot(sim.x - mid.x, sim.z - mid.z) < rs.edge.lengthMeters * 0.55) {
          speedLimitKmh = rs.edge.speedLimitKmh;
          break;
        }
      }

      if (jobState) {
        const destCity = CITY_MAP[jobState.job.destinationCityId];
        const targetPt = !jobState.trailerAttached
          ? world.cityZones[jobState.job.originCityId].depotPos
          : world.cityZones[jobState.job.destinationCityId]?.depotPos ?? destCity;

        const worldDist = Math.hypot(targetPt.x - sim.x, targetPt.z - sim.z);
        distanceRemainingKm = Math.round((worldDist / 1000) * 38);
        etaSeconds = Math.round(worldDist / Math.max(12, Math.abs(sim.speedMs) || 20));
        const bearingToTarget = Math.atan2(-(targetPt.x - sim.x), -(targetPt.z - sim.z));
        let relDeg = THREE.MathUtils.radToDeg(bearingToTarget - sim.heading);
        while (relDeg > 180) relDeg -= 360;
        while (relDeg < -180) relDeg += 360;
        nextTurnBearingDeg = relDeg;
        nextWaypointName = !jobState.trailerAttached
          ? `Pickup: ${CITY_MAP[jobState.job.originCityId].name} Depot`
          : `Dest: ${destCity.name}`;
      }

      // Update Centered Instrument Cluster & In-Dash Sat-Nav Screen
      tractor.dashDisplay.update(
        speedKmhAbs,
        sim.rpm,
        sim.gear === -1 ? 'R' : sim.gear === 0 ? 'N' : `D${sim.gear}`,
        sim.fuelLitres / Math.max(1, maxFuelLitres),
        cr.balanceGbp,
        nearestCity.trafficSide === 'left',
        leftActive,
        rightActive
      );
      tractor.satNavDisplay.update(
        nearestCity.name,
        nearestCity.countryCode,
        jobState ? CITY_MAP[jobState.job.destinationCityId]?.name ?? null : null,
        distanceRemainingKm,
        jobState ? jobState.job.payoutGbp : 0,
        speedLimitKmh,
        nearestCity.trafficSide === 'left',
        nextTurnBearingDeg
      );

      // Automatic Dynamic Day / Night Cycle (1 game hour every ~14s; manual Garage presets still override!)
      if (
        Math.abs(cr.timeOfDayHours - sim.lastPropTimeHours) > 0.01 &&
        Math.abs(cr.timeOfDayHours - sim.lastSyncedTimeHours) > 0.01
      ) {
        sim.timeOfDayHours = cr.timeOfDayHours;
      }
      sim.lastPropTimeHours = cr.timeOfDayHours;

      if (mv === 'none') {
        const timeSpeed = phase === 'playing' ? 0.072 : 0.032; // ~5.5 min full 24h cycle while driving
        sim.timeOfDayHours = (sim.timeOfDayHours + dt * timeSpeed) % 24;
      }

      sim.timeSyncAcc += dt;
      if (sim.timeSyncAcc >= 1.0) {
        sim.timeSyncAcc = 0;
        sim.lastSyncedTimeHours = sim.timeOfDayHours;
        propsRef.current.onTimeSync(sim.timeOfDayHours);
      }

      const tod = sim.timeOfDayHours;
      const sunAngle = ((tod - 6) / 24) * Math.PI * 2;
      const sunDir = _vec3A.set(Math.cos(sunAngle), Math.sin(sunAngle), -0.34).normalize();
      const sunElev = sunDir.y;

      const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.08, 0.36);
      const twilightFactor = Math.exp(-Math.pow((sunElev - 0.03) / 0.17, 2));
      const nightFactor = 1 - THREE.MathUtils.smoothstep(sunElev, -0.18, 0.08);
      const isDawn = tod < 12;

      activeSky
        .copy(skyNight)
        .lerp(skyDay, dayFactor)
        .lerp(isDawn ? skyDawn : skyDusk, twilightFactor * 0.72);
      (scene.background as THREE.Color).copy(activeSky);
      const fog = scene.fog as THREE.FogExp2;
      fog.color.copy(activeSky);
      fog.density = 0.00095 + nightFactor * 0.00045;

      // Orbit Sun & Moon & Starfield around Truck
      sunDisc.position.set(
        sim.x + sunDir.x * 1750,
        sim.y + sunDir.y * 1750,
        sim.z + sunDir.z * 1750
      );
      sunDisc.visible = sunElev > -0.1;
      (sunDisc.material as THREE.MeshBasicMaterial).color
        .copy(sunColorWarm)
        .lerp(sunColorDay, THREE.MathUtils.smoothstep(sunElev, 0.0, 0.38));

      moonDisc.position.set(
        sim.x - sunDir.x * 1750,
        sim.y - sunDir.y * 1750,
        sim.z - sunDir.z * 1750
      );
      moonDisc.visible = -sunElev > -0.1;

      starField.position.set(sim.x, sim.y, sim.z);
      starMat.opacity = nightFactor * 0.92;
      starField.visible = nightFactor > 0.03;

      // Directional Sunlight -> Moonlight Crossfade along Celestial Arc
      if (sunElev > 0.02) {
        sunLight.position.set(
          sim.x + sunDir.x * 95,
          sim.y + Math.max(12, sunDir.y * 95),
          sim.z + sunDir.z * 95
        );
        sunLight.color.copy(sunColorWarm).lerp(sunColorDay, THREE.MathUtils.smoothstep(sunElev, 0.02, 0.42));
        sunLight.intensity = 0.35 + dayFactor * 1.65;
      } else {
        const moonElev = Math.max(0.28, -sunDir.y);
        sunLight.position.set(
          sim.x - sunDir.x * 85,
          sim.y + moonElev * 85,
          sim.z - sunDir.z * 85
        );
        sunLight.color.copy(moonColor);
        sunLight.intensity = 0.36 + nightFactor * 0.14;
      }
      sunLight.target.position.set(sim.x, sim.y, sim.z);

      hemiLight.color.copy(hemiSkyNight).lerp(hemiSkyDay, dayFactor);
      hemiLight.groundColor.copy(hemiGroundNight).lerp(hemiGroundDay, dayFactor);
      hemiLight.intensity = 0.38 + dayFactor * 0.56;
      renderer.toneMappingExposure = 0.96 + dayFactor * 0.18;

      // Illuminate Motorway Streetlamps & Auto-Headlights on Dusk/Dawn Transition
      world.lampBulbMat.emissiveIntensity = THREE.MathUtils.lerp(0, 2.5, nightFactor + twilightFactor * 0.45);
      const isNightNow = tod >= 18.5 || tod < 6.0;
      if (isNightNow !== sim.wasNightPeriod) {
        sim.wasNightPeriod = isNightNow;
        if (phase === 'playing') {
          sim.headlights = isNightNow;
        }
      }

      // Camera Update & Working Mirrors
      if (sim.shakeIntensity > 0.001) {
        sim.shakeIntensity = THREE.MathUtils.damp(sim.shakeIntensity, 0, 8, dt);
      }
      const shakeX = (Math.random() - 0.5) * sim.shakeIntensity;
      const shakeY = (Math.random() - 0.5) * sim.shakeIntensity;

      const isCabView = phase === 'playing' && sim.cameraMode === 'cab';
      const targetFov = isCabView ? 70 : 62;
      const targetNear = isCabView ? 0.22 : 0.7;
      if (Math.abs(camera.fov - targetFov) > 0.1 || Math.abs(camera.near - targetNear) > 0.05) {
        camera.fov = targetFov;
        camera.near = targetNear;
        camera.updateProjectionMatrix();
      }

      if (phase === 'title') {
        tractor.interiorGroup.visible = false;
        tractor.extWindscreen.visible = true;
        const ang = now * 0.00028;
        camera.position.set(sim.x + Math.cos(ang) * 14.5, sim.y + 4.4, sim.z + Math.sin(ang) * 14.5);
        camera.lookAt(sim.x, sim.y + 2.2, sim.z + 2);
      } else if (sim.cameraMode === 'cab') {
        // Unobstructed Centered Luxury Euro Cockpit (X = 0)
        tractor.interiorGroup.visible = true;
        tractor.extWindscreen.visible = false;

        _eulerA.set(sim.pitch, sim.heading, 0, 'YXZ');
        _quatA.setFromEuler(_eulerA);

        // Render 3 Live Rear-View Mirrors into offscreen WebGLRenderTargets
        sim.mirrorFrameCounter++;
        if (!isSoftwareGl || sim.mirrorFrameCounter % 3 === 0) {
          tractor.leftMirrorMesh.visible = false;
          tractor.rightMirrorMesh.visible = false;
          tractor.centerMirrorMesh.visible = false;
          tractor.interiorGroup.visible = false;

          // Left Wing Mirror Camera (looking back + slightly out left)
          _vec3A.set(-1.42, 2.74, -2.28).applyQuaternion(_quatA).add(tractor.group.position);
          leftMirrorCam.position.copy(_vec3A);
          _vec3B.set(-2.9, 2.1, 14).applyQuaternion(_quatA).add(tractor.group.position);
          leftMirrorCam.lookAt(_vec3B);
          renderer.setRenderTarget(leftMirrorRT);
          renderer.render(scene, leftMirrorCam);

          // Right Wing Mirror Camera (looking back + slightly out right)
          _vec3A.set(1.42, 2.74, -2.28).applyQuaternion(_quatA).add(tractor.group.position);
          rightMirrorCam.position.copy(_vec3A);
          _vec3B.set(2.9, 2.1, 14).applyQuaternion(_quatA).add(tractor.group.position);
          rightMirrorCam.lookAt(_vec3B);
          renderer.setRenderTarget(rightMirrorRT);
          renderer.render(scene, rightMirrorCam);

          // Overhead Center Rear-View Mirror Camera
          _vec3A.set(0, 3.31, -2.18).applyQuaternion(_quatA).add(tractor.group.position);
          centerMirrorCam.position.copy(_vec3A);
          _vec3B.set(0, 2.7, 22).applyQuaternion(_quatA).add(tractor.group.position);
          centerMirrorCam.lookAt(_vec3B);
          renderer.setRenderTarget(centerMirrorRT);
          renderer.render(scene, centerMirrorCam);

          renderer.setRenderTarget(null);
          tractor.interiorGroup.visible = true;
          tractor.leftMirrorMesh.visible = true;
          tractor.rightMirrorMesh.visible = true;
          tractor.centerMirrorMesh.visible = true;
        }

        // Main Centered Cab Camera (X = 0, Y = 2.76, Z = -1.46)
        _vec3A.set(0, 2.76, -1.46).applyQuaternion(_quatA).add(tractor.group.position);
        camera.position.set(_vec3A.x + shakeX * 0.25, _vec3A.y + shakeY * 0.25, _vec3A.z);

        const lookYaw = sim.heading + sim.camOrbitYaw + sim.steerAngle * 0.22;
        _vec3B.set(
          -Math.sin(lookYaw),
          Math.sin(sim.pitch) - sim.camOrbitPitch * 0.45,
          -Math.cos(lookYaw)
        );
        _vec3C.copy(camera.position).addScaledVector(_vec3B, 20);
        camera.lookAt(_vec3C);
      } else if (sim.cameraMode === 'hood') {
        tractor.interiorGroup.visible = false;
        tractor.extWindscreen.visible = true;
        _eulerA.set(sim.pitch, sim.heading, 0, 'YXZ');
        _quatA.setFromEuler(_eulerA);
        _vec3A.set(0, 2.2, -3.1).applyQuaternion(_quatA).add(tractor.group.position);
        camera.position.copy(_vec3A);
        _vec3B.set(_vec3A.x - Math.sin(sim.heading) * 20, sim.y + 1.8, _vec3A.z - Math.cos(sim.heading) * 20);
        camera.lookAt(_vec3B);
      } else {
        tractor.interiorGroup.visible = false;
        tractor.extWindscreen.visible = true;
        const distBack = sim.cameraMode === 'orbit' ? 18 : jobState?.trailerAttached ? 17.5 : 12.5;
        const height = sim.cameraMode === 'orbit' ? 6.2 : 5.4;
        const yaw = sim.heading + (sim.cameraMode === 'orbit' ? now * 0.00035 + sim.camOrbitYaw : sim.camOrbitYaw);

        const targetCamX = sim.x + Math.sin(yaw) * distBack;
        const targetCamZ = sim.z + Math.cos(yaw) * distBack;
        const targetCamY = sim.y + height + sim.camOrbitPitch * 6;

        const dampFactor = 1 - Math.exp(-7.5 * dt);
        camPos.x = THREE.MathUtils.lerp(camPos.x, targetCamX, dampFactor);
        camPos.y = THREE.MathUtils.lerp(camPos.y, targetCamY, dampFactor);
        camPos.z = THREE.MathUtils.lerp(camPos.z, targetCamZ, dampFactor);

        camera.position.set(camPos.x + shakeX, camPos.y + shakeY, camPos.z);

        const targetLookX = sim.x - Math.sin(sim.heading) * 6;
        const targetLookZ = sim.z - Math.cos(sim.heading) * 6;
        camLook.x = THREE.MathUtils.lerp(camLook.x, targetLookX, dampFactor * 1.2);
        camLook.y = THREE.MathUtils.lerp(camLook.y, sim.y + 2.3, dampFactor * 1.2);
        camLook.z = THREE.MathUtils.lerp(camLook.z, targetLookZ, dampFactor * 1.2);
        camera.lookAt(camLook);
      }

      audioEngine.updateEngine(
        sim.rpm,
        throttle,
        phase === 'playing' && mv === 'none' && sim.engineRunning,
        leftActive || rightActive
      );

      telemetryTimer += dt;
      if (telemetryTimer >= 0.085) {
        telemetryTimer = 0;

        const atDepot = nearestZone
          ? Math.hypot(sim.x - nearestZone.depotPos.x, sim.z - nearestZone.depotPos.z) < 14
          : false;
        const atPickupBay = Boolean(atDepot && jobState && !jobState.trailerAttached && nearestCity.id === jobState.job.originCityId);
        const atDeliveryBay = Boolean(atDepot && jobState && jobState.trailerAttached && nearestCity.id === jobState.job.destinationCityId);
        const atGarage = Boolean(
          nearestZone?.garagePos && Math.hypot(sim.x - nearestZone.garagePos.x, sim.z - nearestZone.garagePos.z) < 12
        );

        let nearbyFerry: FerryPrompt | null = null;
        if (
          nearestZone?.ferryPos &&
          sim.ferryCooldown <= 0 &&
          Math.hypot(sim.x - nearestZone.ferryPos.x, sim.z - nearestZone.ferryPos.z) < 14
        ) {
          const fEdges = getConnectedRoads(nearestCity.id).filter((r) => r.isFerry);
          if (fEdges.length > 0) {
            let chosen = fEdges[0];
            if (jobState) {
              const m = fEdges.find((r) => jobState.routeCityIds.includes(r.from) && jobState.routeCityIds.includes(r.to));
              if (m) chosen = m;
            }
            const destId = chosen.from === nearestCity.id ? chosen.to : chosen.from;
            const destCity = CITY_MAP[destId];
            if (destCity) {
              nearbyFerry = {
                edgeId: chosen.id,
                fromCity: nearestCity,
                toCity: destCity,
                fareGbp: chosen.ferryFareGbp,
                crossingName: chosen.name,
              };
            }
          }
        }

        propsRef.current.onTelemetry({
          speedKmh: speedKmhAbs,
          maxSpeedKmh: spec.maxSpeedKmh,
          speedLimitKmh,
          rpm: sim.rpm,
          gear: sim.gear,
          gearLabel: sim.gear === -1 ? 'R' : sim.gear === 0 ? 'N' : `D${sim.gear}`,
          fuelLitres: sim.fuelLitres,
          maxFuelLitres,
          damagePct: sim.damagePct,
          cargoDamagePct: sim.cargoDamagePct,
          cruiseControlKmh: sim.cruiseKmh,
          handbrake: sim.handbrake,
          headlights: sim.headlights,
          highBeams: false,
          wipers: sim.wipers,
          leftIndicator: sim.leftInd,
          rightIndicator: sim.rightInd,
          hazards: sim.hazards,
          cameraMode: sim.cameraMode,
          nearestCity,
          currentCountry: nearestCity.country,
          trafficSide: nearestCity.trafficSide,
          posX: sim.x,
          posZ: sim.z,
          headingRad: sim.heading,
          trailerAttached: Boolean(jobState?.trailerAttached),
          atFuelStation: atFuel,
          fuelStationPriceGbp: nearestCity.fuelPriceGbp,
          atPickupBay,
          atDeliveryBay,
          atGarage,
          nearbyFerry,
          distanceRemainingKm,
          etaSeconds,
          nextTurnBearingDeg,
          nextWaypointName,
          timeOfDayHours: sim.timeOfDayHours,
          engineRunning: sim.engineRunning,
        });
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      leftMirrorRT.dispose();
      rightMirrorRT.dispose();
      centerMirrorRT.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="fixed inset-0 w-screen h-screen overflow-hidden" />;
};
