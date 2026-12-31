export type GameStatus =
  | 'TITLE'
  | 'PLAYING'
  | 'PAUSED'
  | 'DIALOGUE'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type FxQuality = 'high' | 'low';

export interface VerletNode {
  x: number;
  y: number;
  px: number;
  py: number;
  len: number;
}

export interface GapDef {
  x: number;
  w: number;
}

export interface GroundSpan {
  x: number;
  y: number;
  w: number;
  h?: number;
}

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  ice?: boolean;
  moving?: {
    dx: number;
    dy: number;
    speed: number;
    phase: number;
  };
  baseX?: number;
  baseY?: number;
}

export type EnemyKind = 'slime' | 'imp' | 'yeti' | 'thug' | 'knight';

export type BossKind = 'obsidian' | 'crimson' | 'glacial' | 'golden' | 'emerald';

export interface EnemyDef {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  kind: EnemyKind;
  speed: number;
  hp: number;
  shooter?: boolean;
}

export type PowerupKind = 'fruit' | 'rush' | 'heart' | 'kidney';

export interface PowerupDef {
  x: number;
  y: number;
  kind: PowerupKind;
}

export type ChestLoot = 'heart' | 'rush' | 'overcharge' | 'treasure';

export interface ChestDef {
  id: number;
  x: number;
  y: number;
  loot: ChestLoot;
}

export interface ChestState extends ChestDef {
  w: number;
  h: number;
  opened: boolean;
  openAnim: number;
}

export interface BossSpawnDef {
  x: number;
  y: number;
  minX: number;
  maxX: number;
  name: string;
  title: string;
  kind: BossKind;
  hp: number;
  speed: number;
}

export interface BiomeConfig {
  id: number;
  biomeId: 1 | 2 | 3 | 4 | 5;
  name: string;
  subtitle: string;
  ww: number;
  wh: number;
  startX: number;
  startY: number;
  gaps: GapDef[];
  groundSpans: GroundSpan[];
  platforms: PlatformDef[];
  enemies: EnemyDef[];
  powerups: PowerupDef[];
  chests: ChestDef[];
  boss: BossSpawnDef;
  skyTop: string;
  skyBot: string;
  farColor: string;
  midColor: string;
  top: string;
  dirt: string;
  lv?: string;
  hazardColor: string;
  hazardName: string;
  friction: number;
  ambient: string;
  colorGrade: string;
  backdropUrl: string;
  reverb: {
    decay: number;
    preDelayMs: number;
    wet: number;
  };
  introDialogue: DialogueLine[];
  bossDialogue?: DialogueLine[];
}

export interface DialogueLine {
  speaker: string;
  text: string;
  portrait: 'craig' | 'unicorn' | 'vendor' | 'boss';
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  jumpsLeft: number;
  hp: number;
  maxHp: number;
  invuln: number;
  rush: number;
  rushEnergy: number;
  maxRushEnergy: number;
  overcharge: number;
  throwCd: number;
  throwAnim: number;
  landSquash: number;
  stridePhase: number;
  prevLeftPlanted: boolean;
  prevRightPlanted: boolean;
  headband: VerletNode[];
  uniMane: VerletNode[];
  uniTail: VerletNode[];
}

export interface EnemyState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  minX: number;
  maxX: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  shootCd: number;
  shooter: boolean;
  hitFlash: number;
  animPhase: number;
  alive: boolean;
}

export interface BossState {
  active: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  kind: BossKind;
  name: string;
  title: string;
  phaseTimer: number;
  action: 'patrol' | 'charge' | 'leap' | 'cast';
  hitFlash: number;
  alive: boolean;
  cape: VerletNode[];
}

export interface PowerupState {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PowerupKind;
  taken: boolean;
  bobPhase: number;
}

export interface ProjectileState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  fromPlayer: boolean;
  damage?: number;
  life: number;
  kind: 'hornBlast' | 'orb';
  tint?: string;
}

export interface GlitterStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  alpha: number;
  glow?: boolean;
  gravity?: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export interface HudSnapshot {
  status: GameStatus;
  level: number;
  totalLevels: number;
  levelName: string;
  levelSubtitle: string;
  hp: number;
  maxHp: number;
  score: number;
  rushEnergy: number;
  maxRushEnergy: number;
  rushing: boolean;
  overchargeSec: number;
  chestsOpened: number;
  chestsTotal: number;
  progressPct: number;
  bossHp: number | null;
  bossMaxHp: number | null;
  bossName: string | null;
  bossTitle: string | null;
  dialogue: DialogueLine | null;
  musicOn: boolean;
  fxQuality: FxQuality;
}
