import * as THREE from 'three';
import { TrailerStyle } from '../types/game';
import {
  createCabDashboardDisplay,
  createContactShadowTexture,
  createSatNavDisplay,
  createTrailerLiveryTexture,
  createWalnutWoodTexture,
  DashDisplayHandle,
  SatNavDisplayHandle,
} from './proceduralTextures';

export interface TractorRig {
  group: THREE.Group;
  cabBodyMat: THREE.MeshPhysicalMaterial;
  frontWheels: THREE.Group[];
  allSpinWheels: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  headlightLeft: THREE.SpotLight;
  headlightRight: THREE.SpotLight;
  brakeMat: THREE.MeshStandardMaterial;
  leftIndMat: THREE.MeshStandardMaterial;
  rightIndMat: THREE.MeshStandardMaterial;
  extWindscreen: THREE.Mesh;
  interiorGroup: THREE.Group;
  steeringWheel: THREE.Group;
  wiperLeft: THREE.Mesh;
  wiperRight: THREE.Mesh;
  dashDisplay: DashDisplayHandle;
  satNavDisplay: SatNavDisplayHandle;
  leftMirrorMesh: THREE.Mesh;
  rightMirrorMesh: THREE.Mesh;
  centerMirrorMesh: THREE.Mesh;
  fifthWheelLocalZ: number;
}

export interface TrailerRig {
  group: THREE.Group;
  spinWheels: THREE.Group[];
  brakeMat: THREE.MeshStandardMaterial;
  leftIndMat: THREE.MeshStandardMaterial;
  rightIndMat: THREE.MeshStandardMaterial;
  liveryMat: THREE.MeshStandardMaterial;
  kingpinLocalZ: number;
}

function createFlippedMirrorGeometry(width: number, height: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
  return geo;
}

function buildWheelAssembly(radius = 0.52, width = 0.34, double = false): THREE.Group {
  const wheelGroup = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d22,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.22,
    metalness: 0.88,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.7,
  });

  const offsets = double ? [-0.19, 0.19] : [0];
  for (const ox of offsets) {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.x = ox;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 16);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.x = ox;
    wheelGroup.add(rim);

    const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width + 0.05, 12);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.x = ox;
    wheelGroup.add(hub);
  }
  return wheelGroup;
}

