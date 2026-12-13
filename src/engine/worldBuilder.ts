import * as THREE from 'three';
import { CITIES, CITY_MAP, latLonToWorld, ROADS } from '../data/europeNetwork';
import { CityNode, RoadEdge } from '../types/game';
import {
  createAsphaltTexture,
  createCityGantryTexture,
  createFuelSignTexture,
  createGroundTexture,
  createRouteGantryTexture,
  createTollSignTexture,
} from './proceduralTextures';

export const BASE_ROAD_Y = 0.65;
export const PLAZA_Y = 0.42;

export interface RoadSplineSample {
  edge: RoadEdge;
  curve: THREE.CatmullRomCurve3;
  points: THREE.Vector3[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BridgeSpan {
  edge: RoadEdge;
  curve: THREE.CatmullRomCurve3;
  samples: { x: number; z: number; y: number }[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TollPlazaZone {
  id: string;
  x: number;
  z: number;
  y: number;
  tollGbp: number;
  roadName: string;
  barrierArmLeft: THREE.Group;
  barrierArmRight: THREE.Group;
  armAngle: number;
  paidCooldown: number;
}

export interface CityZones {
  city: CityNode;
  depotPos: THREE.Vector3;
  fuelPos: THREE.Vector3;
  ferryPos: THREE.Vector3 | null;
  garagePos: THREE.Vector3 | null;
  depotBeaconMesh: THREE.Mesh;
}

export interface SpeedCameraZone {
  x: number;
  z: number;
  y: number;
  limitKmh: number;
  roadName: string;
  flashMat: THREE.MeshStandardMaterial;
  flashTimer: number;
}

export interface WorldObjects {
  roadSamples: RoadSplineSample[];
  bridgeSpans: BridgeSpan[];
  tollPlazas: TollPlazaZone[];
  cityZones: Record<string, CityZones>;
  speedCameras: SpeedCameraZone[];
  colliders: { x: number; z: number; radius: number }[];
  lampBulbMat: THREE.MeshStandardMaterial;
}

export function computeBridgeElevation(t: number, isBridge: boolean): number {
  if (!isBridge) return BASE_ROAD_Y;
  const start = 0.16;
  const end = 0.84;
  if (t <= start || t >= end) return BASE_ROAD_Y;
  const u = (t - start) / (end - start);
  const arch = Math.sin(u * Math.PI);
  return BASE_ROAD_Y + arch * arch * 10.5;
}

function minDistSqToPolyline(
  x: number,
  z: number,
  pts: { x: number; z: number }[]
): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.0001) continue;
    const u = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lenSq, 0, 1);
    const px = a.x + u * dx;
    const pz = a.z + u * dz;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < best) best = dSq;
  }
  return best;
}

function isPointClearOfRoads(
  x: number,
  z: number,
  minClearance: number,
  roadSamples: RoadSplineSample[],
  excludeEdgeId?: string
): boolean {
  const minSq = minClearance * minClearance;
  for (const rs of roadSamples) {
    if (excludeEdgeId && rs.edge.id === excludeEdgeId) continue;
    if (x < rs.minX - minClearance || x > rs.maxX + minClearance) continue;
    if (z < rs.minZ - minClearance || z > rs.maxZ + minClearance) continue;
    if (minDistSqToPolyline(x, z, rs.points) < minSq) return false;
  }
  return true;
}

function findClearCitySlot(
  city: CityNode,
  preferredAngleRad: number,
  radius: number,
  clearanceFromRoads: number,
  roadSamples: RoadSplineSample[],
  placed: { x: number; z: number; r: number }[],
  selfRadius: number
): { x: number; z: number } {
  for (let pass = 0; pass < 2; pass++) {
    const rTry = radius + pass * 10;
    const clearTry = pass === 0 ? clearanceFromRoads : Math.max(15, clearanceFromRoads - 6);
    for (let step = 0; step < 36; step++) {
      const sign = step % 2 === 0 ? 1 : -1;
      const offset = Math.ceil(step / 2) * ((Math.PI * 2) / 36) * sign;
      const ang = preferredAngleRad + offset;
      const cx = city.x + Math.cos(ang) * rTry;
      const cz = city.z + Math.sin(ang) * rTry;

      if (!isPointClearOfRoads(cx, cz, clearTry, roadSamples)) continue;

      let overlaps = false;
      for (const p of placed) {
        if (Math.hypot(cx - p.x, cz - p.z) < p.r + selfRadius + 6) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) return { x: cx, z: cz };
    }
  }
  return {
    x: city.x + Math.cos(preferredAngleRad) * (radius + 14),
    z: city.z + Math.sin(preferredAngleRad) * (radius + 14),
  };
}

function samplePolylineHeight(
  x: number,
  z: number,
  pts: { x: number; y: number; z: number }[],
  maxDistSq: number
): number | null {
  let bestY: number | null = null;
  let bestDistSq = maxDistSq;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.0001) continue;
    const u = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / lenSq, 0, 1);
    const px = a.x + u * dx;
    const pz = a.z + u * dz;
    const dSq = (x - px) * (x - px) + (z - pz) * (z - pz);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestY = a.y + u * (b.y - a.y);
    }
  }
  return bestY;
}

