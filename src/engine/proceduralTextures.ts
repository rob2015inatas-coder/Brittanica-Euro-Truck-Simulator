import * as THREE from 'three';

export function createAsphaltTexture(maxAnisotropy: number, isUkLeft: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich textured tarmac base (higher contrast against grass & sea)
  ctx.fillStyle = '#2c333d';
  ctx.fillRect(0, 0, 512, 512);

  // Aggregate grit noise
  for (let i = 0; i < 6000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 34 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear tracks along the 4 lanes
  const trackXs = [86, 130, 180, 224, 288, 332, 382, 426];
  ctx.fillStyle = 'rgba(15, 18, 22, 0.28)';
  for (const tx of trackXs) {
    ctx.fillRect(tx - 8, 0, 16, 512);
  }

  // Outer hard-shoulder solid edge lines & concrete kerb strip
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 14, 512);
  ctx.fillRect(498, 0, 14, 512);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(24, 0, 10, 512);
  ctx.fillRect(478, 0, 10, 512);

  // Center reservation double line (amber/white in UK, crisp white/yellow in EU)
  ctx.fillStyle = isUkLeft ? '#fbbf24' : '#f8fafc';
  ctx.fillRect(246, 0, 7, 512);
  ctx.fillRect(259, 0, 7, 512);

  // Dashed lane dividers on each carriageway
  ctx.fillStyle = '#e2e8f0';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(138, y, 6, 36);
    ctx.fillRect(368, y, 6, 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3f5e36';
  ctx.fillRect(0, 0, 512, 512);

  // Organic field patches & grass noise
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 40 + Math.random() * 110;
    const h = 40 + Math.random() * 110;
    const shade = Math.random() > 0.5 ? 'rgba(46, 74, 38, 0.35)' : 'rgba(84, 112, 58, 0.25)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, w, h);
  }

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 75 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${Math.floor(g * 0.65)}, ${g}, ${Math.floor(g * 0.5)}, 0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(220, 220);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTrailerLiveryTexture(
  companyName: string,
  accentHex: string,
  category: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 512, 256);

  // Diagonal dynamic haulage stripe
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.lineTo(512, 125);
  ctx.lineTo(512, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 28);

  // Union Jack / Euro Haulage emblem stripe
  ctx.fillStyle = '#10b981';
  ctx.fillRect(24, 54, 14, 72);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px Inter, Arial, sans-serif';
  ctx.fillText(companyName.toUpperCase(), 50, 86);

  ctx.fillStyle = '#475569';
  ctx.font = '600 17px Inter, Arial, sans-serif';
  ctx.fillText(`UK & EURO FREIGHT · ${category.toUpperCase()}`, 50, 115);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px Inter, Arial, sans-serif';
  ctx.fillText('£ STERLING HAULAGE', 290, 218);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCityGantryTexture(
  cityName: string,
  countryCode: string,
  isUk: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  // Authentic UK Motorway Blue (#005eb8) or EU Green/Blue signage
  ctx.fillStyle = isUk ? '#0056a3' : '#166534';
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 22px Inter, Arial, sans-serif';
  ctx.fillText(isUk ? `FREIGHT DEPOT · ${countryCode}` : `LOGISTICS HUB · ${countryCode}`, 32, 54);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px Inter, Arial, sans-serif';
  ctx.fillText(cityName.toUpperCase(), 32, 118);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.fillText('ENTER GREEN BAY · PRESS ENTER', 32, 156);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRouteGantryTexture(
  destName: string,
  destCountryCode: string,
  roadName: string,
  distanceKm: number,
  speedLimitKmh: number,
  isUk: boolean,
  tollGbp: number,
  isBridge: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 224;
  const ctx = canvas.getContext('2d')!;

  // Authentic UK Motorway Blue (#00529b) vs EU Autoroute/Autobahn Green (#14532d)
  ctx.fillStyle = isUk ? '#00529b' : '#14532d';
  ctx.fillRect(0, 0, 768, 224);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 752, 208);

  // Route number pill on top-left
  const routeCode = roadName.split(' ')[0].toUpperCase();
  ctx.fillStyle = isUk ? '#facc15' : '#dc2626';
  ctx.fillRect(24, 24, 138, 46);
  ctx.fillStyle = isUk ? '#0f172a' : '#ffffff';
  ctx.font = 'bold 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(routeCode, 93, 56);
  ctx.textAlign = 'left';

  // Highway name & distance
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 22px Inter, Arial, sans-serif';
  ctx.fillText(`${roadName.toUpperCase()}  ·  ${distanceKm} KM`, 178, 55);

  // Toll / Bridge Tag if applicable
  if (tollGbp > 0 || isBridge) {
    const tagText = tollGbp > 0 ? `TOLL £${tollGbp}` : 'BRIDGE';
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(540, 24, 128, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 21px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tagText, 604, 52);
    ctx.textAlign = 'left';
  }

  // Speed Limit Roundel on top-right
  const limitDisplay = isUk ? Math.round(speedLimitKmh * 0.621371) : Math.round(speedLimitKmh);
  ctx.beginPath();
  ctx.arc(714, 52, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#ef4444';
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(String(limitDisplay), 714, 60);
  ctx.textAlign = 'left';

  // Primary Destination Text ("TO  DOVER  (UK)")
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 30px Inter, Arial, sans-serif';
  ctx.fillText('NEXT:', 26, 124);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 50px Inter, Arial, sans-serif';
  ctx.fillText(`${destName.toUpperCase()} (${destCountryCode})`, 124, 128);

  // Bottom Lane Strip with Downward Arrows aligned to carriageway
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(16, 152, 736, 56);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  const laneMsg = isUk ? '▼   KEEP LEFT (UK MPH)   ▼' : '▼   KEEP RIGHT (EU KM/H)   ▼';
  ctx.fillText(laneMsg, 384, 190);
  ctx.textAlign = 'left';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFuelSignTexture(priceGbp: number, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, 256, 62);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px Inter, Arial, sans-serif';
  ctx.fillText('BRITANNIA FUEL', 18, 40);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 24px Inter, Arial, sans-serif';
  ctx.fillText('DIESEL (DERV)', 32, 114);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`£${priceGbp.toFixed(2)}`, 28, 182);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 18px Inter, Arial, sans-serif';
  ctx.fillText('PER LITRE · PRESS ENTER', 18, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.75)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export interface DashDisplayHandle {
  texture: THREE.CanvasTexture;
  update: (
    speedKmh: number,
    rpm: number,
    gearLabel: string,
    fuelRatio: number,
    balanceGbp: number,
    isUk: boolean,
    leftInd: boolean,
    rightInd: boolean
  ) => void;
}

export function createCabDashboardDisplay(maxAnisotropy: number): DashDisplayHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastDraw = 0;

  const update = (
    speedKmh: number,
    rpm: number,
    gearLabel: string,
    fuelRatio: number,
    balanceGbp: number,
    isUk: boolean,
    leftInd: boolean,
    rightInd: boolean
  ) => {
    const now = performance.now();
    if (now - lastDraw < 65) return; // ~15fps crisp dash refresh
    lastDraw = now;

    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, 512, 192);

    // Chrome inner bezel glow
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 184);

    // Left Gauge Ring: Speedometer
    ctx.beginPath();
    ctx.arc(88, 96, 66, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.stroke();

    const speedRatio = Math.min(1, speedKmh / 115);
    ctx.beginPath();
    ctx.arc(88, 96, 66, Math.PI * 0.75, Math.PI * 0.75 + speedRatio * Math.PI * 1.5);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.stroke();

    const displaySpeed = isUk ? Math.round(speedKmh * 0.621371) : Math.round(speedKmh);
    const unit = isUk ? 'MPH' : 'KM/H';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 46px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(displaySpeed).padStart(2, '0'), 88, 104);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px Inter, Arial, sans-serif';
    ctx.fillText(unit, 88, 130);

    // Center MFD: Gear + Pound Sterling Trip Computer
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(172, 18, 168, 156);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2;
    ctx.strokeRect(172, 18, 168, 156);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(gearLabel, 256, 62);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`£${Math.round(balanceGbp).toLocaleString('en-GB')}`, 256, 102);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px Inter, Arial, sans-serif';
    ctx.fillText('DIESEL TANK', 256, 126);

    // Fuel bar
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(190, 134, 132, 14);
    ctx.fillStyle = fuelRatio < 0.2 ? '#ef4444' : '#f59e0b';
    ctx.fillRect(190, 134, Math.max(4, Math.round(132 * fuelRatio)), 14);

    // Indicators
    const blink = Math.floor(now / 380) % 2 === 0;
    ctx.textAlign = 'left';
    if (leftInd && blink) {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('◄', 180, 56);
    }
    if (rightInd && blink) {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('►', 310, 56);
    }

    // Right Gauge Ring: RPM
    ctx.beginPath();
    ctx.arc(424, 96, 66, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 8;
    ctx.stroke();

    const rpmRatio = Math.min(1, Math.max(0, (rpm - 500) / 2000));
    ctx.beginPath();
    ctx.arc(424, 96, 66, Math.PI * 0.75, Math.PI * 0.75 + rpmRatio * Math.PI * 1.5);
    ctx.strokeStyle = rpm > 2050 ? '#f59e0b' : '#10b981';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = rpm > 2050 ? '#fbbf24' : '#e2e8f0';
    ctx.font = 'bold 34px monospace';
    ctx.fillText((rpm / 1000).toFixed(1), 424, 102);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 13px Inter, Arial, sans-serif';
    ctx.fillText('x1000 RPM', 424, 128);
    ctx.textAlign = 'left';

    texture.needsUpdate = true;
  };

  return { texture, update };
}