export function buildTractorRig(
  cabColorHex: string,
  maxAnisotropy: number,
  _isSoftwareGl: boolean
): TractorRig {
  const group = new THREE.Group();

  const cabBodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(cabColorHex),
    roughness: 0.28,
    metalness: 0.45,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.65,
    metalness: 0.65,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.14,
    metalness: 0.94,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x11151c,
    roughness: 0.78,
    metalness: 0.15,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x94b8d8,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.36,
  });

  // 1. Soft Ground Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 7.6),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.025, 0.2);
  group.add(shadowPlane);

  // 2. Heavy Steel Ladder Chassis Rails (Truck faces -Z forward)
  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 6.4), chassisMat);
  leftRail.position.set(-0.55, 0.68, 0.2);
  leftRail.castShadow = true;
  group.add(leftRail);

  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 6.4), chassisMat);
  rightRail.position.set(0.55, 0.68, 0.2);
  rightRail.castShadow = true;
  group.add(rightRail);

  // Side Diesel Fuel Tanks (Aluminium)
  const tankGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.9, 14);
  tankGeo.rotateX(Math.PI / 2);
  const tankLeft = new THREE.Mesh(tankGeo, chromeMat);
  tankLeft.position.set(-0.98, 0.72, 0.35);
  tankLeft.castShadow = true;
  group.add(tankLeft);

  const tankRight = new THREE.Mesh(tankGeo, chromeMat);
  tankRight.position.set(0.98, 0.72, 0.35);
  tankRight.castShadow = true;
  group.add(tankRight);

  // 3. Fifth Wheel Coupling Plate at rear
  const fifthWheelLocalZ = 1.9;
  const fifthWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 18), chassisMat);
  fifthWheel.position.set(0, 0.94, fifthWheelLocalZ);
  group.add(fifthWheel);

  // 4. Sculpted European Cab-Over-Engine Body (ExtrudeGeometry with bevels)
  const cabShape = new THREE.Shape();
  cabShape.moveTo(-1.25, 0.85);
  cabShape.lineTo(1.15, 0.85);
  cabShape.lineTo(1.15, 2.25);
  cabShape.lineTo(0.85, 3.65);
  cabShape.lineTo(-1.18, 3.65);
  cabShape.lineTo(-1.25, 2.3);
  cabShape.closePath();

  const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
    depth: 2.38,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  cabGeo.rotateY(Math.PI / 2);
  cabGeo.translate(-1.19, 0, -1.65);
  const cabMesh = new THREE.Mesh(cabGeo, cabBodyMat);
  cabMesh.castShadow = true;
  cabMesh.receiveShadow = true;
  group.add(cabMesh);

  // Roof Aerodynamic Spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.38, 1.35), cabBodyMat);
  spoiler.position.set(0, 3.88, -1.05);
  spoiler.rotation.x = -0.18;
  spoiler.castShadow = true;
  group.add(spoiler);

  // 5. Front Grille & Bumper
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.88, 1.15, 0.12), trimMat);
  grille.position.set(0, 1.62, -2.84);
  group.add(grille);

  for (let s = 0; s < 4; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.06, 0.15), chromeMat);
    slat.position.set(0, 1.24 + s * 0.24, -2.85);
    group.add(slat);
  }

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.42, 0.35), trimMat);
  frontBumper.position.set(0, 0.85, -2.84);
  frontBumper.castShadow = true;
  group.add(frontBumper);

  // Exterior Windscreen Glass (automatically hidden in Cab View for 100% clear window!)
  const extWindscreen = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.05, 0.06), glassMat);
  extWindscreen.position.set(0, 2.95, -2.62);
  extWindscreen.rotation.x = -0.22;
  group.add(extWindscreen);

  // Twin Chrome Exhaust Stacks
  for (const sx of [-1.14, 1.14]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.75, 12), chromeMat);
    stack.position.set(sx, 2.45, -0.38);
    stack.castShadow = true;
    group.add(stack);
  }

  // Exterior Wing Mirror Arms & Housings
  for (const mx of [-1.42, 1.42]) {
    const armTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), chromeMat);
    armTop.position.set(mx * 0.9, 2.96, -2.36);
    group.add(armTop);

    const armBot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.05), chromeMat);
    armBot.position.set(mx * 0.9, 2.52, -2.36);
    group.add(armBot);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.62, 0.22), trimMat);
    mirrorHousing.position.set(mx, 2.74, -2.34);
    mirrorHousing.rotation.y = mx < 0 ? 0.34 : -0.34;
    group.add(mirrorHousing);
  }

  // 6. Headlights, Brake Lights, Indicators
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 1.5,
  });
  const headlightMeshes: THREE.Mesh[] = [];
  for (const hx of [-0.95, 0.95]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headlightMat);
    hl.position.set(hx, 0.92, -2.99);
    group.add(hl);
    headlightMeshes.push(hl);
  }

  const headlightLeft = new THREE.SpotLight(0xfff5d6, 0, 75, Math.PI / 5, 0.45, 1.2);
  headlightLeft.position.set(-0.9, 1.05, -3.0);
  headlightLeft.target.position.set(-1.5, 0, -28);
  group.add(headlightLeft);
  group.add(headlightLeft.target);

  const headlightRight = new THREE.SpotLight(0xfff5d6, 0, 75, Math.PI / 5, 0.45, 1.2);
  headlightRight.position.set(0.9, 1.05, -3.0);
  headlightRight.target.position.set(1.5, 0, -28);
  group.add(headlightRight);
  group.add(headlightRight.target);

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.2,
  });
  const leftIndMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });
  const rightIndMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });

  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), brakeMat);
  tailL.position.set(-0.85, 0.72, 3.38);
  group.add(tailL);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), brakeMat);
  tailR.position.set(0.85, 0.72, 3.38);
  group.add(tailR);

  const indFL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), leftIndMat);
  indFL.position.set(-1.22, 0.92, -2.96);
  group.add(indFL);
  const indFR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.12), rightIndMat);
  indFR.position.set(1.22, 0.92, -2.96);
  group.add(indFR);

  // 7. Wheels (Front Steerable + Rear Drive Axle)
  const frontWheels: THREE.Group[] = [];
  const allSpinWheels: THREE.Group[] = [];

  for (const fx of [-1.12, 1.12]) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(fx, 0.52, -1.85);
    const w = buildWheelAssembly(0.52, 0.34, false);
    steerPivot.add(w);
    group.add(steerPivot);
    frontWheels.push(steerPivot);
    allSpinWheels.push(w);
  }
  for (const rx of [-1.05, 1.05]) {
    const w = buildWheelAssembly(0.52, 0.32, true);
    w.position.set(rx, 0.52, 2.05);
    group.add(w);
    allSpinWheels.push(w);
  }

  // 8. Luxury Centered Modern Euro Cab Interior (X = 0)
  const interiorGroup = new THREE.Group();

  const dashLeatherMat = new THREE.MeshStandardMaterial({ color: 0x151a22, roughness: 0.72, metalness: 0.08 });
  const woodTex = createWalnutWoodTexture(maxAnisotropy);
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: woodTex,
    roughness: 0.28,
    metalness: 0.05,
    clearcoat: 0.85,
  });
  const leatherWheelMat = new THREE.MeshStandardMaterial({ color: 0x0f141b, roughness: 0.58, metalness: 0.1 });
  const buttonGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
  });

  // Lower Sculpted Tiered Dashboard Pad (sits cleanly below horizon for unobstructed forward view)
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.42, 0.76), dashLeatherMat);
  dashBase.position.set(0, 2.06, -2.26);
  interiorGroup.add(dashBase);

  // Curved Upper Visor Hood above gauges
  const binnacleHood = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.34), dashLeatherMat);
  binnacleHood.position.set(0, 2.48, -2.14);
  interiorGroup.add(binnacleHood);

  // Sweeping Walnut Wood-Grain Trim Fascia (Left, Center, Right)
  const woodStripLeft = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.11, 0.08), woodMat);
  woodStripLeft.position.set(-0.78, 2.21, -1.91);
  interiorGroup.add(woodStripLeft);

  const woodStripRight = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.11, 0.08), woodMat);
  woodStripRight.position.set(0.78, 2.21, -1.91);
  interiorGroup.add(woodStripRight);

  // Chrome Accent Molding Line
  const chromeStrip = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.025, 0.09), chromeMat);
  chromeStrip.position.set(0, 2.28, -1.90);
  interiorGroup.add(chromeStrip);

  // Brushed Chrome Air Vents & Climate Dials
  for (const vx of [-0.95, -0.52, 0.95]) {
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.05), chromeMat);
    ventFrame.position.set(vx, 2.21, -1.87);
    interiorGroup.add(ventFrame);
    const ventGrill = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.06), trimMat);
    ventGrill.position.set(vx, 2.21, -1.86);
    interiorGroup.add(ventGrill);
  }

  // Center Instrument Digital Cluster (X = 0, directly behind centered steering wheel)
  const dashDisplay = createCabDashboardDisplay(maxAnisotropy);
  const binnacleScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 0.21),
    new THREE.MeshBasicMaterial({ map: dashDisplay.texture })
  );
  binnacleScreen.position.set(0, 2.36, -2.06);
  binnacleScreen.rotation.x = -0.22;
  interiorGroup.add(binnacleScreen);

  // Dedicated In-Dash Sat-Nav Infotainment Screen (Right of center cluster, angled toward driver)
  const satNavDisplay = createSatNavDisplay(maxAnisotropy);
  const satNavBezel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.04), chromeMat);
  satNavBezel.position.set(0.49, 2.34, -1.96);
  satNavBezel.rotation.set(-0.18, -0.24, 0);
  interiorGroup.add(satNavBezel);

  const satNavScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.22),
    new THREE.MeshBasicMaterial({ map: satNavDisplay.texture })
  );
  satNavScreen.position.set(0.485, 2.34, -1.936);
  satNavScreen.rotation.set(-0.18, -0.24, 0);
  interiorGroup.add(satNavScreen);

  // Left-side Illuminated Rocker Switches (Lights, Hazards, Cruise)
  for (let i = 0; i < 3; i++) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.035, 0.03), buttonGlowMat);
    sw.position.set(-0.46 + i * 0.07, 2.21, -1.86);
    interiorGroup.add(sw);
  }

  // Center Floor Console & Gear Selector
  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.65), dashLeatherMat);
  centerConsole.position.set(0.28, 1.82, -1.72);
  interiorGroup.add(centerConsole);

  const consoleWoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.58), woodMat);
  consoleWoodTop.position.set(0.28, 1.99, -1.72);
  interiorGroup.add(consoleWoodTop);

  // Centered Leather & Chrome Euro Steering Wheel (X = 0)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 2.26, -1.84);
  steeringWheel.rotation.x = -0.44;

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.026, 12, 28), leatherWheelMat);
  steeringWheel.add(wheelRim);

  // Wood top-grip inlay accent on steering wheel
  const woodGrip = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, 0.027, 10, 14, Math.PI * 0.42),
    woodMat
  );
  woodGrip.rotation.z = Math.PI * 0.29;
  steeringWheel.add(woodGrip);

  const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.038, 0.022), chromeMat);
  steeringWheel.add(spokeH);
  const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.21, 0.022), chromeMat);
  spokeV.position.y = -0.105;
  steeringWheel.add(spokeV);

  const hubCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16), leatherWheelMat);
  hubCenter.rotation.x = Math.PI / 2;
  steeringWheel.add(hubCenter);

  const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 18), chromeMat);
  hubRing.position.z = 0.024;
  steeringWheel.add(hubRing);

  interiorGroup.add(steeringWheel);

  // Slim Left & Right A-Pillars & Door Trim Bolsters (wide unobstructed window aperture!)
  for (const px of [-1.18, 1.18]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.1), dashLeatherMat);
    pillar.position.set(px, 2.92, -2.54);
    pillar.rotation.x = -0.22;
    interiorGroup.add(pillar);

    const doorCard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 1.1), dashLeatherMat);
    doorCard.position.set(px * 0.98, 2.08, -1.78);
    interiorGroup.add(doorCard);

    const doorWood = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.85), woodMat);
    doorWood.position.set(px * 0.97, 2.24, -1.78);
    interiorGroup.add(doorWood);
  }

  // Overhead Roof Console & Sun Visor Header
  const roofConsole = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.16, 0.48), dashLeatherMat);
  roofConsole.position.set(0, 3.52, -2.26);
  interiorGroup.add(roofConsole);

  // Resting Windscreen Wipers (tucked low along cowl so they stay out of your sightline)
  const wiperMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const wiperLeft = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.03), wiperMat);
  wiperLeft.position.set(-0.48, 2.26, -2.58);
  interiorGroup.add(wiperLeft);
  const wiperRight = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.03), wiperMat);
  wiperRight.position.set(0.48, 2.26, -2.58);
  interiorGroup.add(wiperRight);

  // THREE LIVE WORKING MIRRORS (Left Wing, Right Wing, Overhead Center Interior Mirror)
  const leftMirrorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const leftMirrorMesh = new THREE.Mesh(createFlippedMirrorGeometry(0.24, 0.56), leftMirrorMat);
  leftMirrorMesh.position.set(-1.37, 2.74, -2.24);
  leftMirrorMesh.rotation.y = 0.36;
  interiorGroup.add(leftMirrorMesh);

  const rightMirrorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const rightMirrorMesh = new THREE.Mesh(createFlippedMirrorGeometry(0.24, 0.56), rightMirrorMat);
  rightMirrorMesh.position.set(1.37, 2.74, -2.24);
  rightMirrorMesh.rotation.y = -0.36;
  interiorGroup.add(rightMirrorMesh);

  // Overhead Interior Rear-View Mirror Housing + Stem + Live Mirror Glass
  const centerMirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 8), chromeMat);
  centerMirrorStem.position.set(0, 3.42, -2.22);
  interiorGroup.add(centerMirrorStem);

  const centerMirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.05), trimMat);
  centerMirrorHousing.position.set(0, 3.31, -2.21);
  interiorGroup.add(centerMirrorHousing);

  const centerMirrorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const centerMirrorMesh = new THREE.Mesh(createFlippedMirrorGeometry(0.48, 0.13), centerMirrorMat);
  centerMirrorMesh.position.set(0, 3.31, -2.182);
  interiorGroup.add(centerMirrorMesh);

  group.add(interiorGroup);

  return {
    group,
    cabBodyMat,
    frontWheels,
    allSpinWheels,
    headlightMeshes,
    headlightLeft,
    headlightRight,
    brakeMat,
    leftIndMat,
    rightIndMat,
    extWindscreen,
    interiorGroup,
    steeringWheel,
    wiperLeft,
    wiperRight,
    dashDisplay,
    satNavDisplay,
    leftMirrorMesh,
    rightMirrorMesh,
    centerMirrorMesh,
    fifthWheelLocalZ,
  };
}

