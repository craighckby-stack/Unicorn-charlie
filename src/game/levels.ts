import {
  BiomeConfig,
  BossKind,
  BossSpawnDef,
  ChestDef,
  ChestLoot,
  EnemyDef,
  EnemyKind,
  GapDef,
  GroundSpan,
  PlatformDef,
  PowerupDef,
  PowerupKind,
} from './types';

export const W = 480;
export const H = 270;
export const GR = 0.46;
export const GY = 222;
export const JUMP_VY = -8.8;
export const DOUBLE_JUMP_VY = -8.0;
export const RUN_VX = 2.95;
export const RUSH_VX = 7.6;
export const RUSH_FRAMES = 28;
export const TOTAL_LEVELS = 666;

interface BiomeTemplate {
  biomeId: 1 | 2 | 3 | 4 | 5;
  baseName: string;
  skyTop: string;
  skyBot: string;
  farColor: string;
  midColor: string;
  top: string;
  dirt: string;
  lv: string;
  hazardColor: string;
  hazardName: string;
  friction: number;
  ambient: string;
  backdropUrl: string;
  reverb: { decay: number; preDelayMs: number; wet: number };
  enemyPool: EnemyKind[];
  bossPool: BossKind[];
}

const BIOME_TEMPLATES: BiomeTemplate[] = [
  {
    biomeId: 1,
    baseName: 'Green Valley',
    skyTop: '#2D608C',
    skyBot: '#9AD4C8',
    farColor: '#2E5B53',
    midColor: '#244A39',
    top: '#479938',
    dirt: '#5C3C24',
    lv: '#E83000',
    hazardColor: '#B91C1C',
    hazardName: 'Briar Ravine',
    friction: 0.24,
    ambient: 'rgba(220,235,255,0.08)',
    backdropUrl: '/src/assets/images/biome_green_valley_1798706960628.jpg',
    reverb: { decay: 0.35, preDelayMs: 6, wet: 0.12 },
    enemyPool: ['slime', 'thug', 'yeti'],
    bossPool: ['emerald', 'golden', 'obsidian'],
  },
  {
    biomeId: 2,
    baseName: 'Volcanic Caves',
    skyTop: '#1A0A0E',
    skyBot: '#4E1C14',
    farColor: '#2B1114',
    midColor: '#3B181A',
    top: '#4F2D27',
    dirt: '#2C1D1E',
    lv: '#FF5A14',
    hazardColor: '#FF5A14',
    hazardName: 'Molten Magma',
    friction: 0.24,
    ambient: 'rgba(50,18,22,0.52)',
    backdropUrl: '/src/assets/images/biome_volcanic_caves_1798706960521.jpg',
    reverb: { decay: 1.4, preDelayMs: 22, wet: 0.36 },
    enemyPool: ['imp', 'slime', 'knight'],
    bossPool: ['crimson', 'obsidian', 'golden'],
  },
  {
    biomeId: 3,
    baseName: 'Frostbite Tundra',
    skyTop: '#243C5E',
    skyBot: '#8FB2CE',
    farColor: '#365173',
    midColor: '#4A688A',
    top: '#CBE8FA',
    dirt: '#4B6380',
    lv: '#1A3A7A',
    hazardColor: '#1A3A7A',
    hazardName: 'Freezing Abyss',
    friction: 0.08,
    ambient: 'rgba(25,45,80,0.28)',
    backdropUrl: '/src/assets/images/biome_frostbite_tundra_1798706960450.jpg',
    reverb: { decay: 0.6, preDelayMs: 10, wet: 0.18 },
    enemyPool: ['yeti', 'slime', 'knight'],
    bossPool: ['glacial', 'obsidian', 'golden'],
  },
  {
    biomeId: 4,
    baseName: 'Kidney Black Market',
    skyTop: '#160B1E',
    skyBot: '#3A1D42',
    farColor: '#23132B',
    midColor: '#2E2233',
    top: '#4F6138',
    dirt: '#2E2B39',
    lv: '#58C020',
    hazardColor: '#58C020',
    hazardName: 'Toxic Sludge',
    friction: 0.22,
    ambient: 'rgba(40,12,48,0.48)',
    backdropUrl: '/src/assets/images/biome_black_market_1798706961057.jpg',
    reverb: { decay: 0.85, preDelayMs: 14, wet: 0.26 },
    enemyPool: ['thug', 'imp', 'knight'],
    bossPool: ['emerald', 'golden', 'crimson'],
  },
  {
    biomeId: 5,
    baseName: 'The Dark Keep',
    skyTop: '#070917',
    skyBot: '#181E3E',
    farColor: '#11152B',
    midColor: '#1B203D',
    top: '#5A5F78',
    dirt: '#26293B',
    lv: '#2A1A5A',
    hazardColor: '#2A1A5A',
    hazardName: 'Abyssal Void',
    friction: 0.24,
    ambient: 'rgba(10,12,32,0.68)',
    backdropUrl: '/src/assets/images/biome_dark_keep_1798706961314.jpg',
    reverb: { decay: 2.2, preDelayMs: 42, wet: 0.44 },
    enemyPool: ['knight', 'imp', 'thug', 'yeti'],
    bossPool: ['obsidian', 'crimson', 'glacial', 'emerald', 'golden'],
  },
];

