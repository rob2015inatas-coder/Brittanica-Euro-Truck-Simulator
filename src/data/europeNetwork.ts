import { BiomeType, CityNode, FreightJob, RoadEdge, TrafficSide, TruckModelSpec } from '../types/game';

// Scale: compressed 1:19-style ETS2 projection centered on London (51.50, -0.12)
// 1 deg lon ~ 1050 world meters, 1 deg lat ~ 1550 world meters
// Full UK + Europe spans roughly 48km x 46km of drivable world space!
const ORIGIN_LAT = 51.50;
const ORIGIN_LON = -0.12;
const LON_SCALE = 1050;
const LAT_SCALE = 1550;

export function latLonToWorld(lat: number, lon: number): { x: number; z: number } {
  return {
    x: (lon - ORIGIN_LON) * LON_SCALE,
    z: -(lat - ORIGIN_LAT) * LAT_SCALE,
  };
}

interface RawCity {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  region: string;
  lat: number;
  lon: number;
  biome: BiomeType;
  trafficSide: TrafficSide;
  fuelPriceGbp: number;
  hasFerry?: boolean;
  isCapital?: boolean;
  landmarkType: CityNode['landmarkType'];
}

const RAW_CITIES: RawCity[] = [
  // === ENTIRE UNITED KINGDOM & IRELAND (Left-Hand Traffic) ===
  { id: 'london', name: 'London', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 51.507, lon: -0.128, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.49, isCapital: true, landmarkType: 'tower' },
  { id: 'dover', name: 'Dover', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 51.128, lon: 1.313, biome: 'chalk_coast', trafficSide: 'left', fuelPriceGbp: 1.54, hasFerry: true, landmarkType: 'port' },
  { id: 'plymouth', name: 'Plymouth', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 50.375, lon: -4.142, biome: 'chalk_coast', trafficSide: 'left', fuelPriceGbp: 1.51, hasFerry: true, landmarkType: 'port' },
  { id: 'bristol', name: 'Bristol', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 51.454, lon: -2.588, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.47, landmarkType: 'arch' },
  { id: 'cardiff', name: 'Cardiff', country: 'United Kingdom', countryCode: 'UK', region: 'Wales', lat: 51.481, lon: -3.179, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.46, isCapital: true, landmarkType: 'industrial' },
  { id: 'birmingham', name: 'Birmingham', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 52.486, lon: -1.890, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.45, landmarkType: 'industrial' },
  { id: 'manchester', name: 'Manchester', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 53.481, lon: -2.243, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.45, landmarkType: 'industrial' },
  { id: 'liverpool', name: 'Liverpool', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 53.408, lon: -2.992, biome: 'chalk_coast', trafficSide: 'left', fuelPriceGbp: 1.46, hasFerry: true, landmarkType: 'port' },
  { id: 'leeds', name: 'Leeds', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 53.801, lon: -1.549, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.44, landmarkType: 'industrial' },
  { id: 'hull', name: 'Kingston upon Hull', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 53.745, lon: -0.336, biome: 'chalk_coast', trafficSide: 'left', fuelPriceGbp: 1.46, hasFerry: true, landmarkType: 'port' },
  { id: 'newcastle', name: 'Newcastle', country: 'United Kingdom', countryCode: 'UK', region: 'England', lat: 54.978, lon: -1.617, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.45, hasFerry: true, landmarkType: 'arch' },
  { id: 'edinburgh', name: 'Edinburgh', country: 'United Kingdom', countryCode: 'UK', region: 'Scotland', lat: 55.953, lon: -3.188, biome: 'scottish_highlands', trafficSide: 'left', fuelPriceGbp: 1.48, isCapital: true, landmarkType: 'cathedral' },
  { id: 'glasgow', name: 'Glasgow', country: 'United Kingdom', countryCode: 'UK', region: 'Scotland', lat: 55.864, lon: -4.252, biome: 'scottish_highlands', trafficSide: 'left', fuelPriceGbp: 1.47, hasFerry: true, landmarkType: 'industrial' },
  { id: 'aberdeen', name: 'Aberdeen', country: 'United Kingdom', countryCode: 'UK', region: 'Scotland', lat: 57.149, lon: -2.094, biome: 'scottish_highlands', trafficSide: 'left', fuelPriceGbp: 1.52, landmarkType: 'port' },
  { id: 'belfast', name: 'Belfast', country: 'United Kingdom', countryCode: 'UK', region: 'N. Ireland', lat: 54.597, lon: -5.930, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.44, hasFerry: true, isCapital: true, landmarkType: 'port' },
  { id: 'dublin', name: 'Dublin', country: 'Ireland', countryCode: 'IE', region: 'Leinster', lat: 53.349, lon: -6.260, biome: 'british_green', trafficSide: 'left', fuelPriceGbp: 1.50, hasFerry: true, isCapital: true, landmarkType: 'port' },

  // === FRANCE & BENELUX (Right-Hand Traffic) ===
  { id: 'calais', name: 'Calais', country: 'France', countryCode: 'FR', region: 'Hauts-de-France', lat: 50.951, lon: 1.858, biome: 'chalk_coast', trafficSide: 'right', fuelPriceGbp: 1.55, hasFerry: true, landmarkType: 'port' },
  { id: 'paris', name: 'Paris', country: 'France', countryCode: 'FR', region: 'Île-de-France', lat: 48.856, lon: 2.352, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.58, isCapital: true, landmarkType: 'tower' },
  { id: 'bordeaux', name: 'Bordeaux', country: 'France', countryCode: 'FR', region: 'Nouvelle-Aquitaine', lat: 44.837, lon: -0.579, biome: 'mediterranean', trafficSide: 'right', fuelPriceGbp: 1.53, landmarkType: 'arch' },
  { id: 'lyon', name: 'Lyon', country: 'France', countryCode: 'FR', region: 'Auvergne-Rhône', lat: 45.764, lon: 4.835, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.54, landmarkType: 'industrial' },
  { id: 'marseille', name: 'Marseille', country: 'France', countryCode: 'FR', region: 'Provence', lat: 43.296, lon: 5.369, biome: 'mediterranean', trafficSide: 'right', fuelPriceGbp: 1.56, hasFerry: true, landmarkType: 'port' },
  { id: 'strasbourg', name: 'Strasbourg', country: 'France', countryCode: 'FR', region: 'Grand Est', lat: 48.573, lon: 7.752, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.52, landmarkType: 'cathedral' },
  { id: 'brussels', name: 'Brussels', country: 'Belgium', countryCode: 'BE', region: 'Brussels', lat: 50.850, lon: 4.351, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.49, isCapital: true, landmarkType: 'arch' },
  { id: 'rotterdam', name: 'Rotterdam', country: 'Netherlands', countryCode: 'NL', region: 'South Holland', lat: 51.924, lon: 4.477, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.61, hasFerry: true, landmarkType: 'port' },
  { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', countryCode: 'NL', region: 'North Holland', lat: 52.367, lon: 4.904, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.63, isCapital: true, landmarkType: 'port' },

  // === GERMANY & ALPS ===
  { id: 'cologne', name: 'Cologne', country: 'Germany', countryCode: 'DE', region: 'NRW', lat: 50.937, lon: 6.960, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.48, landmarkType: 'cathedral' },
  { id: 'hamburg', name: 'Hamburg', country: 'Germany', countryCode: 'DE', region: 'Hamburg', lat: 53.551, lon: 9.993, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.49, landmarkType: 'port' },
  { id: 'berlin', name: 'Berlin', country: 'Germany', countryCode: 'DE', region: 'Brandenburg', lat: 52.520, lon: 13.405, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.47, isCapital: true, landmarkType: 'tower' },
  { id: 'frankfurt', name: 'Frankfurt', country: 'Germany', countryCode: 'DE', region: 'Hesse', lat: 50.110, lon: 8.682, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.48, landmarkType: 'tower' },
  { id: 'munich', name: 'Munich', country: 'Germany', countryCode: 'DE', region: 'Bavaria', lat: 48.135, lon: 11.582, biome: 'alpine', trafficSide: 'right', fuelPriceGbp: 1.50, landmarkType: 'industrial' },
  { id: 'zurich', name: 'Zurich', country: 'Switzerland', countryCode: 'CH', region: 'Alps', lat: 47.376, lon: 8.541, biome: 'alpine', trafficSide: 'right', fuelPriceGbp: 1.66, isCapital: true, landmarkType: 'alpine' },

  // === IBERIA ===
  { id: 'bilbao', name: 'Bilbao', country: 'Spain', countryCode: 'ES', region: 'Basque Country', lat: 43.263, lon: -2.935, biome: 'iberian', trafficSide: 'right', fuelPriceGbp: 1.36, hasFerry: true, landmarkType: 'port' },
  { id: 'madrid', name: 'Madrid', country: 'Spain', countryCode: 'ES', region: 'Castile', lat: 40.416, lon: -3.703, biome: 'iberian', trafficSide: 'right', fuelPriceGbp: 1.35, isCapital: true, landmarkType: 'tower' },
  { id: 'barcelona', name: 'Barcelona', country: 'Spain', countryCode: 'ES', region: 'Catalonia', lat: 41.387, lon: 2.168, biome: 'mediterranean', trafficSide: 'right', fuelPriceGbp: 1.38, hasFerry: true, landmarkType: 'cathedral' },
  { id: 'lisbon', name: 'Lisbon', country: 'Portugal', countryCode: 'PT', region: 'Lisboa', lat: 38.722, lon: -9.139, biome: 'iberian', trafficSide: 'right', fuelPriceGbp: 1.42, isCapital: true, landmarkType: 'arch' },

  // === ITALY ===
  { id: 'milan', name: 'Milan', country: 'Italy', countryCode: 'IT', region: 'Lombardy', lat: 45.464, lon: 9.190, biome: 'alpine', trafficSide: 'right', fuelPriceGbp: 1.57, landmarkType: 'cathedral' },
  { id: 'venice', name: 'Venice', country: 'Italy', countryCode: 'IT', region: 'Veneto', lat: 45.440, lon: 12.315, biome: 'mediterranean', trafficSide: 'right', fuelPriceGbp: 1.56, landmarkType: 'port' },
  { id: 'rome', name: 'Rome', country: 'Italy', countryCode: 'IT', region: 'Lazio', lat: 41.902, lon: 12.496, biome: 'mediterranean', trafficSide: 'right', fuelPriceGbp: 1.59, isCapital: true, landmarkType: 'arch' },

  // === CENTRAL, EASTERN, BALKANS & NORDICS ===
  { id: 'prague', name: 'Prague', country: 'Czechia', countryCode: 'CZ', region: 'Bohemia', lat: 50.075, lon: 14.437, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.32, isCapital: true, landmarkType: 'cathedral' },
  { id: 'vienna', name: 'Vienna', country: 'Austria', countryCode: 'AT', region: 'Lower Austria', lat: 48.208, lon: 16.373, biome: 'alpine', trafficSide: 'right', fuelPriceGbp: 1.44, isCapital: true, landmarkType: 'cathedral' },
  { id: 'warsaw', name: 'Warsaw', country: 'Poland', countryCode: 'PL', region: 'Masovia', lat: 52.229, lon: 21.012, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.24, isCapital: true, landmarkType: 'tower' },
  { id: 'budapest', name: 'Budapest', country: 'Hungary', countryCode: 'HU', region: 'Central Hungary', lat: 47.497, lon: 19.040, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.30, isCapital: true, landmarkType: 'arch' },
  { id: 'bucharest', name: 'Bucharest', country: 'Romania', countryCode: 'RO', region: 'Wallachia', lat: 44.426, lon: 26.102, biome: 'european_plains', trafficSide: 'right', fuelPriceGbp: 1.26, isCapital: true, landmarkType: 'arch' },
  { id: 'athens', name: 'Athens', country: 'Greece', countryCode: 'GR', region: 'Attica', lat: 37.983, lon: 23.727, biome: 'mediterranean', trafficSide: 'right', fuelPriceGbp: 1.55, isCapital: true, landmarkType: 'arch' },
  { id: 'copenhagen', name: 'Copenhagen', country: 'Denmark', countryCode: 'DK', region: 'Zealand', lat: 55.676, lon: 12.568, biome: 'nordic', trafficSide: 'right', fuelPriceGbp: 1.62, hasFerry: true, isCapital: true, landmarkType: 'port' },
  { id: 'oslo', name: 'Oslo', country: 'Norway', countryCode: 'NO', region: 'Eastern Norway', lat: 59.913, lon: 10.752, biome: 'nordic', trafficSide: 'right', fuelPriceGbp: 1.74, isCapital: true, landmarkType: 'alpine' },
  { id: 'stockholm', name: 'Stockholm', country: 'Sweden', countryCode: 'SE', region: 'Svealand', lat: 59.329, lon: 18.068, biome: 'nordic', trafficSide: 'right', fuelPriceGbp: 1.65, hasFerry: true, isCapital: true, landmarkType: 'port' },
  { id: 'helsinki', name: 'Helsinki', country: 'Finland', countryCode: 'FI', region: 'Uusimaa', lat: 60.169, lon: 24.938, biome: 'nordic', trafficSide: 'right', fuelPriceGbp: 1.67, hasFerry: true, isCapital: true, landmarkType: 'port' },
];

export const CITIES: CityNode[] = RAW_CITIES.map((c) => {
  const { x, z } = latLonToWorld(c.lat, c.lon);
  return { ...c, x, z };
});

export const CITY_MAP: Record<string, CityNode> = Object.fromEntries(CITIES.map((c) => [c.id, c]));

interface RawConnection {
  from: string;
  to: string;
  name: string;
  isFerry?: boolean;
  isBridge?: boolean;
  bridgeName?: string;
  ferryFareGbp?: number;
  tollGbp?: number;
  speedLimitKmh?: number;
  bend?: number; // perpendicular curve offset factor for realistic motorway sweeping bends
}

const RAW_CONNECTIONS: RawConnection[] = [
  // UK & Ireland Motorways (with bridges & tolls)
  { from: 'london', to: 'dover', name: 'M20 Motorway', tollGbp: 6, speedLimitKmh: 96, bend: 0.08 },
  { from: 'london', to: 'bristol', name: 'M4 Motorway', speedLimitKmh: 96, bend: -0.05 },
  { from: 'london', to: 'birmingham', name: 'M40 / M1 Motorway', tollGbp: 9, speedLimitKmh: 96, bend: 0.07 },
  { from: 'london', to: 'hull', name: 'M11 / Humber Bridge', isBridge: true, bridgeName: 'Humber Suspension Bridge', tollGbp: 11, speedLimitKmh: 96, bend: 0.06 },
  { from: 'bristol', to: 'plymouth', name: 'M5 / A38 Devon', speedLimitKmh: 96, bend: -0.08 },
  { from: 'bristol', to: 'cardiff', name: 'M4 Prince of Wales Bridge', isBridge: true, bridgeName: 'Prince of Wales Severn Bridge', tollGbp: 12, speedLimitKmh: 96, bend: 0.04 },
  { from: 'bristol', to: 'birmingham', name: 'M5 Motorway', speedLimitKmh: 96, bend: -0.06 },
  { from: 'birmingham', to: 'manchester', name: 'M6 Toll Motorway', tollGbp: 14, speedLimitKmh: 96, bend: -0.07 },
  { from: 'birmingham', to: 'leeds', name: 'M1 Motorway', speedLimitKmh: 96, bend: 0.05 },
  { from: 'manchester', to: 'liverpool', name: 'M62 Mersey Gateway', isBridge: true, bridgeName: 'Mersey Gateway Bridge', tollGbp: 5, speedLimitKmh: 96, bend: 0.03 },
  { from: 'manchester', to: 'leeds', name: 'M62 Pennines', speedLimitKmh: 96, bend: -0.05 },
  { from: 'manchester', to: 'glasgow', name: 'M6 / M74 Motorway', speedLimitKmh: 96, bend: -0.06 },
  { from: 'leeds', to: 'hull', name: 'M62 East', speedLimitKmh: 96, bend: 0.04 },
  { from: 'leeds', to: 'newcastle', name: 'A1(M) North', tollGbp: 4, speedLimitKmh: 96, bend: 0.05 },
  { from: 'newcastle', to: 'edinburgh', name: 'A1 Coastal Viaduct', isBridge: true, bridgeName: 'Berwick Coastal Viaduct', speedLimitKmh: 88, bend: 0.08 },
  { from: 'edinburgh', to: 'glasgow', name: 'M8 Motorway', speedLimitKmh: 96, bend: 0.04 },
  { from: 'edinburgh', to: 'aberdeen', name: 'M90 Queensferry Crossing', isBridge: true, bridgeName: 'Queensferry & Tay Bridge', tollGbp: 9, speedLimitKmh: 88, bend: 0.09 },
  { from: 'belfast', to: 'dublin', name: 'M1 / Boyne Valley Bridge', isBridge: true, bridgeName: 'Boyne Cable-Stayed Bridge', tollGbp: 6, speedLimitKmh: 90, bend: 0.05 },

  // UK & Ireland Sea / Tunnel Links (Pound Sterling Fares)
  { from: 'dover', to: 'calais', name: 'Eurotunnel Le Shuttle / Ferry', isFerry: true, ferryFareGbp: 95, speedLimitKmh: 80 },
  { from: 'plymouth', to: 'bilbao', name: 'Brittany Ferries Biscay', isFerry: true, ferryFareGbp: 240, speedLimitKmh: 80 },
  { from: 'hull', to: 'rotterdam', name: 'North Sea Europort Ferry', isFerry: true, ferryFareGbp: 185, speedLimitKmh: 80 },
  { from: 'newcastle', to: 'amsterdam', name: 'North Sea Ferry', isFerry: true, ferryFareGbp: 195, speedLimitKmh: 80 },
  { from: 'liverpool', to: 'belfast', name: 'Irish Sea Crossing', isFerry: true, ferryFareGbp: 110, speedLimitKmh: 80 },
  { from: 'liverpool', to: 'dublin', name: 'Stena Line Dublin', isFerry: true, ferryFareGbp: 105, speedLimitKmh: 80 },
  { from: 'glasgow', to: 'belfast', name: 'Cairnryan Ferry', isFerry: true, ferryFareGbp: 85, speedLimitKmh: 80 },

  // France & Benelux
  { from: 'calais', to: 'paris', name: 'A16 / A1 Autoroute', tollGbp: 22, speedLimitKmh: 90, bend: -0.06 },
  { from: 'calais', to: 'brussels', name: 'E40 Autoroute', speedLimitKmh: 90, bend: 0.05 },
  { from: 'paris', to: 'brussels', name: 'A1 / E19', tollGbp: 18, speedLimitKmh: 90, bend: -0.05 },
  { from: 'paris', to: 'bordeaux', name: 'A10 Aquitaine', tollGbp: 38, speedLimitKmh: 90, bend: 0.07 },
  { from: 'paris', to: 'lyon', name: 'A6 Autoroute du Soleil', tollGbp: 34, speedLimitKmh: 90, bend: 0.06 },
  { from: 'paris', to: 'strasbourg', name: 'A4 Est', tollGbp: 30, speedLimitKmh: 90, bend: -0.05 },
  { from: 'lyon', to: 'marseille', name: 'A7 Méditerranée', tollGbp: 26, speedLimitKmh: 90, bend: 0.06 },
  { from: 'lyon', to: 'zurich', name: 'A40 / A1 Alpine', tollGbp: 28, speedLimitKmh: 80, bend: -0.07 },
  { from: 'lyon', to: 'milan', name: 'Fréjus Tunnel E70', tollGbp: 45, speedLimitKmh: 80, bend: 0.08 },
  { from: 'marseille', to: 'barcelona', name: 'A9 / AP-7 Coastal', tollGbp: 32, speedLimitKmh: 90, bend: 0.09 },
  { from: 'bordeaux', to: 'bilbao', name: 'A63 / AP-8 Basque', tollGbp: 19, speedLimitKmh: 90, bend: -0.06 },
  { from: 'brussels', to: 'rotterdam', name: 'E19 Benelux', speedLimitKmh: 90, bend: -0.04 },
  { from: 'rotterdam', to: 'amsterdam', name: 'A4 Randstad', speedLimitKmh: 90, bend: 0.04 },
  { from: 'brussels', to: 'cologne', name: 'E40 Rheinland', speedLimitKmh: 85, bend: 0.04 },
  { from: 'amsterdam', to: 'cologne', name: 'A12 / A3 Autobahn', speedLimitKmh: 85, bend: 0.05 },

  // Germany & Alps
  { from: 'amsterdam', to: 'hamburg', name: 'A1 / E22 North', speedLimitKmh: 85, bend: -0.07 },
  { from: 'cologne', to: 'hamburg', name: 'A1 Hansalinie', speedLimitKmh: 85, bend: -0.06 },
  { from: 'cologne', to: 'frankfurt', name: 'A3 Autobahn', speedLimitKmh: 85, bend: 0.05 },
  { from: 'frankfurt', to: 'strasbourg', name: 'A5 Upper Rhine', speedLimitKmh: 85, bend: 0.04 },
  { from: 'frankfurt', to: 'hamburg', name: 'A7 Central', speedLimitKmh: 85, bend: -0.05 },
  { from: 'frankfurt', to: 'munich', name: 'A3 / A9 Bavaria', speedLimitKmh: 85, bend: 0.06 },
  { from: 'hamburg', to: 'berlin', name: 'A24 Autobahn', speedLimitKmh: 85, bend: 0.04 },
  { from: 'berlin', to: 'munich', name: 'A9 Autobahn', speedLimitKmh: 85, bend: -0.05 },
  { from: 'strasbourg', to: 'zurich', name: 'A35 / A3 Basel', tollGbp: 15, speedLimitKmh: 80, bend: 0.04 },
  { from: 'munich', to: 'zurich', name: 'A96 Bodensee', speedLimitKmh: 80, bend: 0.06 },
  { from: 'zurich', to: 'milan', name: 'Gotthard Pass E35', tollGbp: 25, speedLimitKmh: 80, bend: -0.08 },
  { from: 'munich', to: 'vienna', name: 'A8 / A1 Westautobahn', tollGbp: 14, speedLimitKmh: 85, bend: -0.05 },

  // Iberia
  { from: 'bilbao', to: 'madrid', name: 'A-1 Castile', tollGbp: 14, speedLimitKmh: 90, bend: 0.06 },
  { from: 'madrid', to: 'barcelona', name: 'A-2 Aragón', tollGbp: 24, speedLimitKmh: 90, bend: -0.05 },
  { from: 'madrid', to: 'lisbon', name: 'A-5 / A6 Lusitania', tollGbp: 18, speedLimitKmh: 90, bend: 0.07 },

  // Italy
  { from: 'milan', to: 'venice', name: 'A4 Venice Lagoon Viaduct', isBridge: true, bridgeName: 'Venice Lagoon Viaduct', tollGbp: 16, speedLimitKmh: 85, bend: 0.04 },
  { from: 'milan', to: 'rome', name: 'A1 Autostrada del Sole', tollGbp: 36, speedLimitKmh: 85, bend: -0.07 },
  { from: 'venice', to: 'vienna', name: 'A23 / A2 Tarvisio', tollGbp: 20, speedLimitKmh: 85, bend: -0.06 },
  { from: 'rome', to: 'barcelona', name: 'Mediterranean Ferry', isFerry: true, ferryFareGbp: 210, speedLimitKmh: 80 },

  // Central, Eastern & Balkans
  { from: 'berlin', to: 'prague', name: 'A17 / D8 Bohemia', speedLimitKmh: 85, bend: 0.05 },
  { from: 'berlin', to: 'warsaw', name: 'A12 / A2 Autostrada Wolności', tollGbp: 16, speedLimitKmh: 85, bend: 0.05 },
  { from: 'prague', to: 'vienna', name: 'D1 / E59', speedLimitKmh: 85, bend: 0.05 },
  { from: 'prague', to: 'warsaw', name: 'D11 / S8', speedLimitKmh: 85, bend: -0.06 },
  { from: 'vienna', to: 'budapest', name: 'A4 / M1 Danube Bridge', isBridge: true, bridgeName: 'Danube River Viaduct', tollGbp: 12, speedLimitKmh: 85, bend: 0.04 },
  { from: 'warsaw', to: 'budapest', name: 'S7 / E77 Carpathian', speedLimitKmh: 85, bend: 0.08 },
  { from: 'budapest', to: 'bucharest', name: 'M5 / A1 Transylvania', tollGbp: 10, speedLimitKmh: 85, bend: -0.07 },
  { from: 'bucharest', to: 'athens', name: 'E85 / Danube Calafat Bridge', isBridge: true, bridgeName: 'New Europe Danube Bridge', tollGbp: 15, speedLimitKmh: 80, bend: 0.08 },
  { from: 'venice', to: 'athens', name: 'Adriatic Ferry', isFerry: true, ferryFareGbp: 260, speedLimitKmh: 80 },

  // Nordics
  { from: 'hamburg', to: 'copenhagen', name: 'E47 Storebælt Bridge', isBridge: true, bridgeName: 'Storebælt Suspension Bridge', tollGbp: 35, speedLimitKmh: 85, bend: 0.07 },
  { from: 'copenhagen', to: 'oslo', name: 'E6 Kattegat Viaduct', isBridge: true, bridgeName: 'Kattegat Sea Bridge', tollGbp: 28, speedLimitKmh: 85, bend: -0.07 },
  { from: 'copenhagen', to: 'stockholm', name: 'E4 Øresund Bridge', isBridge: true, bridgeName: 'Øresund Cable-Stayed Bridge', tollGbp: 25, speedLimitKmh: 85, bend: 0.06 },
  { from: 'oslo', to: 'stockholm', name: 'E18 Nordic Express', speedLimitKmh: 85, bend: -0.04 },
  { from: 'stockholm', to: 'helsinki', name: 'Baltic Sea Ferry', isFerry: true, ferryFareGbp: 175, speedLimitKmh: 80 },
];

function buildWaypoints(a: CityNode, b: CityNode, bend = 0, isFerry = false): [number, number][] {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz) || 1;
  if (isFerry) {
    return [
      [a.x, a.z],
      [b.x, b.z],
    ];
  }
  const nx = -dz / dist;
  const nz = dx / dist;
  const offset = dist * bend;
  const mid1X = a.x + dx * 0.33 + nx * offset;
  const mid1Z = a.z + dz * 0.33 + nz * offset;
  const mid2X = a.x + dx * 0.67 + nx * offset * 0.6;
  const mid2Z = a.z + dz * 0.67 + nz * offset * 0.6;
  return [
    [a.x, a.z],
    [mid1X, mid1Z],
    [mid2X, mid2Z],
    [b.x, b.z],
  ];
}