export function buildTrailerRig(
  style: TrailerStyle,
  accentHex: string,
  companyName: string,
  category: string,
  maxAnisotropy: number
): TrailerRig {
  const group = new THREE.Group();

  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.68, metalness: 0.65 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.18, metalness: 0.9 });
  const liveryTex = createTrailerLiveryTexture(companyName, accentHex, category, maxAnisotropy);
  const liveryMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    roughness: 0.42,
    metalness: 0.15,
  });

  // Soft Ground Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 12.6),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0, 0.022, 4.6);
  group.add(shadowPlane);

  // Trailer Frame (Pivot at Kingpin Z = 0; body extends back to +Z = 10.6)
  const kingpinLocalZ = 0;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 10.8), chassisMat);
  frame.position.set(0, 1.05, 5.2);
  frame.castShadow = true;
  group.add(frame);

  const kingpin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 10), chromeMat);
  kingpin.position.set(0, 0.88, 0);
  group.add(kingpin);

  for (const lx of [-0.7, 0.7]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.16), chassisMat);
    leg.position.set(lx, 0.62, 2.3);
    group.add(leg);
  }

  if (style === 'tanker') {
    const tankGeo = new THREE.CylinderGeometry(1.18, 1.18, 10.2, 20);
    tankGeo.rotateX(Math.PI / 2);
    const tankMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(accentHex),
      roughness: 0.22,
      metalness: 0.82,
      clearcoat: 0.7,
    });
    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(0, 2.38, 5.15);
    tank.castShadow = true;
    group.add(tank);

    for (let z = 1.2; z <= 9.2; z += 2.6) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 8, 22), chromeMat);
      ring.position.set(0, 2.38, z);
      group.add(ring);
    }
  } else if (style === 'flatbed') {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.24, 10.8), chassisMat);
    deck.position.set(0, 1.24, 5.2);
    deck.castShadow = true;
    group.add(deck);

    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.52, 1.4, 0.18), liveryMat);
    bulkhead.position.set(0, 2.02, 0.0);
    group.add(bulkhead);

    const cargoMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.75 });
    for (let cz = 2.0; cz <= 8.4; cz += 2.8) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.75, 16), cargoMat);
      coil.rotation.z = Math.PI / 2;
      coil.position.set(0, 2.08, cz);
      coil.castShadow = true;
      group.add(coil);
    }
  } else {
    const boxGeo = new THREE.BoxGeometry(2.52, 2.68, 10.7);
    const box = new THREE.Mesh(boxGeo, liveryMat);
    box.position.set(0, 2.52, 5.2);
    box.castShadow = true;
    box.receiveShadow = true;
    group.add(box);

    if (style === 'refrigerated') {
      const chiller = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 0.45), chromeMat);
      chiller.position.set(0, 3.15, -0.32);
      group.add(chiller);
    }
  }

  const spinWheels: THREE.Group[] = [];
  for (const az of [7.1, 8.35, 9.6]) {
    for (const ax of [-1.06, 1.06]) {
      const w = buildWheelAssembly(0.5, 0.3, true);
      w.position.set(ax, 0.5, az);
      group.add(w);
      spinWheels.push(w);
    }
  }

  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.24, 0.18), chassisMat);
  rearBar.position.set(0, 0.72, 10.58);
  group.add(rearBar);

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
  });
  const leftIndMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });
  const rightIndMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });

  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), brakeMat);
  tailL.position.set(-0.88, 0.72, 10.68);
  group.add(tailL);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), brakeMat);
  tailR.position.set(0.88, 0.72, 10.68);
  group.add(tailR);

  const indL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), leftIndMat);
  indL.position.set(-1.14, 0.72, 10.68);
  group.add(indL);
  const indR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), rightIndMat);
  indR.position.set(1.14, 0.72, 10.68);
  group.add(indR);

  return {
    group,
    spinWheels,
    brakeMat,
    leftIndMat,
    rightIndMat,
    liveryMat,
    kingpinLocalZ,
  };
}