const REGION_ADJECTIVES = [
  'Sunlit', 'Shattered', 'Sunken', 'Crimson', 'Ashen', 'Gilded', 'Hollow', 'Frostbound',
  'Whispering', 'Ironclad', 'Misty', 'Verdant', 'Cinder', 'Moonlit', 'Stormy', 'Blighted',
  'Ancient', 'Obsidian', 'Wild', 'Highland', 'Deep', 'Forsaken', 'Twilight', 'Raging',
  'Cracked', 'Ember', 'Silver', 'Wicked', 'Silent', 'Dread', 'Velvet', 'Scarlet',
  'Crystal', 'Thorny', 'Shadowed', 'Golden', 'Brutal',
];

const REGION_LANDMARKS = [
  'Foothills', 'Crossing', 'Crypts', 'Ridge', 'Gorge', 'Bastion', 'Outpost', 'Hollow',
  'Spire', 'Tunnels', 'Sanctum', 'Alleyway', 'Vaults', 'Plateau', 'Chasm', 'Pass',
  'Terrace', 'Catacombs', 'Bridge', 'Ramparts', 'Overlook', 'Labyrinth', 'Watch',
];

const BOSS_FIRST_NAMES: Record<BossKind, string[]> = {
  obsidian: ['Obsidian Mare', 'Nighthoof', 'Vespera', 'Umbriel', 'Shadowhorn', 'Malakor'],
  crimson: ['Cinderhorn', 'Pyremane', 'Blazeheart', 'Ignis Fang', 'Scarlet Stallion', 'Vulcanis'],
  glacial: ['Rimefang', 'Glacier Crest', 'Borealis', 'Frosthoof', 'Hailhorn', 'Shiverwind'],
  golden: ['Aurelius', 'Sovereign Mane', 'Solstice Horn', 'Gilded Fury', 'Crownbreaker', 'Helios'],
  emerald: ['Venomcrest', 'Ironbarding', 'Blighthorn', 'Thornhoof', 'Vipermane', 'Dreadsteed'],
};

const BOSS_TITLES = [
  'Horned Duelist',
  'Vault Warden',
  'Skyline Charger',
  'Pit Sovereign',
  'Sanctum Challenger',
  'Wild Alpha',
  'Bastion Breaker',
  'Eclipse Herald',
];

