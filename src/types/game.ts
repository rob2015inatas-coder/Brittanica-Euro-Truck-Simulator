export type TrafficSide = 'left' | 'right';

export type BiomeType =
  | 'british_green'
  | 'scottish_highlands'
  | 'chalk_coast'
  | 'european_plains'
  | 'alpine'
  | 'mediterranean'
  | 'iberian'
  | 'nordic';

export type CameraMode = 'cab' | 'chase' | 'hood' | 'orbit';

export type ModalView = 'none' | 'market' | 'map' | 'garage' | 'pause' | 'delivery' | 'ferry';

export type TrailerStyle = 'curtainsider' | 'refrigerated' | 'tanker' | 'flatbed';

export interface CityNode {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  region: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
  biome: BiomeType;
  trafficSide: TrafficSide;
  fuelPriceGbp: number; // £ per litre
  hasFerry?: boolean;
  isCapital?: boolean;
  landmarkType: 'tower' | 'arch' | 'port' | 'industrial' | 'cathedral' | 'alpine';
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  name: string; // e.g. M20, A1, E40, Eurotunnel
  isFerry: boolean;
  isBridge?: boolean;
  bridgeName?: string;
  ferryFareGbp: number;
  tollGbp: number;
  speedLimitKmh: number;
  lanesPerDirection: number;
  waypoints: [number, number][]; // world [x, z]
  lengthMeters: number;
}

export interface FreightJob {
  id: string;
  cargoName: string;
  cargoCategory: string;
  weightTonnes: number;
  originCityId: string;
  destinationCityId: string;
  distanceKm: number;
  payoutGbp: number;
  bonusPayoutGbp: number;
  deadlineSeconds: number;
  fragile: boolean;
  adrHazardous: boolean;
  trailerStyle: TrailerStyle;
  trailerColor: string;
  companyName: string;
}

export interface TruckModelSpec {
  id: string;
  brand: string;
  model: string;
  priceGbp: number;
  basePowerBhp: number;
  baseTorqueNm: number;
  baseFuelLitres: number;
  maxSpeedKmh: number;
  maxSpeedMph: number;
  cabColor: string;
  minLevel: number;
  description: string;
}

export interface OwnedTruck {
  uid: string;
  specId: string;
  customName: string;
  paintHex: string;
  engineTier?: number;
  gearboxTier?: number;
  tankTier?: number;
  wearPct: number; // 0..100
  odometerKm: number;
}

export interface CareerState {
  companyName: string;
  driverName: string;
  balanceGbp: number;
  xp: number;
  level: number;
  currentCityId: string;
  discoveredCities: string[];
  ownedGarages: string[];
  ownedTrucks: OwnedTruck[];
  activeTruckUid: string;
  completedJobs: number;
  totalDistanceKm: number;
  totalFinesGbp: number;
  totalFuelSpentGbp: number;
  manualGearbox: boolean;
  muted: boolean;
  timeOfDayHours: number; // 0..24
}

export interface ActiveJobState {
  job: FreightJob;
  trailerAttached: boolean;
  elapsedSeconds: number;
  cargoDamagePct: number;
  routeCityIds: string[];
  routeDistanceMeters: number;
}

export interface ActiveAlert {
  id: number;
  type: 'fine' | 'border' | 'info' | 'depot' | 'fuel' | 'ferry';
  title: string;
  message: string;
  amountGbp?: number;
  expiresAt: number;
}

export interface FerryPrompt {
  edgeId: string;
  fromCity: CityNode;
  toCity: CityNode;
  fareGbp: number;
  crossingName: string;
}

export interface DeliverySummary {
  job: FreightJob;
  basePayGbp: number;
  timeBonusGbp: number;
  precisionBonusGbp: number;
  damagePenaltyGbp: number;
  netPayoutGbp: number;
  xpEarned: number;
  elapsedSeconds: number;
  cargoDamagePct: number;
}

export interface TruckTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  speedLimitKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..12 = D1..D12
  gearLabel: string;
  fuelLitres: number;
  maxFuelLitres: number;
  damagePct: number;
  cargoDamagePct: number;
  cruiseControlKmh: number | null;
  handbrake: boolean;
  headlights: boolean;
  highBeams: boolean;
  wipers: boolean;
  leftIndicator: boolean;
  rightIndicator: boolean;
  hazards: boolean;
  cameraMode: CameraMode;
  nearestCity: CityNode;
  currentCountry: string;
  trafficSide: TrafficSide;
  posX: number;
  posZ: number;
  headingRad: number;
  trailerAttached: boolean;
  atFuelStation: boolean;
  fuelStationPriceGbp: number;
  atPickupBay: boolean;
  atDeliveryBay: boolean;
  atGarage: boolean;
  nearbyFerry: FerryPrompt | null;
  distanceRemainingKm: number;
  etaSeconds: number;
  nextTurnBearingDeg: number;
  nextWaypointName: string;
  timeOfDayHours: number;
  engineRunning: boolean;
}
