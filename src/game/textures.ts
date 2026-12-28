import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltX: THREE.CanvasTexture;
  asphaltZ: THREE.CanvasTexture;
  asphaltCross: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  permeable: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  marketTile: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w = 256, h = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, baseAlpha = 0.08) {
  for (let i = 0; i < amount; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * baseAlpha})`;
    const s = 1 + Math.random() * 2.2;
    ctx.fillRect(x, y, s, s);
  }
}

function configureColorTex(c: HTMLCanvasElement, maxAniso: number, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeAsphalt(orientation: 'x' | 'z' | 'cross', maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  // Wet dark asphalt base
  ctx.fillStyle = '#2d343d';
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 3500, 0.09);

  // Subtle tire wear sheen
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  if (orientation === 'x') {
    ctx.fillRect(0, 42, 256, 48);
    ctx.fillRect(0, 166, 256, 48);
    // Dashed center yellow line (Thai road marking style)
    ctx.fillStyle = '#eab308';
    ctx.fillRect(24, 123, 84, 10);
    ctx.fillRect(148, 123, 84, 10);
    // White outer edge lines
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.fillRect(0, 12, 256, 6);
    ctx.fillRect(0, 238, 256, 6);
  } else if (orientation === 'z') {
    ctx.fillRect(42, 0, 48, 256);
    ctx.fillRect(166, 0, 48, 256);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(123, 24, 10, 84);
    ctx.fillRect(123, 148, 10, 84);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.fillRect(12, 0, 6, 256);
    ctx.fillRect(238, 0, 6, 256);
  } else {
    // Intersection zebra hints
    ctx.fillStyle = 'rgba(241, 245, 249, 0.6)';
    for (let i = 28; i < 228; i += 32) {
      ctx.fillRect(i, 12, 16, 26);
      ctx.fillRect(i, 218, 16, 26);
      ctx.fillRect(12, i, 26, 16);
      ctx.fillRect(218, i, 26, 16);
    }
    // Yellow junction box hatching
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(58, 58, 140, 140);
  }

  return configureColorTex(c, maxAniso);
}

function makeSidewalk(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9aa3ae';
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 2200, 0.08);
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return configureColorTex(c, maxAniso);
}

function makeMarketTile(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c2b9a9';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#cbc1b1' : '#b7ad9c';
      ctx.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
    }
  }
  addNoise(ctx, 256, 256, 1500, 0.06);
  return configureColorTex(c, maxAniso);
}

function makeGrass(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#4e7d45';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(98, 148, 76, 0.35)' : 'rgba(42, 74, 38, 0.35)';
    ctx.fillRect(x, y, 2, 4);
  }
  return configureColorTex(c, maxAniso, true);
}

function makePermeable(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  // Dark porous drainage joints
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 256);
  // Light permeable concrete paver blocks
  const cols = 6;
  const rows = 8;
  const bw = 256 / cols;
  const bh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw / 2;
    for (let col = -1; col <= cols; col++) {
      const shade = 152 + Math.floor(Math.random() * 22);
      ctx.fillStyle = `rgb(${shade - 6}, ${shade + 4}, ${shade + 12})`;
      ctx.fillRect(col * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      // Micro pores inside block
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.fillRect(col * bw + offset + 8, r * bh + 9, 3, 3);
      ctx.fillRect(col * bw + offset + bw - 14, r * bh + bh - 12, 3, 3);
    }
  }
  // Subtle teal drainage indicator border
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.65)';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 250);
  return configureColorTex(c, maxAniso);
}

function makeWaterBump(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 8 + Math.random() * 28;
    const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(210,210,210,0.22)');
    g.addColorStop(0.6, 'rgba(70,70,70,0.18)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function makeBuildingFacade(
  baseColor: string,
  accentColor: string,
  rows: number,
  cols: number,
  litRatio: number,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  addNoise(ctx, 256, 256, 1200, 0.05);

  // Horizontal concrete slab ledges
  const padX = 20;
  const padY = 18;
  const cw = (256 - padX * 2) / cols;
  const ch = (256 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, padY + r * ch + ch - 4, 256, 4);
    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cw + 6;
      const wy = padY + r * ch + 6;
      const ww = cw - 12;
      const wh = ch - 14;
      const lit = Math.random() < litRatio;
      ctx.fillStyle = lit ? '#fde68a' : '#1e3a5f';
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx, wy, ww, wh);
      if (lit) {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.3)';
        ctx.fillRect(wx, wy + wh * 0.55, ww, wh * 0.45);
      }
    }
  }
  return configureColorTex(c, maxAniso);
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const asphaltX = makeAsphalt('x', maxAniso);
  const asphaltZ = makeAsphalt('z', maxAniso);
  const asphaltCross = makeAsphalt('cross', maxAniso);
  const sidewalk = makeSidewalk(maxAniso);
  const grass = makeGrass(maxAniso);
  const permeable = makePermeable(maxAniso);
  const waterBump = makeWaterBump(maxAniso);
  const marketTile = makeMarketTile(maxAniso);
  const buildingFacades = [
    makeBuildingFacade('#cfd8e3', '#94a3b8', 6, 4, 0.42, maxAniso),
    makeBuildingFacade('#d9cfc1', '#a89d8e', 5, 3, 0.38, maxAniso),
    makeBuildingFacade('#b8c7d4', '#64748b', 7, 4, 0.5, maxAniso),
    makeBuildingFacade('#e2d7d3', '#b8a39a', 4, 3, 0.35, maxAniso),
  ];

  return {
    asphaltX,
    asphaltZ,
    asphaltCross,
    sidewalk,
    grass,
    permeable,
    waterBump,
    buildingFacades,
    marketTile,
    dispose: () => {
      asphaltX.dispose();
      asphaltZ.dispose();
      asphaltCross.dispose();
      sidewalk.dispose();
      grass.dispose();
      permeable.dispose();
      waterBump.dispose();
      marketTile.dispose();
      buildingFacades.forEach((t) => t.dispose());
    },
  };
}