const COLOR_GRADES = [
  'rgba(255, 225, 185, 0.04)',
  'rgba(180, 215, 255, 0.07)',
  'rgba(255, 145, 95, 0.08)',
  'rgba(165, 240, 195, 0.06)',
  'rgba(195, 165, 255, 0.08)',
  'rgba(245, 190, 110, 0.06)',
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shiftHex(hex: string, dr: number, dg: number, db: number): string {
  const clamp = (v: number) => Math.max(10, Math.min(245, Math.round(v)));
  const r = clamp(parseInt(hex.slice(1, 3), 16) + dr);
  const g = clamp(parseInt(hex.slice(3, 5), 16) + dg);
  const b = clamp(parseInt(hex.slice(5, 7), 16) + db);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const levelCache = new Map<number, BiomeConfig>();

/**
 * Generates any of the 666 completely unique, multi-directional stages
 * deterministically by level number (1..666), featuring West/East/Sky/Underground
 * routes, treasure chests, mixed patrols, and a rival Unicorn Boss.
 */
export function getLevelConfig(rawId: number): BiomeConfig {
  const id = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(rawId)));
  const cached = levelCache.get(id);
  if (cached) return cached;

  const rng = mulberry32(id * 2654435761 ^ 0xa5a55a5a);
  const rInt = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
  const pick = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  // Stages 1-5 follow core biome sequence; 6-666 vary deterministically across all 5 backdrops
  const biomeIndex =
    id <= 5 ? id - 1 : ((id - 1 + Math.floor((id - 1) / 5) * 2 + rInt(0, 1)) % 5);
  const tpl = BIOME_TEMPLATES[biomeIndex];

  const diff = Math.min(1, (id - 1) / 220); // 0 -> 1 difficulty curve across 666 stages
  const ww = 2700 + rInt(0, 5) * 140; // 2700..3400px wide
  const wh = 440; // 440px tall world (sky high at y=40..170, main GY=222, underground y=335..400)

  // Spawn near a multi-directional crossroads hub so West (Left), East (Right), Up, Down are all live options!
  const startX = 620 + rInt(0, 160);
  const startY = GY - 34;

  // Choose Boss Arena location (East Sanctum, High Sky Citadel, or Deep Underground Vault)
  const arenaMode = id === 1 ? 0 : (id + rInt(0, 2)) % 3; // 0: East, 1: High Sky, 2: Deep Underground

  // Carve multi-directional ground spans & vertical shafts on main deck (GY)
  const gaps: GapDef[] = [];
  const groundSpans: GroundSpan[] = [];
  const platforms: PlatformDef[] = [];
  const chests: ChestDef[] = [];
  const enemies: EnemyDef[] = [];
  const powerups: PowerupDef[] = [];

  // Main deck gaps (open shafts leading down into underground tunnels or magma/void pits)
  const shaftCount = 3 + rInt(0, 2);
  let cursor = 40;
  const mainGapCenters: number[] = [];

  // West wing shaft (~x=260..390)
  const westGapX = 250 + rInt(0, 40);
  const westGapW = 105 + rInt(0, 25);
  gaps.push({ x: westGapX, w: westGapW });
  mainGapCenters.push(westGapX + westGapW * 0.5);
  groundSpans.push({ x: 0, y: GY, w: westGapX });
  cursor = westGapX + westGapW;

  // Safe hub around startX
  const eastStart = startX + 180;
  const stepSpan = Math.floor((ww - 520 - eastStart) / shaftCount);
  for (let s = 0; s < shaftCount; s++) {
    const gx = eastStart + s * stepSpan + rInt(30, Math.max(45, stepSpan - 160));
    const gw = 110 + rInt(0, 35);
    if (gx > cursor + 90 && gx + gw < ww - 420) {
      groundSpans.push({ x: cursor, y: GY, w: gx - cursor });
      gaps.push({ x: gx, w: gw });
      mainGapCenters.push(gx + gw * 0.5);
      cursor = gx + gw;
    }
  }
  groundSpans.push({ x: cursor, y: GY, w: ww - cursor });

  // Subterranean Lower Crypt Floors (y = 356..388) beneath main shafts so going DOWN yields rich vaults!
  const underY = 368;
  // West underground vault under westGapX (spanning x: 110 .. startX + 60)
  groundSpans.push({ x: 110, y: underY, w: startX - 40 });
  // Climb-back staircases out of West underground vault on both ends
  platforms.push({ x: westGapX - 18, y: 318, w: 68, h: 14 });
  platforms.push({ x: westGapX + 28, y: 270, w: 72, h: 14 });
  platforms.push({ x: 130, y: 316, w: 74, h: 14, moving: { dx: 0, dy: -22, speed: 0.03, phase: rng() * 6 } });

  // East underground vaults under east shafts
  for (let i = 1; i < mainGapCenters.length; i++) {
    const cx = mainGapCenters[i];
    const vaultW = 340 + rInt(0, 120);
    const vx = Math.max(startX + 120, cx - vaultW * 0.5);
    const clampedW = Math.min(vaultW, ww - 440 - vx);
    if (clampedW > 200) {
      groundSpans.push({ x: vx, y: underY, w: clampedW });
      // Stepped climb-out platforms inside & around shaft so player can NEVER get trapped underground
      platforms.push({ x: cx - 54, y: 318, w: 72, h: 14 });
      platforms.push({ x: cx + 10, y: 272, w: 76, h: 14 });
      platforms.push({
        x: vx + 26,
        y: 312,
        w: 68,
        h: 14,
        moving: i % 2 === 0 ? { dx: 36, dy: 0, speed: 0.028, phase: rng() * 6 } : undefined,
      });
    }
  }

  // High Sky Canopy / Upper Battlement Routes (y = 82..172) spanning Left & Right
  // West Upper Balcony
  platforms.push({ x: 46, y: 174, w: 112, h: 14, ice: tpl.biomeId === 3 });
  platforms.push({ x: 185, y: 134, w: 118, h: 14, ice: tpl.biomeId === 3 });
  platforms.push({ x: 345, y: 100, w: 124, h: 14, ice: tpl.biomeId === 3 });
  platforms.push({ x: 500, y: 162, w: 112, h: 14, ice: tpl.biomeId === 3 });

  // East & Mid-Sky Elevated Platforms (multi-tier branching paths)
  let px = startX + 120;
  while (px < ww - 520) {
    const tierY = 148 + rInt(-18, 26);
    const pw = 88 + rInt(0, 34);
    const isMoving = rng() < 0.25 + diff * 0.2;
    platforms.push({
      x: px,
      y: tierY,
      w: pw,
      h: 14,
      ice: tpl.biomeId === 3,
      moving: isMoving
        ? {
            dx: rInt(0, 1) ? 38 : 0,
            dy: rInt(0, 1) ? 18 : 0,
            speed: 0.025 + diff * 0.02,
            phase: rng() * 6.28,
          }
        : undefined,
    });

    // High sky bridge above mid-tier platforms (~48% chance)
    if (rng() < 0.52) {
      const highY = 82 + rInt(0, 22);
      platforms.push({
        x: px + rInt(-20, 40),
        y: highY,
        w: 92 + rInt(0, 32),
        h: 14,
        ice: tpl.biomeId === 3,
      });
    }
    px += 190 + rInt(10, 65);
  }

  // Place Rival Unicorn Boss Arena based on arenaMode (East Sanctum, Sky Citadel, or Deep Vault)
  const bossKind =
    id === 666
      ? 'obsidian'
      : tpl.bossPool[(id + rInt(0, tpl.bossPool.length - 1)) % tpl.bossPool.length];
  const bossNames = BOSS_FIRST_NAMES[bossKind];
  const bossName =
    id === 666
      ? 'Malakor, 666th Sovereign'
      : `${bossNames[(id + rInt(0, 5)) % bossNames.length]} #${id}`;
  const bossTitle =
    id === 666
      ? 'Supreme Obsidian Unicorn'
      : `${BOSS_TITLES[(id * 3) % BOSS_TITLES.length]} · ${tpl.baseName}`;

  let bossDef: BossSpawnDef;
  const bossHp = 12 + Math.min(34, Math.floor(id / 12)) + (id % 10 === 0 ? 6 : 0) + (id === 666 ? 18 : 0);
  const bossSpeed = 1.65 + diff * 1.45;

  if (arenaMode === 1) {
    // High Sky Citadel Arena above east-mid map
    const ax = Math.round(ww * 0.66);
    const ay = 114;
    const aw = 420;
    groundSpans.push({ x: ax, y: ay, w: aw });
    // Approach stairs up to Sky Citadel
    platforms.push({ x: ax - 105, y: 168, w: 92, h: 14 });
    platforms.push({ x: ax + aw + 18, y: 168, w: 92, h: 14 });
    bossDef = {
      x: ax + aw - 120,
      y: ay - 52,
      minX: ax + 18,
      maxX: ax + aw - 64,
      name: bossName,
      title: bossTitle,
      kind: bossKind,
      hp: bossHp,
      speed: bossSpeed,
    };
  } else if (arenaMode === 2) {
    // Deep Subterranean Boss Vault
    const ax = Math.round(ww * 0.62);
    const ay = underY;
    const aw = 430;
    groundSpans.push({ x: ax, y: ay, w: aw });
    // Ensure a drop shaft leads down right above the Deep Vault
    const shaftX = ax + 70;
    for (let i = groundSpans.length - 1; i >= 0; i--) {
      const gs = groundSpans[i];
      if (gs.y === GY && shaftX > gs.x + 40 && shaftX + 120 < gs.x + gs.w - 40) {
        const rightW = gs.x + gs.w - (shaftX + 120);
        gs.w = shaftX - gs.x;
        groundSpans.push({ x: shaftX + 120, y: GY, w: rightW });
        gaps.push({ x: shaftX, w: 120 });
        break;
      }
    }
    platforms.push({ x: shaftX + 12, y: 306, w: 86, h: 14 });
    platforms.push({ x: shaftX + 18, y: 262, w: 82, h: 14 });
    bossDef = {
      x: ax + aw - 120,
      y: ay - 52,
      minX: ax + 18,
      maxX: ax + aw - 64,
      name: bossName,
      title: bossTitle,
      kind: bossKind,
      hp: bossHp,
      speed: bossSpeed,
    };
  } else {
    // Classic Far East Sanctum Arena
    const arenaMin = ww - 440;
    const arenaMax = ww - 68;
    bossDef = {
      x: ww - 165,
      y: GY - 52,
      minX: arenaMin,
      maxX: arenaMax,
      name: bossName,
      title: bossTitle,
      kind: bossKind,
      hp: bossHp,
      speed: bossSpeed,
    };
  }

  // Spawn 6..11 Treasure Chests across ALL 4 directions (West, Sky, Underground, East)
  const chestCount = 6 + Math.min(5, Math.floor(id / 80)) + (id % 2);
  const loots: ChestLoot[] = ['overcharge', 'heart', 'rush', 'treasure'];
  const candidateChestSpots: { x: number; y: number }[] = [
    { x: 76, y: 174 }, // West upper balcony
    { x: 382, y: 100 }, // West sky spire
    { x: 180, y: underY }, // West underground vault
    { x: startX - 180, y: GY }, // West road alcove
  ];

  // Add sky, underground, and east platform spots
  for (let i = 0; i < platforms.length; i++) {
    const pl = platforms[i];
    if (!pl.moving && pl.w >= 86 && Math.abs(pl.x - startX) > 130) {
      candidateChestSpots.push({ x: pl.x + pl.w * 0.5 - 14, y: pl.y });
    }
  }
  for (let i = 0; i < groundSpans.length; i++) {
    const gs = groundSpans[i];
    if (gs.y === underY && gs.w >= 160) {
      candidateChestSpots.push({ x: gs.x + gs.w * 0.5 - 14, y: underY });
    }
  }

  // Shuffle candidates deterministically and pick chestCount well-spaced spots
  for (let i = candidateChestSpots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidateChestSpots[i];
    candidateChestSpots[i] = candidateChestSpots[j];
    candidateChestSpots[j] = tmp;
  }

  let chestId = 1;
  for (let i = 0; i < candidateChestSpots.length && chests.length < chestCount; i++) {
    const sp = candidateChestSpots[i];
    const tooClose = chests.some((c) => Math.hypot(c.x - sp.x, c.y - sp.y) < 165);
    if (tooClose) continue;
    chests.push({
      id: chestId++,
      x: Math.round(sp.x),
      y: Math.round(sp.y - 22),
      loot: loots[(chestId + id) % loots.length],
    });
  }

  // Populate tougher enemies across West Wing, Sky Tiers, Underground Crypts, and East Route
  const enemyCount = 12 + Math.min(10, Math.floor(id / 35));
  const baseHp = 1 + Math.floor(diff * 2.5);
  const baseSpeed = 1.2 + diff * 1.15;

  for (let i = 0; i < groundSpans.length; i++) {
    const gs = groundSpans[i];
    if (gs.w < 140) continue;
    // Don't spawn regular enemy directly on top of player start
    const spanCount = Math.max(1, Math.floor(gs.w / 320));
    for (let k = 0; k < spanCount && enemies.length < enemyCount; k++) {
      const ex = gs.x + 50 + ((gs.w - 100) * (k + 0.5)) / spanCount;
      if (Math.abs(ex - startX) < 140 && Math.abs(gs.y - GY) < 30) continue;
      if (Math.abs(ex - bossDef.x) < 180 && Math.abs(gs.y - (bossDef.y + 52)) < 40) continue;
      const kind = pick(tpl.enemyPool);
      const hpBonus = kind === 'knight' ? 2 : kind === 'yeti' || kind === 'thug' ? 1 : 0;
      enemies.push({
        x: Math.round(ex),
        y: gs.y - 20,
        minX: Math.round(gs.x + 14),
        maxX: Math.round(gs.x + gs.w - 14),
        kind,
        speed: Number((baseSpeed * (0.9 + rng() * 0.4)).toFixed(2)),
        hp: baseHp + hpBonus,
        shooter: (kind === 'thug' || kind === 'knight') && (id >= 3 || rng() < 0.45 + diff * 0.4),
      });
    }
  }

  // Also place patrol guards on high sky platforms!
  for (let i = 0; i < platforms.length && enemies.length < enemyCount + 4; i++) {
    const pl = platforms[i];
    if (pl.moving || pl.w < 92 || rng() > 0.45) continue;
    const kind = pick(tpl.enemyPool);
    enemies.push({
      x: Math.round(pl.x + pl.w * 0.5),
      y: pl.y - 20,
      minX: Math.round(pl.x + 6),
      maxX: Math.round(pl.x + pl.w - 6),
      kind,
      speed: Number((baseSpeed * 0.85).toFixed(2)),
      hp: baseHp + (kind === 'knight' ? 1 : 0),
      shooter: kind === 'thug' || kind === 'knight',
    });
  }

  // Scattered pickups across sky & main routes
  const pKinds: PowerupKind[] = ['fruit', 'rush', 'heart', 'kidney'];
  for (let i = 0; i < 4; i++) {
    const pl = platforms[(i * 3 + id) % platforms.length];
    if (pl) {
      powerups.push({
        x: Math.round(pl.x + pl.w * 0.5 - 8),
        y: Math.round(pl.y - 26),
        kind: pKinds[(i + id) % pKinds.length],
      });
    }
  }

  const adj = REGION_ADJECTIVES[(id * 7 + biomeIndex * 3) % REGION_ADJECTIVES.length];
  const land = REGION_LANDMARKS[(id * 11 + biomeIndex * 5) % REGION_LANDMARKS.length];
  const dr = rInt(-14, 14);
  const dg = rInt(-14, 14);
  const db = rInt(-14, 14);

  const cfg: BiomeConfig = {
    id,
    biomeId: tpl.biomeId,
    name: `${tpl.baseName}`,
    subtitle: `${adj} ${land} · Guarded by ${bossName}`,
    ww,
    wh,
    startX,
    startY,
    gaps,
    groundSpans,
    platforms,
    enemies,
    powerups,
    chests,
    boss: bossDef,
    skyTop: tpl.skyTop,
    skyBot: tpl.skyBot,
    farColor: tpl.farColor,
    midColor: tpl.midColor,
    top: shiftHex(tpl.top, dr, dg, db),
    dirt: shiftHex(tpl.dirt, dr, dg, db),
    lv: tpl.lv,
    hazardColor: tpl.hazardColor,
    hazardName: tpl.hazardName,
    friction: tpl.friction,
    ambient: tpl.ambient,
    colorGrade: COLOR_GRADES[(id + biomeIndex) % COLOR_GRADES.length],
    backdropUrl: tpl.backdropUrl,
    reverb: tpl.reverb,
    introDialogue:
      id === 1
        ? [
            {
              speaker: 'Wonder Craig',
              text: 'Paths branch left, right, up into the ridges, and down into the vaults. Loot the chests and hunt down the rival unicorn!',
              portrait: 'craig',
            },
          ]
        : id === 666
          ? [
              {
                speaker: 'Malakor, 666th Sovereign',
                text: 'Six hundred and sixty-six realms end here, rider! Step into my sanctum if you dare face the Obsidian Horn!',
                portrait: 'boss',
              },
            ]
          : [
              {
                speaker: 'Starlight',
                text: `Stage ${id} awaits—${chests.length} chests hidden in every direction and ${bossName} guarding the sanctum!`,
                portrait: 'unicorn',
              },
            ],
    bossDialogue: [
      {
        speaker: bossName,
        text: `You ride well, Craig—but ${bossTitle} yields to no rival horn!`,
        portrait: 'boss',
      },
    ],
  };

  if (levelCache.size > 4) {
    const firstKey = levelCache.keys().next().value;
    if (firstKey !== undefined) levelCache.delete(firstKey);
  }
  levelCache.set(id, cfg);
  return cfg;
}

export const LV: BiomeConfig[] = [1, 2, 3, 4, 5].map((id) => getLevelConfig(id));