export const ROADS: RoadEdge[] = RAW_CONNECTIONS.map((conn, idx) => {
  const a = CITY_MAP[conn.from];
  const b = CITY_MAP[conn.to];
  const waypoints = buildWaypoints(a, b, conn.bend ?? 0, !!conn.isFerry);
  let len = 0;
  for (let i = 1; i < waypoints.length; i++) {
    len += Math.hypot(waypoints[i][0] - waypoints[i - 1][0], waypoints[i][1] - waypoints[i - 1][1]);
  }
  return {
    id: `road_${idx}_${conn.from}_${conn.to}`,
    from: conn.from,
    to: conn.to,
    name: conn.name,
    isFerry: !!conn.isFerry,
    isBridge: !!conn.isBridge,
    bridgeName: conn.bridgeName,
    ferryFareGbp: conn.ferryFareGbp ?? 0,
    tollGbp: conn.tollGbp ?? 0,
    speedLimitKmh: conn.speedLimitKmh ?? 85,
    lanesPerDirection: conn.isFerry ? 1 : 2,
    waypoints,
    lengthMeters: len,
  };
});

export function getConnectedRoads(cityId: string): RoadEdge[] {
  return ROADS.filter((r) => r.from === cityId || r.to === cityId);
}

// Dijkstra shortest path over the UK & European road + ferry graph
export function findShortestRoute(startCityId: string, endCityId: string): { cityIds: string[]; totalMeters: number } {
  if (startCityId === endCityId) {
    return { cityIds: [startCityId], totalMeters: 0 };
  }
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const unvisited = new Set<string>(CITIES.map((c) => c.id));

  for (const c of CITIES) {
    dist[c.id] = Infinity;
    prev[c.id] = null;
  }
  dist[startCityId] = 0;

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      if (dist[id] < best) {
        best = dist[id];
        curr = id;
      }
    }
    if (!curr || best === Infinity || curr === endCityId) break;
    unvisited.delete(curr);

    for (const edge of ROADS) {
      let neighbor: string | null = null;
      if (edge.from === curr) neighbor = edge.to;
      else if (edge.to === curr) neighbor = edge.from;
      if (!neighbor || !unvisited.has(neighbor)) continue;

      const weight = edge.lengthMeters * (edge.isFerry ? 1.15 : 1.0);
      const alt = dist[curr] + weight;
      if (alt < dist[neighbor]) {
        dist[neighbor] = alt;
        prev[neighbor] = curr;
      }
    }
  }

  const path: string[] = [];
  let step: string | null = endCityId;
  while (step) {
    path.unshift(step);
    step = prev[step];
  }
  if (path[0] !== startCityId) {
    return { cityIds: [startCityId, endCityId], totalMeters: 5000 };
  }
  return { cityIds: path, totalMeters: dist[endCityId] };
}