export function getSurfaceHeightAt(x: number, z: number, world: WorldObjects): number {
  for (const span of world.bridgeSpans) {
    if (x < span.minX || x > span.maxX || z < span.minZ || z > span.maxZ) continue;
    const h = samplePolylineHeight(x, z, span.samples, 225);
    if (h !== null) return h;
  }

  for (const rs of world.roadSamples) {
    if (x < rs.minX || x > rs.maxX || z < rs.minZ || z > rs.maxZ) continue;
    const h = samplePolylineHeight(x, z, rs.points, 169);
    if (h !== null) return h;
  }

  for (const id in world.cityZones) {
    const c = world.cityZones[id].city;
    const dSq = (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z);
    if (dSq < 625) return BASE_ROAD_Y;
    if (dSq < 5476) return PLAZA_Y;
  }

  return 0.02;
}

function buildLandPolygon(latLonPts: [number, number][], y: number, color: number, matTex: THREE.Texture): THREE.Mesh {
  const shape = new THREE.Shape();
  latLonPts.forEach(([lat, lon], idx) => {
    const { x, z } = latLonToWorld(lat, lon);
    if (idx === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) * 0.008;
    uvs[i * 2 + 1] = pos.getZ(i) * 0.008;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const mat = new THREE.MeshStandardMaterial({
    color,
    map: matTex,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = y;
  mesh.receiveShadow = true;
  mesh.renderOrder = 0;
  mesh.frustumCulled = false;
  return mesh;
}

function buildRoadEmbankment(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  mat: THREE.Material,
  isBridge: boolean
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const roadY = computeBridgeElevation(t, isBridge);
    const topY = roadY - 0.03;
    const onElevatedSpan = isBridge && t > 0.2 && t < 0.8;
    const toeY = onElevatedSpan ? roadY - 0.78 : -1.85;
    const topHW = 8.7;
    const toeHW = onElevatedSpan ? 9.1 : 12.8;

    const tangent = curve.getTangent(t).normalize();
    const nx = -tangent.z;
    const nz = tangent.x;

    positions.push(p.x - nx * toeHW, toeY, p.z - nz * toeHW);
    positions.push(p.x - nx * topHW, topY, p.z - nz * topHW);
    positions.push(p.x + nx * topHW, topY, p.z + nz * topHW);
    positions.push(p.x + nx * toeHW, toeY, p.z + nz * toeHW);

    uvs.push(0, t, 0.25, t, 0.75, t, 1, t);

    if (i < segments) {
      const r0 = i * 4;
      const r1 = (i + 1) * 4;
      indices.push(r0 + 0, r0 + 1, r1 + 0, r0 + 1, r1 + 1, r1 + 0);
      indices.push(r0 + 1, r0 + 2, r1 + 1, r0 + 2, r1 + 2, r1 + 1);
      indices.push(r0 + 2, r0 + 3, r1 + 2, r0 + 3, r1 + 3, r1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}

function buildElevatedRoadRibbon(
  curve: THREE.CatmullRomCurve3,
  width: number,
  segments: number,
  mat: THREE.Material,
  isBridge: boolean
): THREE.Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let accumLen = 0;
  let prevPt: THREE.Vector3 | null = null;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPoint(t);
    const y = computeBridgeElevation(t, isBridge);
    if (prevPt) accumLen += Math.hypot(p.x - prevPt.x, p.z - prevPt.z);
    prevPt = p;

    const tangent = curve.getTangent(t).normalize();
    const nx = -tangent.z;
    const nz = tangent.x;
    const hw = width * 0.5;

    positions.push(p.x - nx * hw, y, p.z - nz * hw);
    positions.push(p.x + nx * hw, y, p.z + nz * hw);

    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, accumLen / 18);
    uvs.push(1, accumLen / 18);

    if (i < segments) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  return mesh;
}

function buildBridgeStructure(
  scene: THREE.Scene,
  curve: THREE.CatmullRomCurve3,
  segments: number
) {
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.75, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
  const cableMat = new THREE.LineBasicMaterial({ color: 0xcbd5e1 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.6 });

  const railPtsLeft: THREE.Vector3[] = [];
  const railPtsRight: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    if (t < 0.16 || t > 0.84) continue;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t).normalize();
    const y = computeBridgeElevation(t, true);
    const nx = -tan.z;
    const nz = tan.x;
    railPtsLeft.push(new THREE.Vector3(p.x - nx * 8.5, y + 0.9, p.z - nz * 8.5));
    railPtsRight.push(new THREE.Vector3(p.x + nx * 8.5, y + 0.9, p.z + nz * 8.5));

    // Concrete piers strictly BELOW the bridge deck (top at y - 0.85 so they NEVER poke through the road!)
    if (i % 7 === 0 && t > 0.22 && t < 0.78) {
      const pierTopY = y - 0.85;
      const pierBotY = -2.2;
      const pierH = Math.max(0.6, pierTopY - pierBotY);
      const pier = new THREE.Mesh(new THREE.BoxGeometry(13.8, pierH, 2.2), concreteMat);
      pier.position.set(p.x, (pierTopY + pierBotY) * 0.5, p.z);
      pier.rotation.y = Math.atan2(tan.x, tan.z);
      scene.add(pier);
    }
  }

  if (railPtsLeft.length > 2) {
    const leftCurve = new THREE.CatmullRomCurve3(railPtsLeft);
    const rightCurve = new THREE.CatmullRomCurve3(railPtsRight);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 36, 0.22, 6, false), railMat));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 36, 0.22, 6, false), railMat));
  }

  const cablePositions: number[] = [];
  for (const towerT of [0.36, 0.64]) {
    const p = curve.getPoint(towerT);
    const tan = curve.getTangent(towerT).normalize();
    const deckY = computeBridgeElevation(towerT, true);
    const nx = -tan.z;
    const nz = tan.x;
    const towerTopY = deckY + 28;

    const towerGroup = new THREE.Group();
    towerGroup.position.set(p.x, 0, p.z);
    towerGroup.rotation.y = Math.atan2(tan.x, tan.z);

    for (const sideX of [-9.4, 9.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, towerTopY + 3.5, 1.8), steelMat);
      leg.position.set(sideX, (towerTopY - 1.5) * 0.5, 0);
      leg.castShadow = true;
      towerGroup.add(leg);
    }
    const crossTop = new THREE.Mesh(new THREE.BoxGeometry(20.2, 1.8, 1.8), steelMat);
    crossTop.position.set(0, towerTopY - 1.5, 0);
    towerGroup.add(crossTop);

    const crossMid = new THREE.Mesh(new THREE.BoxGeometry(19.4, 1.4, 1.6), steelMat);
    crossMid.position.set(0, deckY + 12, 0);
    towerGroup.add(crossMid);

    scene.add(towerGroup);

    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const anchorT = THREE.MathUtils.clamp(towerT + k * 0.032, 0.18, 0.82);
      const ap = curve.getPoint(anchorT);
      const atan = curve.getTangent(anchorT).normalize();
      const ay = computeBridgeElevation(anchorT, true) + 0.6;
      const anx = -atan.z;
      const anz = atan.x;

      cablePositions.push(p.x - nx * 9.2, towerTopY - 2, p.z - nz * 9.2);
      cablePositions.push(ap.x - anx * 8.5, ay, ap.z - anz * 8.5);
      cablePositions.push(p.x + nx * 9.2, towerTopY - 2, p.z + nz * 9.2);
      cablePositions.push(ap.x + anx * 8.5, ay, ap.z + anz * 8.5);
    }
  }

  if (cablePositions.length > 0) {
    const cableGeo = new THREE.BufferGeometry();
    cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePositions, 3));
    scene.add(new THREE.LineSegments(cableGeo, cableMat));
  }
}