export function buildAiVehicleMesh(kind: 'car' | 'van' | 'truck'): THREE.Group {
  const g = new THREE.Group();
  const palette = [0xdc2626, 0x2563eb, 0x16a34a, 0xeab308, 0xe2e8f0, 0x475569, 0x0f172a];
  const bodyColor = palette[Math.floor(Math.random() * palette.length)];
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.15, metalness: 0.6 });

  if (kind === 'car') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.68, 4.2), bodyMat);
    hull.position.set(0, 0.56, 0);
    hull.castShadow = true;
    g.add(hull);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.54, 2.05), glassMat);
    cabin.position.set(0, 1.12, 0.15);
    g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.75), bodyMat);
    roof.position.set(0, 1.4, 0.18);
    g.add(roof);
  } else if (kind === 'van') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.45, 5.2), bodyMat);
    hull.position.set(0, 0.96, 0);
    hull.castShadow = true;
    g.add(hull);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 0.1), glassMat);
    wind.position.set(0, 1.32, -2.58);
    g.add(wind);
  } else {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.3, 2.3), bodyMat);
    cab.position.set(0, 1.48, -3.5);
    cab.castShadow = true;
    g.add(cab);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 2.5, 7.6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
    );
    box.position.set(0, 1.78, 1.7);
    box.castShadow = true;
    g.add(box);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelZ = kind === 'truck' ? [-3.4, 0.5, 3.8] : [-1.35, 1.35];
  const wheelX = kind === 'truck' ? 1.05 : 0.88;
  for (const wz of wheelZ) {
    for (const wx of [-wheelX, wheelX]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, 0.36, wz);
      g.add(w);
    }
  }

  return g;
}
