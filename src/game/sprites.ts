import { BossKind, EnemyKind } from './types';

export type SpriteKey = 'hero' | 'slime' | 'imp' | 'yeti' | 'thug' | 'knight';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  aspect: number;
}

const SPRITE_URLS: Record<SpriteKey, string> = {
  hero: '/src/assets/images/hero_craig_unicorn_1798709389578.jpg',
  slime: '/src/assets/images/enemy_forest_wolf_1798709389739.jpg',
  imp: '/src/assets/images/enemy_lava_hound_1798709390270.jpg',
  yeti: '/src/assets/images/enemy_arctic_bear_1798709389316.jpg',
  thug: '/src/assets/images/enemy_market_merc_1798709389922.jpg',
  knight: '/src/assets/images/boss_shadow_warden_1798709390431.jpg',
};

const BOSS_UNICORN_URLS: Record<BossKind, string> = {
  obsidian: '/src/assets/images/boss_unicorn_obsidian_1798713765156.jpg',
  crimson: '/src/assets/images/boss_unicorn_crimson_1798713767543.jpg',
  glacial: '/src/assets/images/boss_unicorn_glacial_1798713766577.jpg',
  golden: '/src/assets/images/boss_unicorn_golden_1798713766850.jpg',
  emerald: '/src/assets/images/boss_unicorn_emerald_1798713768622.jpg',
};

const CHEST_URL = '/src/assets/images/prop_treasure_chest_1798713766649.jpg';

const cache = new Map<string, ProcessedSprite>();
const loadingUrls = new Set<string>();

/**
 * Keys out a flat studio green screen (#00FF00) with VFX green despill on
 * boundary pixels and crops tightly to the opaque foreground bounding box so
 * hooves, boots, and chests sit directly on ground surfaces.
 */
function keyGreenScreenAndCrop(img: HTMLImageElement): ProcessedSprite | null {
  if (typeof document === 'undefined') return null;

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) return null;

  const targetH = Math.min(240, srcH);
  const targetW = Math.max(1, Math.round((srcW / srcH) * targetH));

  const work = document.createElement('canvas');
  work.width = targetW;
  work.height = targetH;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return null;

  wctx.imageSmoothingEnabled = true;
  wctx.drawImage(img, 0, 0, targetW, targetH);

  const imgData = wctx.getImageData(0, 0, targetW, targetH);
  const d = imgData.data;

  let minX = targetW;
  let minY = targetH;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < targetH; y++) {
    for (let x = 0; x < targetW; x++) {
      const idx = (y * targetW + x) * 4;
      const r = d[idx];
      let g = d[idx + 1];
      const b = d[idx + 2];

      const maxRB = Math.max(r, b);
      const minRB = Math.min(r, b);
      const excess = g - maxRB;
      const sat = g > 0 ? (g - minRB) / g : 0;

      if (excess > 28 && g > maxRB * 1.18 && sat > 0.24) {
        const strength = Math.min(1, (excess - 28) / 34);
        const alpha = Math.round(255 * (1 - strength));
        d[idx + 3] = alpha;
        if (alpha > 0) {
          g = Math.round(maxRB * 0.94 + minRB * 0.06);
          d[idx + 1] = g;
        }
      } else if (excess > 6 && g > maxRB * 1.05) {
        d[idx + 1] = Math.round(maxRB + (excess - 6) * 0.22);
      }

      if (d[idx + 3] > 26) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  if (maxX <= minX || maxY <= minY) {
    return { canvas: work, width: targetW, height: targetH, aspect: targetW / targetH };
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = cropW;
  out.height = cropH;
  const octx = out.getContext('2d');
  if (!octx) return null;

  octx.drawImage(work, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
  work.width = 0;
  work.height = 0;

  return {
    canvas: out,
    width: cropW,
    height: cropH,
    aspect: cropW / cropH,
  };
}

function ensureSpriteUrl(url: string): ProcessedSprite | null {
  const existing = cache.get(url);
  if (existing) return existing;
  if (typeof Image === 'undefined' || loadingUrls.has(url)) return null;

  loadingUrls.add(url);
  const img = new Image();
  img.onload = () => {
    loadingUrls.delete(url);
    const processed = keyGreenScreenAndCrop(img);
    if (processed) {
      cache.set(url, processed);
    }
  };
  img.onerror = () => {
    loadingUrls.delete(url);
  };
  img.src = url;
  return null;
}

/**
 * Loads only the hero sprite, chest prop, active enemy kinds, and the stage's
 * rival unicorn boss on demand so mobile memory stays minimal.
 */
export function preloadStageSprites(enemyKinds: EnemyKind[], bossKind: BossKind): void {
  ensureSpriteUrl(SPRITE_URLS.hero);
  ensureSpriteUrl(CHEST_URL);
  ensureSpriteUrl(BOSS_UNICORN_URLS[bossKind]);
  const uniqueKinds = new Set(enemyKinds);
  uniqueKinds.forEach((k) => {
    ensureSpriteUrl(SPRITE_URLS[k]);
  });
}

export function getHeroSprite(): ProcessedSprite | null {
  return ensureSpriteUrl(SPRITE_URLS.hero);
}

export function getEnemySprite(kind: EnemyKind): ProcessedSprite | null {
  return ensureSpriteUrl(SPRITE_URLS[kind]);
}

export function getBossSprite(kind: BossKind): ProcessedSprite | null {
  return ensureSpriteUrl(BOSS_UNICORN_URLS[kind]);
}

export function getChestSprite(): ProcessedSprite | null {
  return ensureSpriteUrl(CHEST_URL);
}