function buildRouteGantry(
  scene: THREE.Scene,
  curve: THREE.CatmullRomCurve3,
  t: number,
  edge: RoadEdge,
  fromCity: CityNode,
  toCity: CityNode,
  maxAnisotropy: number,
  colliders: { x: number; z: number; radius: number }[]
) {
  const p = curve.getPoint(t);
  const tan = curve.getTangent(t).normalize();
  const roadY = computeBridgeElevation(t, Boolean(edge.isBridge));

  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(p.x, roadY, p.z);
  gantryGroup.rotation.y = Math.atan2(-tan.x, -tan.z);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.72 });
  const backingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.3 });

  const nx = -tan.z;
  const nz = tan.x;
  for (const gx of [-9.4, 9.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 9.4, 10), steelMat);
    post.position.set(gx, 4.4, 0);
    post.castShadow = true;
    gantryGroup.add(post);

    const footing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 0.95), steelMat);
    footing.position.set(gx, 0.25, 0);
    gantryGroup.add(footing);

    colliders.push({ x: p.x + nx * gx, z: p.z + nz * gx, radius: 0.8 });
  }

  const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.35, 0.42), steelMat);
  upperBeam.position.set(0, 8.8, 0);
  gantryGroup.add(upperBeam);

  const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.28, 0.38), steelMat);
  lowerBeam.position.set(0, 5.65, 0);
  gantryGroup.add(lowerBeam);

  const boardCore = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.5, 0.24), backingMat);
  boardCore.position.set(0, 7.25, 0);
  gantryGroup.add(boardCore);

  const displayKm = Math.max(45, Math.round((edge.lengthMeters / 1000) * 38));

  const fwdTex = createRouteGantryTexture(
    toCity.name,
    toCity.countryCode,
    edge.name,
    displayKm,
    edge.speedLimitKmh,
    toCity.trafficSide === 'left' || fromCity.trafficSide === 'left',
    edge.tollGbp,
    Boolean(edge.isBridge),
    maxAnisotropy
  );
  const frontPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 3.3),
    new THREE.MeshBasicMaterial({ map: fwdTex })
  );
  frontPanel.position.set(0, 7.25, 0.14);
  gantryGroup.add(frontPanel);

  const revTex = createRouteGantryTexture(
    fromCity.name,
    fromCity.countryCode,
    edge.name,
    displayKm,
    edge.speedLimitKmh,
    fromCity.trafficSide === 'left' || toCity.trafficSide === 'left',
    edge.tollGbp,
    Boolean(edge.isBridge),
    maxAnisotropy
  );
  const backPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(15.2, 3.3),
    new THREE.MeshBasicMaterial({ map: revTex })
  );
  backPanel.position.set(0, 7.25, -0.14);
  backPanel.rotation.y = Math.PI;
  gantryGroup.add(backPanel);

  scene.add(gantryGroup);
}

