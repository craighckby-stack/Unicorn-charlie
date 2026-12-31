import { getLevelConfig } from './levels';

export interface BiomeTexturePack {
  dirtPattern: CanvasPattern | null;
  topPattern: CanvasPattern | null;
  tile: HTMLCanvasElement;
  topTile: HTMLCanvasElement;
}

export const hash2 = (x: number, y: number, s = 0): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

export function tileNoise(x: number, y: number, p: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = (n: number) => ((n % p) + p) % p;
  const a = hash2(w(xi), w(yi), seed);
  const b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed);
  const d = hash2(w(xi + 1), w(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function worleyCrack(x: number, y: number, cells: number, seed: number): number {
  const gx = Math.floor(x);
  const gy = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = (((gx + dx) % cells) + cells) % cells;
      const cy = (((gy + dy) % cells) + cells) % cells;
      const px = gx + dx + hash2(cx, cy, seed);
      const py = gy + dy + hash2(cx, cy, seed + 17);
      const d = Math.hypot(x - px, y - py);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return Math.max(0, 1 - (f2 - f1) * 4.5);
}

const hexToRgb = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

/**
 * Generates seamless 128x128 directional normal-lit biome terrain textures
 * from a heightfield (fBm + Worley cracks + masonry relief) once per stage load.
 */
export function buildBiomeTextures(n: number, ctx: CanvasRenderingContext2D): BiomeTexturePack {
  const sz = 128;
  const heightMap = new Float32Array(sz * sz);
  const crackMap = new Float32Array(sz * sz);
  const L = getLevelConfig(n);
  const bId = L.biomeId;

  // 1. Synthesize continuous heightfield + fracture map
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const fbm =
        tileNoise(x / 16, y / 16, 8, n) * 0.52 +
        tileNoise(x / 8, y / 8, 16, n + 3) * 0.28 +
        tileNoise(x / 4, y / 4, 32, n + 7) * 0.14 +
        tileNoise(x / 2, y / 2, 64, n + 13) * 0.06;

      const crack = worleyCrack(x / 32, y / 32, 4, n + 11);

      let masonry = 0;
      if (bId === 4 || bId === 5) {
        const brickH = 16;
        const brickW = 32;
        const row = Math.floor(y / brickH);
        const bx = (x + (row % 2) * (brickW / 2)) % brickW;
        const by = y % brickH;
        const mortar = bx < 2 || by < 2 ? 0.55 : 0;
        const bevel = bx === 2 || by === 2 ? 0.14 : 0;
        masonry = -mortar + bevel;
      }

      const strata = Math.sin(y * 0.19 + fbm * 3.0) * 0.09;
      const idx = y * sz + x;
      crackMap[idx] = crack;
      heightMap[idx] = fbm * 0.78 + strata - crack * 0.45 + masonry;
    }
  }

  // 2. Compute directional normal lighting (light from top-left: [-0.55, -0.78, 0.3])
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const g = c.getContext('2d')!;
  const img = g.createImageData(sz, sz);
  const d = img.data;
  const [br, bg, bb] = hexToRgb(L.dirt);
  const [lr, lg, lb] = hexToRgb(L.lv || L.top);
  const [tr, tg, tb] = hexToRgb(L.top);

  const lx = -0.58;
  const ly = -0.76;
  const lz = 0.28;

  for (let y = 0; y < sz; y++) {
    const ym = (y - 1 + sz) % sz;
    const yp = (y + 1) % sz;
    for (let x = 0; x < sz; x++) {
      const xm = (x - 1 + sz) % sz;
      const xp = (x + 1) % sz;
      const idx = y * sz + x;

      const hx = (heightMap[y * sz + xp] - heightMap[y * sz + xm]) * 3.2;
      const hy = (heightMap[yp * sz + x] - heightMap[ym * sz + x]) * 3.2;
      const nx = -hx;
      const ny = -hy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const ndotl = Math.max(0.12, (nx * lx + ny * ly + nz * lz) * invLen);

      const crack = crackMap[idx];
      const hVal = heightMap[idx];
      const ao = 1 - crack * 0.58;
      const spec = Math.pow(Math.max(0, ndotl), 8) * (bId === 3 ? 0.45 : 0.16);
      const shade = (0.48 + ndotl * 0.72 + hVal * 0.22) * ao;

      // Biome micro-accents: magma veins (2), frost crystals (3), damp moss (4)
      const magmaGlow = bId === 2 && crack > 0.68 ? (crack - 0.68) * 3.8 : 0;
      const frostGlint = bId === 3 && hVal > 0.58 ? (hVal - 0.58) * 1.3 : 0;
      const mossTint = bId === 4 && crack > 0.62 ? (crack - 0.62) * 1.5 : 0;

      const i = idx * 4;
      d[i] = Math.min(255, br * shade + 240 * spec + lr * magmaGlow + 185 * frostGlint + lr * mossTint * 0.25);
      d[i + 1] = Math.min(255, bg * shade + 240 * spec + lg * magmaGlow * 0.62 + 230 * frostGlint + lg * mossTint * 0.5);
      d[i + 2] = Math.min(255, bb * shade + 255 * spec + lb * magmaGlow * 0.2 + 255 * frostGlint + lb * mossTint * 0.15);
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // 3. Top crust strip (organic turf, ember crust, translucent ice, damp stone, carved keep)
  const tc = document.createElement('canvas');
  tc.width = sz;
  tc.height = 16;
  const tgCtx = tc.getContext('2d')!;
  const tImg = tgCtx.createImageData(sz, 16);
  const td = tImg.data;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < sz; x++) {
      const fbm =
        tileNoise(x / 8, y / 8, 16, n + 21) * 0.6 +
        tileNoise(x / 4, y / 4, 32, n + 29) * 0.4;
      const crack = worleyCrack(x / 16, y / 16, 8, n + 37);
      const rim = y < 3 ? 1.32 - y * 0.08 : 1.0 - (y / 16) * 0.34;
      const shade = (0.68 + fbm * 0.52) * rim * (1 - crack * 0.32);
      const i = (y * sz + x) * 4;
      const ember = bId === 2 && crack > 0.75 && y > 3 ? (crack - 0.75) * 2.8 : 0;
      const sheen = bId === 3 && y < 5 ? (5 - y) * 0.09 : 0;
      td[i] = Math.min(255, tr * shade + lr * ember + 220 * sheen);
      td[i + 1] = Math.min(255, tg * shade + lg * ember * 0.6 + 242 * sheen);
      td[i + 2] = Math.min(255, tb * shade + lb * ember * 0.2 + 255 * sheen);
      td[i + 3] = 255;
    }
  }
  tgCtx.putImageData(tImg, 0, 0);

  return {
    dirtPattern: ctx.createPattern(c, 'repeat'),
    topPattern: ctx.createPattern(tc, 'repeat'),
    tile: c,
    topTile: tc,
  };
}