export interface SatNavDisplayHandle {
  texture: THREE.CanvasTexture;
  update: (
    cityName: string,
    countryCode: string,
    destName: string | null,
    distanceKm: number,
    payoutGbp: number,
    speedLimitKmh: number,
    isUk: boolean,
    bearingDeg: number
  ) => void;
}

export function createSatNavDisplay(maxAnisotropy: number): SatNavDisplayHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastDraw = 0;

  const update = (
    cityName: string,
    countryCode: string,
    destName: string | null,
    distanceKm: number,
    payoutGbp: number,
    speedLimitKmh: number,
    isUk: boolean,
    bearingDeg: number
  ) => {
    const now = performance.now();
    if (now - lastDraw < 140) return;
    lastDraw = now;

    ctx.fillStyle = '#091524';
    ctx.fillRect(0, 0, 384, 256);

    // Top infotainment bar
    ctx.fillStyle = '#111c2d';
    ctx.fillRect(0, 0, 384, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 18px Inter, Arial, sans-serif';
    ctx.fillText(`GPS · ${cityName.toUpperCase()} (${countryCode})`, 14, 28);

    // Limit circle
    const limitVal = isUk ? Math.round(speedLimitKmh * 0.621371) : Math.round(speedLimitKmh);
    ctx.beginPath();
    ctx.arc(346, 22, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(limitVal), 346, 27);
    ctx.textAlign = 'left';

    // Map grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 384; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 44);
      ctx.lineTo(x, 194);
      ctx.stroke();
    }
    for (let y = 64; y < 194; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(384, y);
      ctx.stroke();
    }

    // Highway Ribbon & Bearing Arrow
    ctx.strokeStyle = destName ? '#10b981' : '#475569';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(192, 190);
    const rad = (bearingDeg * Math.PI) / 180;
    ctx.lineTo(192 + Math.sin(rad) * 70, 110 - Math.cos(rad) * 55);
    ctx.stroke();

    // Truck Cursor
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(192, 134);
    ctx.lineTo(204, 160);
    ctx.lineTo(192, 153);
    ctx.lineTo(180, 160);
    ctx.closePath();
    ctx.fill();

    // Bottom Status Strip
    ctx.fillStyle = '#0e1726';
    ctx.fillRect(0, 194, 384, 62);
    if (destName) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 18px Inter, Arial, sans-serif';
      ctx.fillText(`DEST: ${destName.toUpperCase()}`, 14, 222);
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`${distanceKm} km · £${payoutGbp.toLocaleString('en-GB')}`, 14, 244);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 17px Inter, Arial, sans-serif';
      ctx.fillText('FREE ROAM · PRESS J FOR FREIGHT', 14, 232);
    }

    texture.needsUpdate = true;
  };

  return { texture, update };
}

export function createWalnutWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a2614';
  ctx.fillRect(0, 0, 256, 128);

  for (let y = 0; y < 128; y += 2) {
    const wave = Math.sin(y * 0.22) * 14 + Math.cos(y * 0.08) * 10;
    ctx.fillStyle = y % 4 === 0 ? 'rgba(28, 12, 5, 0.36)' : 'rgba(116, 62, 28, 0.28)';
    ctx.fillRect(0, y + (wave % 2), 256, 2);
  }

  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = 'rgba(20, 8, 2, 0.25)';
    ctx.fillRect(Math.random() * 256, Math.random() * 128, 18 + Math.random() * 44, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTollSignTexture(roadName: string, tollGbp: number, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 512, 44);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 24px Inter, Arial, sans-serif';
  ctx.fillText('MOTORWAY TOLL PLAZA · £ STERLING', 24, 31);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 28px Inter, Arial, sans-serif';
  ctx.fillText(roadName.toUpperCase(), 24, 92);

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 42px monospace';
  ctx.fillText(`FEE: £${tollGbp}`, 24, 140);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px Inter, Arial, sans-serif';
  ctx.fillText('AUTO-PASS ▶', 325, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