function buildTollPlaza(
  scene: THREE.Scene,
  edge: RoadEdge,
  curve: THREE.CatmullRomCurve3,
  maxAnisotropy: number,
  colliders: { x: number; z: number; radius: number }[]
): TollPlazaZone {
  const t = edge.isBridge ? 0.15 : 0.30;
  const p = curve.getPoint(t);
  const tan = curve.getTangent(t).normalize();
  const y = computeBridgeElevation(t, !!edge.isBridge);

  const plazaGroup = new THREE.Group();
  plazaGroup.position.set(p.x, y, p.z);
  plazaGroup.rotation.y = Math.atan2(-tan.x, -tan.z);

  const boothMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5 });
  const armMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });

  // Overhead Canopy spanning the full 16.4m carriageway
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(22.0, 1.3, 6.2), roofMat);
  canopy.position.set(0, 6.0, 0);
  canopy.castShadow = true;
  plazaGroup.add(canopy);

  // Side Toll Booths ONLY (on outer shoulders at ±9.6m, leaving the entire road width clear!)
  const nx = -tan.z;
  const nz = tan.x;
  for (const bx of [-9.6, 9.6]) {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 5.2), roofMat);
    island.position.set(bx, 0.25, 0);
    plazaGroup.add(island);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.0, 2.8), boothMat);
    cabin.position.set(bx, 1.8, 0);
    cabin.castShadow = true;
    plazaGroup.add(cabin);

    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.9, 1.8), glassMat);
    windowBand.position.set(bx, 2.35, 0);
    plazaGroup.add(windowBand);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.8, 0.6), roofMat);
    pillar.position.set(bx, 2.9, 0);
    plazaGroup.add(pillar);

    colliders.push({ x: p.x + nx * bx, z: p.z + nz * bx, radius: 1.5 });
  }

  const signTex = createTollSignTexture(edge.name, edge.tollGbp, maxAnisotropy);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 2.4), signMat);
  signFront.position.set(0, 6.0, 3.15);
  plazaGroup.add(signFront);

  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 2.4), signMat);
  signBack.position.set(0, 6.0, -3.15);
  signBack.rotation.y = Math.PI;
  plazaGroup.add(signBack);

  const barrierArmLeft = new THREE.Group();
  barrierArmLeft.position.set(-8.8, 1.25, 0.8);
  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.14, 0.14), armMat);
  armMeshL.position.x = 3.9;
  barrierArmLeft.add(armMeshL);
  plazaGroup.add(barrierArmLeft);

  const barrierArmRight = new THREE.Group();
  barrierArmRight.position.set(8.8, 1.25, 0.8);
  const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.14, 0.14), armMat);
  armMeshR.position.x = -3.9;
  barrierArmRight.add(armMeshR);
  plazaGroup.add(barrierArmRight);

  scene.add(plazaGroup);

  return {
    id: `toll_${edge.id}`,
    x: p.x,
    z: p.z,
    y,
    tollGbp: edge.tollGbp,
    roadName: edge.name,
    barrierArmLeft,
    barrierArmRight,
    armAngle: 0,
    paidCooldown: 0,
  };
}

function buildLandmarkGroup(city: CityNode): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72, metalness: 0.1 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.82 });
  const warmAccent = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.65 });

  if (city.landmarkType === 'tower') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 10), stoneMat);
    base.position.y = 4;
    g.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.5, 36, 8), steelMat);
    shaft.position.y = 26;
    shaft.castShadow = true;
    g.add(shaft);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.2, 4, 12), glassMat);
    pod.position.y = 38;
    g.add(pod);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 12, 8), warmAccent);
    spire.position.y = 46;
    g.add(spire);
  } else if (city.landmarkType === 'port') {
    for (const cx of [-6, 6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 22, 1.6), warmAccent);
      leg.position.set(cx, 11, 0);
      leg.castShadow = true;
      g.add(leg);
    }
    const boom = new THREE.Mesh(new THREE.BoxGeometry(28, 1.8, 2.4), warmAccent);
    boom.position.set(2, 22, 0);
    g.add(boom);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.8, 3.2), steelMat);
    cabin.position.set(6, 19.5, 0);
    g.add(cabin);
  } else if (city.landmarkType === 'arch') {
    for (const ax of [-7, 7]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(4.5, 18, 5), stoneMat);
      pier.position.set(ax, 9, 0);
      pier.castShadow = true;
      g.add(pier);
    }
    const crown = new THREE.Mesh(new THREE.BoxGeometry(20, 4.8, 5.4), stoneMat);
    crown.position.set(0, 19.5, 0);
    g.add(crown);
  } else if (city.landmarkType === 'cathedral') {
    const nave = new THREE.Mesh(new THREE.BoxGeometry(14, 14, 22), stoneMat);
    nave.position.y = 7;
    nave.castShadow = true;
    g.add(nave);
    for (const sx of [-4.5, 4.5]) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 16, 6), steelMat);
      spire.position.set(sx, 22, -8);
      g.add(spire);
    }
  } else if (city.landmarkType === 'alpine') {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(18, 28, 6), stoneMat);
    peak.position.y = 14;
    g.add(peak);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(8.2, 11, 6), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
    cap.position.y = 22.8;
    g.add(cap);
  } else {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 14), steelMat);
    hall.position.y = 5;
    hall.castShadow = true;
    g.add(hall);
    const stack1 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 20, 10), stoneMat);
    stack1.position.set(-5, 10, -4);
    g.add(stack1);
    const stack2 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 24, 10), stoneMat);
    stack2.position.set(5, 12, -4);
    g.add(stack2);
  }
  return g;
}