export function findNearestCity(x: number, z: number): CityNode {
  let best = CITIES[0];
  let bestD = Infinity;
  for (const c of CITIES) {
    const d = (c.x - x) * (c.x - x) + (c.z - z) * (c.z - z);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

export const TRUCK_CATALOG: TruckModelSpec[] = [
  {
    id: 'albion_420',
    brand: 'Albion Heavy',
    model: 'Sovereign 420',
    priceGbp: 78500,
    basePowerBhp: 420,
    baseTorqueNm: 2100,
    baseFuelLitres: 650,
    maxSpeedKmh: 96,
    maxSpeedMph: 60,
    cabColor: '#1e3a8a',
    minLevel: 1,
    description: 'Dependable British-spec 4x2 tractor unit governed to a fixed 60 MPH (96 km/h) top speed.',
  },
  {
    id: 'nordic_540',
    brand: 'Scandia-Nord',
    model: 'R540 V8 Streamline',
    priceGbp: 114000,
    basePowerBhp: 540,
    baseTorqueNm: 2700,
    baseFuelLitres: 850,
    maxSpeedKmh: 108,
    maxSpeedMph: 67,
    cabColor: '#b91c1c',
    minLevel: 2,
    description: 'Faster V8 European workhorse with extended sleeper cab and a fixed 67 MPH (108 km/h) top speed.',
  },
  {
    id: 'volvo_650',
    brand: 'Gothia FH',
    model: 'FH16 Globetrotter 650',
    priceGbp: 148500,
    basePowerBhp: 650,
    baseTorqueNm: 3150,
    baseFuelLitres: 1050,
    maxSpeedKmh: 120,
    maxSpeedMph: 75,
    cabColor: '#0f766e',
    minLevel: 4,
    description: 'High-speed trans-continental flagship governed to 75 MPH (120 km/h) for rapid continental runs.',
  },
  {
    id: 'monarch_750',
    brand: 'Britannia X',
    model: 'Monarch 750 Crown Edition',
    priceGbp: 192000,
    basePowerBhp: 750,
    baseTorqueNm: 3550,
    baseFuelLitres: 1300,
    maxSpeedKmh: 134,
    maxSpeedMph: 83,
    cabColor: '#1f2937',
    minLevel: 6,
    description: 'Fastest 750 bhp prestige tractor on the road with a fixed 83 MPH (134 km/h) top speed.',
  },
];

const CARGO_TEMPLATES = [
  { name: 'Scotch Whisky Casks', category: 'Beverages', weight: 18, style: 'curtainsider' as const, color: '#7c2d12', fragile: true, adr: false, rate: 4.8 },
  { name: 'Fresh Scottish Salmon', category: 'Chilled Food', weight: 16, style: 'refrigerated' as const, color: '#e2e8f0', fragile: true, adr: false, rate: 5.1 },
  { name: 'Medical Supplies & Vaccines', category: 'Pharma', weight: 12, style: 'refrigerated' as const, color: '#f8fafc', fragile: true, adr: false, rate: 5.6 },
  { name: 'High-Octane Diesel Fuel', category: 'Fuel & Energy', weight: 24, style: 'tanker' as const, color: '#f59e0b', fragile: false, adr: true, rate: 5.9 },
  { name: 'Wind Turbine Blades', category: 'Heavy Plant', weight: 26, style: 'flatbed' as const, color: '#334155', fragile: false, adr: false, rate: 5.3 },
  { name: 'Precision Aerospace Parts', category: 'High-Tech', weight: 14, style: 'curtainsider' as const, color: '#1d4ed8', fragile: true, adr: false, rate: 6.1 },
  { name: 'Yorkshire Tea & Biscuits', category: 'Retail Goods', weight: 15, style: 'curtainsider' as const, color: '#991b1b', fragile: false, adr: false, rate: 4.2 },
  { name: 'Automotive Steel Coils', category: 'Industrial', weight: 25, style: 'flatbed' as const, color: '#475569', fragile: false, adr: false, rate: 4.7 },
  { name: 'Italian Olive Oil & Wine', category: 'Provisions', weight: 17, style: 'curtainsider' as const, color: '#15803d', fragile: true, adr: false, rate: 4.9 },
  { name: 'Industrial Nitrogen', category: 'Chemicals', weight: 22, style: 'tanker' as const, color: '#0284c7', fragile: false, adr: true, rate: 5.8 },
  { name: 'British Luxury Cars', category: 'Vehicles', weight: 21, style: 'flatbed' as const, color: '#0f172a', fragile: true, adr: false, rate: 6.4 },
  { name: 'Supermarket Produce', category: 'Logistics', weight: 19, style: 'refrigerated' as const, color: '#cbd5e1', fragile: false, adr: false, rate: 4.3 },
];

const HAULAGE_COMPANIES = [
  'Thames Valley Logistics',
  'Albion Freight PLC',
  'EuroChunnel Express',
  'Caledonia Heavy Haul',
  'Royal Crown Cargo',
  'Continental Express Ltd',
  'Dover Maritime Freight',
  'Midlands Distribution',
];

export function generateFreightMarket(originCityId: string, playerLevel: number): FreightJob[] {
  const origin = CITY_MAP[originCityId] ?? CITY_MAP['london'];
  const jobs: FreightJob[] = [];

  // Pick a balanced spread of short UK/regional hops, medium cross-border routes, and epic trans-European runs
  const otherCities = CITIES.filter((c) => c.id !== origin.id);
  const sortedByDist = [...otherCities].sort(
    (a, b) => Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z)
  );

  const candidateTargets = [
    sortedByDist[0],
    sortedByDist[1],
    sortedByDist[2],
    sortedByDist[4],
    sortedByDist[7],
    sortedByDist[11],
    sortedByDist[Math.min(sortedByDist.length - 1, 16)],
    sortedByDist[Math.min(sortedByDist.length - 1, 22)],
    sortedByDist[Math.min(sortedByDist.length - 1, 30)],
    sortedByDist[sortedByDist.length - 1],
  ].filter(Boolean);

  // Deduplicate
  const seen = new Set<string>();
  candidateTargets.forEach((dest, i) => {
    if (seen.has(dest.id)) return;
    seen.add(dest.id);

    const route = findShortestRoute(origin.id, dest.id);
    // Scale world meters into authentic ETS2 display km (e.g. 1 world km ~ 38 display km for UK/EU feel)
    const displayKm = Math.max(85, Math.round((route.totalMeters / 1000) * 38));
    const tpl = CARGO_TEMPLATES[(i + origin.name.length + playerLevel) % CARGO_TEMPLATES.length];
    const company = HAULAGE_COMPANIES[(i * 3 + dest.name.length) % HAULAGE_COMPANIES.length];

    const levelMult = 1 + (playerLevel - 1) * 0.08;
    const payoutGbp = Math.round((380 + displayKm * tpl.rate) * levelMult);
    const bonusPayoutGbp = Math.round(payoutGbp * 0.18);
    // Generous deadline based on real driving time at ~75 km/h compressed scale
    const realDriveSec = Math.max(60, Math.round(route.totalMeters / 22));
    const deadlineSeconds = Math.round(realDriveSec * 1.65);

    jobs.push({
      id: `job_${origin.id}_${dest.id}_${i}`,
      cargoName: tpl.name,
      cargoCategory: tpl.category,
      weightTonnes: tpl.weight,
      originCityId: origin.id,
      destinationCityId: dest.id,
      distanceKm: displayKm,
      payoutGbp,
      bonusPayoutGbp,
      deadlineSeconds,
      fragile: tpl.fragile,
      adrHazardous: tpl.adr,
      trailerStyle: tpl.style,
      trailerColor: tpl.color,
      companyName: company,
    });
  });

  return jobs;
}

export function formatGbp(amount: number, showDecimals = false): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-GB', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return amount < 0 ? `-£${formatted}` : `£${formatted}`;
}