export function buildEuropeanWorld(scene: THREE.Scene, maxAnisotropy: number): WorldObjects {
  const groundTex = createGroundTexture(maxAnisotropy);
  const ukRoadTex = createAsphaltTexture(maxAnisotropy, true);
  const euRoadTex = createAsphaltTexture(maxAnisotropy, false);

  // 1. Subdivided Deep Sea Plane
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x163d57,
    roughness: 0.34,
    metalness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: 3,
    polygonOffsetUnits: 3,
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(90000, 90000, 48, 48), seaMat);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -1.6;
  sea.renderOrder = 0;
  scene.add(sea);

  // 2. Expanded Landmass Polygons (y = 0.0)
  const ukPolygon: [number, number][] = [
    [49.9, -5.8], [50.4, -1.0], [50.95, 1.55], [52.9, 2.0], [54.6, -0.4],
    [56.0, -2.2], [57.7, -1.5], [58.7, -3.1], [58.5, -5.6], [56.1, -6.1],
    [54.6, -5.0], [53.2, -4.7], [51.3, -5.4], [50.0, -5.8],
  ];
  const irelandPolygon: [number, number][] = [
    [51.3, -10.3], [52.1, -6.0], [54.3, -5.2], [55.4, -6.0], [55.2, -8.5], [53.2, -10.0],
  ];
  const europePolygon: [number, number][] = [
    [35.9, -9.8], [43.7, -9.5], [43.5, -1.6], [48.6, -4.9], [51.0, 1.8],
    [53.6, 5.4], [55.7, 8.2], [54.3, 12.4], [54.7, 19.0], [60.2, 26.0],
    [56.0, 29.5], [43.0, 29.5], [37.2, 24.6], [39.7, 18.6], [40.4, 15.2],
    [44.2, 12.7], [45.6, 13.9], [43.4, 6.4], [41.1, 2.3], [36.0, -5.5],
  ];
  const scandiPolygon: [number, number][] = [
    [55.3, 12.6], [57.8, 11.6], [60.0, 10.0], [62.5, 5.8], [64.2, 14.2],
    [63.5, 27.5], [59.8, 26.4], [59.1, 18.8], [55.8, 14.9],
  ];
  const denmarkPolygon: [number, number][] = [
    [54.5, 8.2], [57.8, 10.6], [55.7, 12.7], [54.4, 11.4],
  ];

  scene.add(buildLandPolygon(ukPolygon, 0, 0x4b6e42, groundTex));
  scene.add(buildLandPolygon(irelandPolygon, 0, 0x46713d, groundTex));
  scene.add(buildLandPolygon(europePolygon, 0, 0x5c7344, groundTex));
  scene.add(buildLandPolygon(scandiPolygon, 0, 0x415f44, groundTex));
  scene.add(buildLandPolygon(denmarkPolygon, 0, 0x4e6c44, groundTex));

  // 3. Elevated Motorways + Solid Embankments + 3D Bridges
  const embankmentMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.9,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const ukRoadMat = new THREE.MeshStandardMaterial({
    map: ukRoadTex,
    roughness: 0.8,
    metalness: 0.05,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const euRoadMat = new THREE.MeshStandardMaterial({
    map: euRoadTex,
    roughness: 0.8,
    metalness: 0.05,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const ferryLineMat = new THREE.LineDashedMaterial({ color: 0x38bdf8, dashSize: 28, gapSize: 18 });

  const roadSamples: RoadSplineSample[] = [];
  const bridgeSpans: BridgeSpan[] = [];
  const tollPlazas: TollPlazaZone[] = [];
  const speedCameras: SpeedCameraZone[] = [];
  const colliders: { x: number; z: number; radius: number }[] = [];
  const lampPositions: { x: number; z: number; y: number; rotY: number }[] = [];

  // Pass 1: Build all road geometries and collect roadSamples first so props & buildings never land on any road!
  const nonFerryCurves: { edge: RoadEdge; fromCity: CityNode; toCity: CityNode; curve: THREE.CatmullRomCurve3; segs: number }[] = [];

  for (const edge of ROADS) {
    const fromCity = CITY_MAP[edge.from];
    const toCity = CITY_MAP[edge.to];
    const pts = edge.waypoints.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts);

    if (edge.isFerry) {
      const lineGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(18));
      lineGeo.translate(0, 0.35, 0);
      const ferryLine = new THREE.Line(lineGeo, ferryLineMat);
      ferryLine.computeLineDistances();
      scene.add(ferryLine);
      continue;
    }

    const isUkRoad = fromCity.trafficSide === 'left' && toCity.trafficSide === 'left';
    const isBridge = Boolean(edge.isBridge);
    const segs = Math.max(28, Math.round(edge.lengthMeters / 48));

    const embankment = buildRoadEmbankment(curve, segs, embankmentMat, isBridge);
    scene.add(embankment);

    const ribbon = buildElevatedRoadRibbon(curve, 16.4, segs, isUkRoad ? ukRoadMat : euRoadMat, isBridge);
    scene.add(ribbon);

    const sampledPts: THREE.Vector3[] = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = curve.getPoint(t);
      pt.y = computeBridgeElevation(t, isBridge);
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.z < minZ) minZ = pt.z;
      if (pt.z > maxZ) maxZ = pt.z;
      sampledPts.push(pt);
    }
    roadSamples.push({
      edge,
      curve,
      points: sampledPts,
      minX: minX - 24,
      maxX: maxX + 24,
      minZ: minZ - 24,
      maxZ: maxZ + 24,
    });

    if (isBridge) {
      buildBridgeStructure(scene, curve, segs);
      const samples = sampledPts.map((sp) => ({ x: sp.x, z: sp.z, y: sp.y }));
      bridgeSpans.push({
        edge,
        curve,
        samples,
        minX: minX - 25,
        maxX: maxX + 25,
        minZ: minZ - 25,
        maxZ: maxZ + 25,
      });
    }

    nonFerryCurves.push({ edge, fromCity, toCity, curve, segs });
  }

  // Pass 2: Place Road-Aligned Gantries, Toll Plazas, Speed Cameras & Streetlights (verified clear of other roads!)
  for (const { edge, fromCity, toCity, curve } of nonFerryCurves) {
    const isBridge = Boolean(edge.isBridge);

    const gantryTStart = THREE.MathUtils.clamp(102 / Math.max(300, edge.lengthMeters), 0.06, 0.2);
    const gantryTEnd = 1 - gantryTStart;
    buildRouteGantry(scene, curve, gantryTStart, edge, fromCity, toCity, maxAnisotropy, colliders);
    buildRouteGantry(scene, curve, gantryTEnd, edge, fromCity, toCity, maxAnisotropy, colliders);

    let tollInfo: TollPlazaZone | null = null;
    if (edge.tollGbp > 0) {
      tollInfo = buildTollPlaza(scene, edge, curve, maxAnisotropy, colliders);
      tollPlazas.push(tollInfo);
    }

    // Periodic Speed Cameras every ~900m along motorways ("every now and then")
    const camCount = Math.max(1, Math.floor(edge.lengthMeters / 900));
    const camYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.15 });
    const camPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
    const camLensMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 });

    for (let ci = 0; ci < camCount; ci++) {
      const camT = camCount === 1 ? (isBridge ? 0.74 : 0.54) : 0.22 + (ci / (camCount - 1)) * 0.62;
      const midPt = curve.getPoint(camT);
      if (tollInfo && Math.hypot(midPt.x - tollInfo.x, midPt.z - tollInfo.z) < 130) continue;

      const midTan = curve.getTangent(camT).normalize();
      const camY = computeBridgeElevation(camT, isBridge);
      const sideSign = ci % 2 === 0 ? 1 : -1;
      const camX = midPt.x - midTan.z * 9.5 * sideSign;
      const camZ = midPt.z + midTan.x * 9.5 * sideSign;

      if (!isPointClearOfRoads(camX, camZ, 8.8, roadSamples, edge.id)) continue;

      const flashMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xffffff,
        emissiveIntensity: 0.15,
        roughness: 0.2,
      });

      const camGroup = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4.6, 8), camPoleMat);
      pole.position.y = 2.3;
      camGroup.add(pole);

      const stripeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.75, 8), camYellowMat);
      stripeBand.position.y = 2.6;
      camGroup.add(stripeBand);

      const camBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.82), camYellowMat);
      camBox.position.y = 4.65;
      camGroup.add(camBox);

      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), camLensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 4.82, 0.43);
      camGroup.add(lens);

      const flashPanel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.08), flashMat);
      flashPanel.position.set(0, 4.35, 0.43);
      camGroup.add(flashPanel);

      const lensBack = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), camLensMat);
      lensBack.rotation.x = Math.PI / 2;
      lensBack.position.set(0, 4.82, -0.43);
      camGroup.add(lensBack);

      const flashPanelBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.08), flashMat);
      flashPanelBack.position.set(0, 4.35, -0.43);
      camGroup.add(flashPanelBack);

      camGroup.position.set(camX, camY, camZ);
      camGroup.rotation.y = Math.atan2(-midTan.x, -midTan.z);
      scene.add(camGroup);
      colliders.push({ x: camX, z: camZ, radius: 0.7 });

      speedCameras.push({
        x: midPt.x,
        z: midPt.z,
        y: camY,
        limitKmh: edge.speedLimitKmh,
        roadName: edge.name,
        flashMat,
        flashTimer: 0,
      });
    }

    const steps = Math.max(8, Math.floor(edge.lengthMeters / 170));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (s % 3 !== 0) continue;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t).normalize();
      const lx = p.x - tan.z * 9.2;
      const lz = p.z + tan.x * 9.2;
      if (!isPointClearOfRoads(lx, lz, 8.6, roadSamples, edge.id)) continue;
      const y = computeBridgeElevation(t, isBridge);
      lampPositions.push({
        x: lx,
        z: lz,
        y,
        rotY: Math.atan2(tan.x, tan.z),
      });
    }
  }

  // 4. City Hubs, Junction Roundabouts, Landmarks, Depots, Fuel Stations, Ferry Ports & Garages
  // All buildings use findClearCitySlot so NO building/block ever sits in the middle of a road,
  // and EVERY solid building registers an accurate collision hitbox!
  const cityZones: Record<string, CityZones> = {};

  const plazaMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const roundaboutMat = new THREE.MeshStandardMaterial({
    color: 0x2c333d,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const warehouseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.25 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35, metalness: 0.35 });
  const bayMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.58, side: THREE.DoubleSide });
  const fuelBayMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.55, side: THREE.DoubleSide });
  const garageMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.4 });

  const garageHubIds = new Set([
    'london', 'birmingham', 'manchester', 'edinburgh', 'dublin',
    'paris', 'brussels', 'berlin', 'madrid', 'milan', 'warsaw', 'stockholm',
  ]);

  for (const city of CITIES) {
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(76, 32), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(city.x, PLAZA_Y, city.z);
    plaza.receiveShadow = true;
    plaza.renderOrder = 1;
    scene.add(plaza);

    const junctionDisc = new THREE.Mesh(new THREE.CircleGeometry(23, 28), roundaboutMat);
    junctionDisc.rotation.x = -Math.PI / 2;
    junctionDisc.position.set(city.x, BASE_ROAD_Y - 0.01, city.z);
    junctionDisc.receiveShadow = true;
    junctionDisc.renderOrder = 2;
    scene.add(junctionDisc);

    const placedInCity: { x: number; z: number; r: number }[] = [];

    // Landmark (safely clear of all motorways)
    const landmarkSlot = findClearCitySlot(city, -Math.PI * 0.75, 58, 26, roadSamples, placedInCity, 12);
    placedInCity.push({ x: landmarkSlot.x, z: landmarkSlot.z, r: 12 });
    const landmark = buildLandmarkGroup(city);
    landmark.position.set(landmarkSlot.x, PLAZA_Y, landmarkSlot.z);
    scene.add(landmark);
    colliders.push({ x: landmarkSlot.x, z: landmarkSlot.z, radius: 10 });

    // Freight Depot + Warehouse (facing inward toward city center, guaranteed clear of roads)
    const depotSlot = findClearCitySlot(city, -0.45, 42, 22, roadSamples, placedInCity, 16);
    placedInCity.push({ x: depotSlot.x, z: depotSlot.z, r: 16 });
    const depotX = depotSlot.x;
    const depotZ = depotSlot.z;
    const depotDirX = (depotX - city.x) / Math.max(1, Math.hypot(depotX - city.x, depotZ - city.z));
    const depotDirZ = (depotZ - city.z) / Math.max(1, Math.hypot(depotX - city.x, depotZ - city.z));
    const depotYaw = Math.atan2(-depotDirX, -depotDirZ);

    const whX = depotX + depotDirX * 14;
    const whZ = depotZ + depotDirZ * 14;
    const warehouse = new THREE.Mesh(new THREE.BoxGeometry(16, 9, 14), warehouseMat);
    warehouse.position.set(whX, PLAZA_Y + 4.5, whZ);
    warehouse.rotation.y = depotYaw;
    warehouse.castShadow = true;
    scene.add(warehouse);
    colliders.push({ x: whX, z: whZ, radius: 9.5 });

    const depotSignTex = createCityGantryTexture(
      city.name,
      city.countryCode,
      city.trafficSide === 'left',
      maxAnisotropy
    );
    const depotSignBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 4.6),
      new THREE.MeshBasicMaterial({ map: depotSignTex, side: THREE.DoubleSide })
    );
    depotSignBoard.position.set(whX - depotDirX * 7.2, PLAZA_Y + 6.4, whZ - depotDirZ * 7.2);
    depotSignBoard.rotation.y = depotYaw;
    scene.add(depotSignBoard);

    const depotPad = new THREE.Mesh(new THREE.PlaneGeometry(9, 18), bayMat);
    depotPad.rotation.order = 'YXZ';
    depotPad.rotation.set(-Math.PI / 2, depotYaw, 0);
    depotPad.position.set(depotX, PLAZA_Y + 0.04, depotZ);
    scene.add(depotPad);

    const depotBeaconMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.42 })
    );
    depotBeaconMesh.position.set(depotX, PLAZA_Y + 8, depotZ);
    scene.add(depotBeaconMesh);

    // Fuel Station (clear of roads + solid pillar & sign colliders!)
    const fuelSlot = findClearCitySlot(city, 2.5, 42, 22, roadSamples, placedInCity, 12);
    placedInCity.push({ x: fuelSlot.x, z: fuelSlot.z, r: 12 });
    const fuelX = fuelSlot.x;
    const fuelZ = fuelSlot.z;

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(16, 0.7, 11), canopyMat);
    canopy.position.set(fuelX, PLAZA_Y + 5.5, fuelZ);
    canopy.castShadow = true;
    scene.add(canopy);

    for (const px of [-6.5, 6.5]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.6, 0.6), roofMat);
      pillar.position.set(fuelX + px, PLAZA_Y + 2.8, fuelZ);
      scene.add(pillar);
      colliders.push({ x: fuelX + px, z: fuelZ, radius: 0.8 });
    }

    const fuelPad = new THREE.Mesh(new THREE.PlaneGeometry(13, 8), fuelBayMat);
    fuelPad.rotation.x = -Math.PI / 2;
    fuelPad.position.set(fuelX, PLAZA_Y + 0.04, fuelZ);
    scene.add(fuelPad);

    const fuelSign = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 4.2, 0.4),
      new THREE.MeshBasicMaterial({ map: createFuelSignTexture(city.fuelPriceGbp, maxAnisotropy) })
    );
    fuelSign.position.set(fuelX - 10, PLAZA_Y + 4.1, fuelZ);
    scene.add(fuelSign);
    colliders.push({ x: fuelX - 10, z: fuelZ, radius: 1.8 });

    // Ferry Dock (clear of roads + dock collider!)
    let ferryPos: THREE.Vector3 | null = null;
    if (city.hasFerry) {
      const ferrySlot = findClearCitySlot(city, 1.25, 48, 22, roadSamples, placedInCity, 12);
      placedInCity.push({ x: ferrySlot.x, z: ferrySlot.z, r: 12 });
      ferryPos = new THREE.Vector3(ferrySlot.x, PLAZA_Y, ferrySlot.z);

      const dock = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 10), roofMat);
      dock.position.set(ferryPos.x, PLAZA_Y + 1.0, ferryPos.z + 10);
      scene.add(dock);
      colliders.push({ x: ferryPos.x, z: ferryPos.z + 10, radius: 7.5 });

      const ferryPad = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 12),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
      );
      ferryPad.rotation.x = -Math.PI / 2;
      ferryPad.position.set(ferryPos.x, PLAZA_Y + 0.04, ferryPos.z);
      scene.add(ferryPad);
    }

    // Service Garage (clear of roads + hall collider!)
    let garagePos: THREE.Vector3 | null = null;
    if (garageHubIds.has(city.id)) {
      const gSlot = findClearCitySlot(city, -1.9, 46, 22, roadSamples, placedInCity, 12);
      placedInCity.push({ x: gSlot.x, z: gSlot.z, r: 12 });
      garagePos = new THREE.Vector3(gSlot.x, PLAZA_Y, gSlot.z);

      const gHall = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 10), garageMat);
      gHall.position.set(garagePos.x, PLAZA_Y + 3.5, garagePos.z - 10);
      scene.add(gHall);
      colliders.push({ x: garagePos.x, z: garagePos.z - 10, radius: 6.8 });

      const gPad = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 10),
        new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.45, side: THREE.DoubleSide })
      );
      gPad.rotation.x = -Math.PI / 2;
      gPad.position.set(garagePos.x, PLAZA_Y + 0.04, garagePos.z);
      scene.add(gPad);
    }

    cityZones[city.id] = {
      city,
      depotPos: new THREE.Vector3(depotX, PLAZA_Y, depotZ),
      fuelPos: new THREE.Vector3(fuelX, PLAZA_Y, fuelZ),
      ferryPos,
      garagePos,
      depotBeaconMesh,
    };
  }

  // 5. InstancedMesh Motorway Streetlights + Dynamic Night Lamp Heads
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xffc870,
    emissiveIntensity: 0,
    roughness: 0.25,
  });

  if (lampPositions.length > 0) {
    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6);
    poleGeo.translate(0, 3.6, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.35 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);

    const bulbGeo = new THREE.BoxGeometry(0.45, 0.22, 0.85);
    bulbGeo.translate(0, 7.25, 0.35);
    const bulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);

    const dummy = new THREE.Object3D();
    lampPositions.forEach((lp, idx) => {
      dummy.position.set(lp.x, lp.y, lp.z);
      dummy.rotation.y = lp.rotY;
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);
      bulbs.setMatrixAt(idx, dummy.matrix);
    });
    poles.instanceMatrix.needsUpdate = true;
    poles.computeBoundingSphere();
    bulbs.instanceMatrix.needsUpdate = true;
    bulbs.computeBoundingSphere();
    scene.add(poles);
    scene.add(bulbs);
  }

  return {
    roadSamples,
    bridgeSpans,
    tollPlazas,
    cityZones,
    speedCameras,
    colliders,
    lampBulbMat,
  };
}
