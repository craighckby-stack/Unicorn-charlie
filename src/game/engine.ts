import {
  isMusicEnabled,
  playFootstep,
  resumeAudio,
  setBiomeAudio,
  sfxBossHit,
  sfxChestOpen,
  sfxDialogueBlip,
  sfxHitEnemy,
  sfxHornBlast,
  sfxJump,
  sfxLand,
  sfxPlayerHurt,
  sfxPowerup,
  sfxRushStart,
  sfxVictory,
  tickMusic,
  toggleMusic,
} from './audio';
import {
  DOUBLE_JUMP_VY,
  getLevelConfig,
  GR,
  GY,
  H,
  JUMP_VY,
  RUSH_FRAMES,
  RUSH_VX,
  RUN_VX,
  TOTAL_LEVELS,
  W,
} from './levels';
import { drawContactShadow, drawLighting, LightSourcePoint } from './lighting';
import {
  computeCraigFootTargets,
  drawBoss,
  drawChest,
  drawEnemy,
  drawMountedHero,
  getBossHornTip,
  getMountedHornTip,
  makeChain,
  stepChain,
} from './physicsAndRig';
import { preloadStageSprites } from './sprites';
import { BiomeTexturePack, buildBiomeTextures } from './textures';
import {
  AmbientMote,
  BossKind,
  BossState,
  ChestState,
  DialogueLine,
  EnemyState,
  FxQuality,
  GameStatus,
  GlitterStar,
  HudSnapshot,
  Particle,
  PlatformDef,
  PlayerState,
  PowerupState,
  ProjectileState,
} from './types';

export type VirtualKey = 'left' | 'right' | 'jump' | 'axe' | 'rush';

const STORAGE_BEST_LEVEL = 'unicorn_charlie_best_level';
const STORAGE_BEST_SCORE = 'unicorn_charlie_best_score';

const BOSS_PROJ_TINT: Record<BossKind, string> = {
  obsidian: 'rgba(168, 85, 247, 0.36)',
  crimson: 'rgba(249, 115, 22, 0.38)',
  glacial: 'rgba(56, 189, 248, 0.36)',
  golden: 'rgba(250, 204, 21, 0.36)',
  emerald: 'rgba(74, 222, 128, 0.34)',
};

export class WonderCraigEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private status: GameStatus = 'TITLE';
  private level = 1;
  private score = 0;
  private camX = 0;
  private camY = 0;
  private fc = 0;
  private fxQuality: FxQuality = 'high';
  private rafId = 0;
  private destroyed = false;
  private lastTime = 0;
  private accumulator = 0;
  private lastHudPush = 0;

  private biomeTex: BiomeTexturePack | null = null;
  private P!: PlayerState;
  private enemies: EnemyState[] = [];
  private pus: PowerupState[] = [];
  private chests: ChestState[] = [];
  private platforms: PlatformDef[] = [];
  private fb: ProjectileState[] = [];
  private stars: GlitterStar[] = [];
  private particles: Particle[] = [];
  private motes: AmbientMote[] = [];
  private boss!: BossState;
  private bossTriggered = false;

  private dialogueQueue: DialogueLine[] = [];
  private currentDialogue: DialogueLine | null = null;
  private dialogueTimer = 0;

  private keys: Record<VirtualKey, boolean> = {
    left: false,
    right: false,
    jump: false,
    axe: false,
    rush: false,
  };
  private jumpEdge = false;
  private axeEdge = false;
  private rushEdge = false;
  private screenShake = 0;
  private renderScale = 2;
  private lastHudKey = '';
  private activeBackdropBiome = 0;
  private backdropLoadSeq = 0;
  private activeBackdropStrip: HTMLCanvasElement | null = null;
  private activeBackdropImg: HTMLImageElement | null = null;
  private filmGrainCanvas: HTMLCanvasElement | null = null;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;

    const savedLevel = this.readSavedBestLevel();
    this.buildFilmGrain();
    this.resizeCanvas();
    this.initPlayer(true);
    this.loadLevel(savedLevel, false);
    this.status = 'TITLE';
    this.pushHud();

    this.bindInput();
    this.lastTime = 0;
    this.rafId = requestAnimationFrame(this.loop);
  }

  private readSavedBestLevel(): number {
    try {
      const raw = localStorage.getItem(STORAGE_BEST_LEVEL);
      const parsed = raw ? parseInt(raw, 10) : 1;
      if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= TOTAL_LEVELS) {
        return parsed;
      }
    } catch {
      // ignore storage failure
    }
    return 1;
  }

  private saveProgress(): void {
    try {
      const prevLvl = this.readSavedBestLevel();
      if (this.level > prevLvl) {
        localStorage.setItem(STORAGE_BEST_LEVEL, String(this.level));
      }
      const prevScore = parseInt(localStorage.getItem(STORAGE_BEST_SCORE) || '0', 10) || 0;
      if (this.score > prevScore) {
        localStorage.setItem(STORAGE_BEST_SCORE, String(this.score));
      }
    } catch {
      // ignore storage failure
    }
  }

  private releaseActiveBackdrop(): void {
    if (this.activeBackdropImg) {
      this.activeBackdropImg.onload = null;
      this.activeBackdropImg.onerror = null;
      this.activeBackdropImg = null;
    }
    if (this.activeBackdropStrip) {
      this.activeBackdropStrip.width = 0;
      this.activeBackdropStrip.height = 0;
      this.activeBackdropStrip = null;
    }
    this.activeBackdropBiome = 0;
  }

  private loadActiveBackdrop(biomeId: number, backdropUrl: string): void {
    if (this.activeBackdropBiome === biomeId && this.activeBackdropStrip) return;
    this.releaseActiveBackdrop();
    this.activeBackdropBiome = biomeId;
    const seq = ++this.backdropLoadSeq;

    const stripH = GY + 40;
    const scale = 1.5;
    const img = new Image();
    img.onload = () => {
      if (this.destroyed || seq !== this.backdropLoadSeq) return;
      const strip = document.createElement('canvas');
      strip.width = Math.round(W * 2 * scale);
      strip.height = Math.round(stripH * scale);
      const sctx = strip.getContext('2d');
      if (sctx) {
        sctx.imageSmoothingEnabled = true;
        sctx.drawImage(img, 0, 0, W * scale, stripH * scale);
        sctx.save();
        sctx.translate(W * 2 * scale, 0);
        sctx.scale(-1, 1);
        sctx.drawImage(img, 0, 0, W * scale, stripH * scale);
        sctx.restore();
        this.activeBackdropStrip = strip;
      }
      this.activeBackdropImg = null;
    };
    img.onerror = () => {
      if (seq === this.backdropLoadSeq) {
        this.activeBackdropImg = null;
      }
    };
    this.activeBackdropImg = img;
    img.src = backdropUrl;
  }

  private buildFilmGrain(): void {
    const gc = document.createElement('canvas');
    gc.width = 240;
    gc.height = 135;
    const gctx = gc.getContext('2d');
    if (!gctx) return;
    const img = gctx.createImageData(240, 135);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.floor(Math.random() * 255);
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = 8;
    }
    gctx.putImageData(img, 0, 0);
    this.filmGrainCanvas = gc;
  }

  public resizeCanvas(): void {
    const dpr = Math.min(1.25, window.devicePixelRatio || 1);
    this.renderScale = 2 * dpr;
    this.canvas.width = Math.round(W * this.renderScale);
    this.canvas.height = Math.round(H * this.renderScale);
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.releaseActiveBackdrop();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearAllKeys);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private clearAllKeys = (): void => {
    this.keys.left = false;
    this.keys.right = false;
    this.keys.jump = false;
    this.keys.axe = false;
    this.keys.rush = false;
    this.jumpEdge = false;
    this.axeEdge = false;
    this.rushEdge = false;
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAllKeys();
    } else {
      this.lastTime = 0;
      this.accumulator = 0;
    }
  };

  private initPlayer(fullReset: boolean): void {
    const startX = 640;
    const h = 34;
    const startY = GY - h;
    const prevHp = this.P ? this.P.hp : 5;
    const prevEnergy = this.P ? this.P.rushEnergy : 100;
    this.P = {
      x: startX,
      y: startY,
      w: 28,
      h,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      jumpsLeft: 2,
      hp: fullReset ? 5 : Math.max(3, prevHp),
      maxHp: 5,
      invuln: 0,
      rush: 0,
      rushEnergy: fullReset ? 100 : Math.max(60, prevEnergy),
      maxRushEnergy: 100,
      overcharge: 0,
      throwCd: 0,
      throwAnim: 0,
      landSquash: 0,
      stridePhase: 0,
      prevLeftPlanted: true,
      prevRightPlanted: true,
      headband: makeChain(6, 3.1, startX + 4, startY + 5),
      uniMane: makeChain(5, 3.0, startX - 14, startY + 10),
      uniTail: makeChain(5, 3.2, startX - 30, startY + 16),
    };
  }

  public previewLevel(n: number): void {
    if (this.status !== 'TITLE') return;
    this.level = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(n)));
    const L = getLevelConfig(this.level);
    this.biomeTex = buildBiomeTextures(this.level, this.ctx);
    this.loadActiveBackdrop(L.biomeId, L.backdropUrl);
    preloadStageSprites(
      L.enemies.map((e) => e.kind),
      L.boss.kind
    );
    this.camX = Math.max(0, L.startX - W * 0.42);
    this.camY = 0;
    this.pushHud();
  }

  public startGame(startLevel = 1): void {
    resumeAudio();
    this.clearAllKeys();
    this.lastTime = 0;
    this.accumulator = 0;
    this.score = 0;
    this.initPlayer(true);
    this.loadLevel(startLevel, true);
    this.pushHud();
  }

  public restartLevel(): void {
    resumeAudio();
    this.clearAllKeys();
    this.lastTime = 0;
    this.accumulator = 0;
    this.initPlayer(this.status === 'GAME_OVER' || this.status === 'VICTORY');
    this.loadLevel(this.level, false);
    this.status = 'PLAYING';
    this.pushHud();
  }

  public nextStage(): void {
    resumeAudio();
    this.clearAllKeys();
    this.lastTime = 0;
    this.accumulator = 0;
    if (this.level < TOTAL_LEVELS) {
      this.loadLevel(this.level + 1, true);
    } else {
      this.status = 'VICTORY';
      this.pushHud();
    }
  }

  public togglePause(): void {
    this.clearAllKeys();
    if (this.status === 'PLAYING') {
      this.status = 'PAUSED';
    } else if (this.status === 'PAUSED') {
      this.lastTime = 0;
      this.accumulator = 0;
      this.status = 'PLAYING';
    }
    this.pushHud();
  }

  public toggleMusicSetting(): boolean {
    resumeAudio();
    const state = toggleMusic();
    this.pushHud();
    return state;
  }

  public toggleFxQuality(): FxQuality {
    this.fxQuality = this.fxQuality === 'high' ? 'low' : 'high';
    this.pushHud();
    return this.fxQuality;
  }

  public setVirtualKey(key: VirtualKey, pressed: boolean): void {
    resumeAudio();
    const prev = this.keys[key];
    this.keys[key] = pressed;
    if (pressed && !prev) {
      if (key === 'jump') this.jumpEdge = true;
      if (key === 'axe') this.axeEdge = true;
      if (key === 'rush') this.rushEdge = true;
    }
  }

  public advanceDialogue(): void {
    if (!this.currentDialogue) return;
    resumeAudio();
    sfxDialogueBlip();
    if (this.dialogueQueue.length > 0) {
      this.currentDialogue = this.dialogueQueue.shift() || null;
      this.dialogueTimer = 260;
    } else {
      this.currentDialogue = null;
      this.dialogueTimer = 0;
    }
    this.pushHud();
  }

  public skipDialogue(): void {
    if (!this.currentDialogue && this.dialogueQueue.length === 0) return;
    resumeAudio();
    this.dialogueQueue = [];
    this.currentDialogue = null;
    this.dialogueTimer = 0;
    this.pushHud();
  }

  private queueDialogue(lines: DialogueLine[], resumeTo: GameStatus = 'PLAYING'): void {
    if (!lines.length) return;
    this.dialogueQueue = [...lines];
    this.currentDialogue = this.dialogueQueue.shift() || null;
    this.dialogueTimer = 260;
    this.status = resumeTo;
    this.pushHud();
  }

  public loadLevel(n: number, showIntroDialogue = true): void {
    this.level = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(n)));
    const L = getLevelConfig(this.level);

    this.biomeTex = buildBiomeTextures(this.level, this.ctx);
    this.loadActiveBackdrop(L.biomeId, L.backdropUrl);
    preloadStageSprites(
      L.enemies.map((e) => e.kind),
      L.boss.kind
    );
    setBiomeAudio(this.level);

    this.platforms = L.platforms.map((pl) => ({
      ...pl,
      baseX: pl.x,
      baseY: pl.y,
      moving: pl.moving ? { ...pl.moving } : undefined,
    }));

    this.fb = [];
    this.stars = [];
    this.particles = [];
    this.bossTriggered = false;

    this.P.x = L.startX;
    this.P.y = L.startY;
    this.P.vx = 0;
    this.P.vy = 0;
    this.P.facing = 1;
    this.P.onGround = true;
    this.P.jumpsLeft = 2;
    this.P.rush = 0;
    this.P.overcharge = 0;
    this.P.invuln = 36;

    this.camX = Math.max(0, Math.min(L.ww - W, this.P.x - W * 0.42));
    this.camY = Math.max(0, Math.min(L.wh - H, this.P.y - H * 0.56));

    this.enemies = L.enemies.map((e, idx) => ({
      x: e.x,
      y: e.y,
      w: 20,
      h: 20,
      vx: e.speed * (idx % 2 === 0 ? 1 : -1),
      vy: 0,
      minX: e.minX,
      maxX: e.maxX,
      kind: e.kind,
      hp: e.hp,
      maxHp: e.hp,
      shootCd: 50 + (idx % 5) * 18,
      shooter: Boolean(e.shooter),
      hitFlash: 0,
      animPhase: idx * 1.1,
      alive: true,
    }));

    this.pus = L.powerups.map((p, idx) => ({
      x: p.x,
      y: p.y,
      w: 16,
      h: 16,
      kind: p.kind,
      taken: false,
      bobPhase: idx * 1.5,
    }));

    this.chests = L.chests.map((c) => ({
      ...c,
      w: 26,
      h: 22,
      opened: false,
      openAnim: 0,
    }));

    this.boss = {
      active: false,
      x: L.boss.x,
      y: L.boss.y,
      w: 48,
      h: 52,
      minX: L.boss.minX,
      maxX: L.boss.maxX,
      vx: -L.boss.speed,
      vy: 0,
      hp: L.boss.hp,
      maxHp: L.boss.hp,
      speed: L.boss.speed,
      kind: L.boss.kind,
      name: L.boss.name,
      title: L.boss.title,
      phaseTimer: 65,
      action: 'patrol',
      hitFlash: 0,
      alive: true,
      cape: makeChain(6, 5.2, L.boss.x + 24, L.boss.y + 18),
    };

    const moteCount = this.fxQuality === 'high' ? 40 : 16;
    this.motes = Array.from({ length: moteCount }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: L.biomeId === 3 ? -0.65 - Math.random() * 0.65 : (Math.random() - 0.5) * 0.35,
      vy:
        L.biomeId === 2
          ? -0.45 - Math.random() * 0.55
          : L.biomeId === 3
            ? 0.6 + Math.random() * 0.7
            : (Math.random() - 0.3) * 0.25,
      size: L.biomeId === 3 ? 1.4 + Math.random() * 1.5 : 0.9 + Math.random() * 1.3,
      alpha: 0.25 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    }));

    this.saveProgress();

    if (showIntroDialogue) {
      this.queueDialogue(L.introDialogue, 'PLAYING');
    } else {
      this.status = 'PLAYING';
      this.pushHud();
    }
  }

  private bindInput(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearAllKeys);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      [
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Space',
        'KeyA',
        'KeyD',
        'KeyW',
        'KeyX',
        'KeyJ',
        'KeyZ',
        'KeyC',
        'KeyK',
        'ShiftLeft',
        'ShiftRight',
      ].includes(code)
    ) {
      e.preventDefault();
    }

    resumeAudio();

    if (code === 'KeyP' || code === 'Escape') {
      if (this.status === 'PLAYING' || this.status === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (this.status === 'TITLE' && (code === 'Enter' || code === 'Space')) {
      this.startGame(this.level);
      return;
    }

    if (this.status === 'STAGE_CLEAR' && (code === 'Enter' || code === 'Space')) {
      this.nextStage();
      return;
    }

    if ((this.status === 'GAME_OVER' || this.status === 'VICTORY') && code === 'Enter') {
      this.startGame(1);
      return;
    }

    if (code === 'KeyE' && this.currentDialogue) {
      this.advanceDialogue();
      return;
    }

    const keyLower = e.key.toLowerCase();
    if (code === 'ArrowLeft' || code === 'KeyA' || keyLower === 'a') this.keys.left = true;
    if (code === 'ArrowRight' || code === 'KeyD' || keyLower === 'd') this.keys.right = true;

    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || keyLower === 'w') {
      if (!this.keys.jump) this.jumpEdge = true;
      this.keys.jump = true;
    }
    if (code === 'KeyX' || code === 'KeyJ' || code === 'KeyZ' || keyLower === 'x' || keyLower === 'j') {
      if (!this.keys.axe) this.axeEdge = true;
      this.keys.axe = true;
    }
    if (
      code === 'KeyC' ||
      code === 'KeyK' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      keyLower === 'c' ||
      keyLower === 'k'
    ) {
      if (!this.keys.rush) this.rushEdge = true;
      this.keys.rush = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    const keyLower = e.key.toLowerCase();
    if (code === 'ArrowLeft' || code === 'KeyA' || keyLower === 'a') this.keys.left = false;
    if (code === 'ArrowRight' || code === 'KeyD' || keyLower === 'd') this.keys.right = false;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || keyLower === 'w') {
      this.keys.jump = false;
    }
    if (code === 'KeyX' || code === 'KeyJ' || code === 'KeyZ' || keyLower === 'x' || keyLower === 'j') {
      this.keys.axe = false;
    }
    if (
      code === 'KeyC' ||
      code === 'KeyK' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      keyLower === 'c' ||
      keyLower === 'k'
    ) {
      this.keys.rush = false;
    }
  };

  private loop = (now: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.loop);

    try {
      if (this.lastTime === 0) this.lastTime = now;
      const dt = Math.min(50, Math.max(0, now - this.lastTime));
      this.lastTime = now;
      this.accumulator += dt;

      const stepMs = 1000 / 60;
      let substeps = 0;
      while (this.accumulator >= stepMs && substeps < 4) {
        if (this.status === 'PLAYING') {
          this.update();
          tickMusic(this.level, this.fc);
        } else {
          this.fc++;
          this.updateAmbientOnly();
        }
        this.accumulator -= stepMs;
        substeps++;
      }

      this.draw();
      if (now - this.lastHudPush > 90) {
        this.pushHud();
        this.lastHudPush = now;
      }
    } catch (err) {
      console.error('Unicorn @ charlie frame error:', err);
    }
  };

  private updateAmbientOnly(): void {
    const L = getLevelConfig(this.level);
    if (this.status === 'TITLE') {
      const maxCam = Math.max(0, L.ww - W);
      const baseCam = Math.max(0, L.startX - W * 0.42);
      this.camX = Math.min(maxCam, Math.max(0, baseCam + Math.sin(this.fc * 0.005) * 180));
      this.camY = 0;
    }

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      m.x += m.vx + Math.sin(this.fc * 0.03 + m.phase) * 0.12;
      m.y += m.vy;
      if (m.x < -8) m.x = W + 8;
      if (m.x > W + 8) m.x = -8;
      if (m.y < -8) m.y = H + 8;
      if (m.y > H + 8) m.y = -4;
    }
  }

  private getSurfaceBelow(wx: number, wyBottom: number, ww: number): number {
    const L = getLevelConfig(this.level);
    let best = L.wh + 30;
    for (let i = 0; i < L.groundSpans.length; i++) {
      const gs = L.groundSpans[i];
      if (wx + ww > gs.x + 2 && wx < gs.x + gs.w - 2 && gs.y >= wyBottom - 6) {
        if (gs.y < best) best = gs.y;
      }
    }
    for (let i = 0; i < this.platforms.length; i++) {
      const pl = this.platforms[i];
      if (wx + ww > pl.x + 2 && wx < pl.x + pl.w - 2 && pl.y >= wyBottom - 6) {
        if (pl.y < best) best = pl.y;
      }
    }
    return best;
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed = 2.6,
    glow = false
  ): void {
    if (this.particles.length > 150) return;
    const mult = this.fxQuality === 'high' ? 1 : 0.45;
    const n = Math.max(1, Math.round(count * mult));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.8,
        life: 16 + Math.random() * 18,
        maxLife: 34,
        size: 1.4 + Math.random() * 1.9,
        color,
        alpha: 1,
        glow,
        gravity: 0.11,
      });
    }
  }

  private spawnGlitterStar(x: number, y: number): void {
    if (this.stars.length > (this.fxQuality === 'high' ? 40 : 12)) return;
    this.stars.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 2.2 - this.P.facing * 0.8,
      vy: (Math.random() - 0.5) * 2.0 - 0.5,
      life: 24 + Math.random() * 14,
      maxLife: 38,
      size: 2.5 + Math.random() * 2.2,
      hue: Math.floor(Math.random() * 360),
    });
  }

  private openChest(c: ChestState): void {
    if (c.opened) return;
    c.opened = true;
    c.openAnim = 24;
    sfxChestOpen();
    this.score += c.loot === 'treasure' ? 500 : 300;
    this.spawnBurst(c.x + c.w * 0.5, c.y + 8, '#FACC15', 18, 3.2, true);

    if (c.loot === 'heart') {
      this.P.hp = Math.min(this.P.maxHp, this.P.hp + 1);
      this.spawnBurst(c.x + 12, c.y, '#FB7185', 10, 2.4, true);
    } else if (c.loot === 'rush') {
      this.P.rushEnergy = this.P.maxRushEnergy;
      this.spawnBurst(c.x + 12, c.y, '#38BDF8', 12, 2.6, true);
    } else if (c.loot === 'overcharge') {
      this.P.overcharge = 600; // 10 seconds of double-damage golden Horn Blasts!
      this.spawnBurst(c.x + 12, c.y, '#FDE047', 14, 3.0, true);
    }
    this.pushHud();
  }

  private hurtPlayer(knockDir: number): void {
    if (this.P.invuln > 0 || this.P.rush > 0) return;
    this.P.hp = Math.max(0, this.P.hp - 1);
    this.P.invuln = 48; // Harder: tighter recovery window
    this.P.vx = knockDir * 3.5;
    this.P.vy = -5.2;
    this.P.onGround = false;
    this.screenShake = 8;
    sfxPlayerHurt();
    this.spawnBurst(this.P.x + 14, this.P.y + 16, '#EF4444', 12, 3.2, true);
    if (this.P.hp <= 0) {
      this.status = 'GAME_OVER';
    }
    this.pushHud();
  }

  private defeatBoss(): void {
    this.boss.alive = false;
    this.score += 1500 + this.level * 15;
    sfxVictory();
    this.spawnBurst(this.boss.x + 24, this.boss.y + 24, '#FDE047', 34, 4.4, true);
    if (this.level >= TOTAL_LEVELS) {
      this.status = 'VICTORY';
    } else {
      try {
        const prev = this.readSavedBestLevel();
        if (this.level + 1 > prev) {
          localStorage.setItem(STORAGE_BEST_LEVEL, String(Math.min(TOTAL_LEVELS, this.level + 1)));
        }
      } catch {
        // ignore storage error
      }
      this.saveProgress();
      this.status = 'STAGE_CLEAR';
    }
    this.pushHud();
  }

  private update(): void {
    this.fc++;
    const L = getLevelConfig(this.level);
    const P = this.P;

    if (this.currentDialogue) {
      this.dialogueTimer--;
      if (this.dialogueTimer <= 0) {
        if (this.dialogueQueue.length > 0) {
          this.currentDialogue = this.dialogueQueue.shift() || null;
          this.dialogueTimer = 260;
        } else {
          this.currentDialogue = null;
        }
        this.pushHud();
      }
    }

    if (this.screenShake > 0) this.screenShake *= 0.82;
    if (this.screenShake < 0.2) this.screenShake = 0;

    if (P.invuln > 0) P.invuln--;
    if (P.overcharge > 0) P.overcharge--;
    if (P.throwCd > 0) P.throwCd--;
    if (P.throwAnim > 0) P.throwAnim--;

    if (P.rush <= 0 && P.rushEnergy < P.maxRushEnergy) {
      P.rushEnergy = Math.min(P.maxRushEnergy, P.rushEnergy + 0.14);
    }

    // Update moving platforms
    const prevPlatPos = this.platforms.map((pl) => ({ x: pl.x, y: pl.y }));
    for (let i = 0; i < this.platforms.length; i++) {
      const pl = this.platforms[i];
      if (pl.moving && pl.baseX !== undefined && pl.baseY !== undefined) {
        pl.x = pl.baseX + Math.sin(this.fc * pl.moving.speed + pl.moving.phase) * pl.moving.dx;
        pl.y = pl.baseY + Math.cos(this.fc * pl.moving.speed + pl.moving.phase) * pl.moving.dy;
      }
    }

    if (this.rushEdge && P.rush <= 0 && P.rushEnergy >= 45) {
      P.rush = RUSH_FRAMES;
      P.rushEnergy = Math.max(0, P.rushEnergy - 45);
      P.vy = Math.min(P.vy, -1.5);
      this.screenShake = 5;
      sfxRushStart();
      for (let i = 0; i < 8; i++) this.spawnGlitterStar(P.x + 14, P.y + 16);
    }
    this.rushEdge = false;

    if (P.rush > 0) {
      P.rush--;
      P.vx = P.facing * RUSH_VX;
      if (this.fc % 2 === 0) {
        this.spawnGlitterStar(P.x + 14 - P.facing * 6, P.y + 18);
      }
    } else {
      const targetDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (targetDir !== 0) {
        P.facing = targetDir as 1 | -1;
        const accel = P.onGround ? (L.biomeId === 3 ? 0.18 : 0.68) : 0.42;
        P.vx += (targetDir * RUN_VX - P.vx) * accel;
      } else {
        const decel = P.onGround ? L.friction : 0.08;
        P.vx *= 1 - decel;
        if (Math.abs(P.vx) < 0.05) P.vx = 0;
      }
    }

    if (this.jumpEdge && P.jumpsLeft > 0) {
      const isDouble = !P.onGround;
      P.vy = isDouble ? DOUBLE_JUMP_VY : JUMP_VY;
      P.onGround = false;
      P.jumpsLeft--;
      sfxJump(isDouble);
      this.spawnBurst(
        P.x + 14,
        P.y + P.h,
        isDouble ? '#E879F9' : L.top,
        isDouble ? 8 : 5,
        2.0,
        isDouble
      );
    }
    this.jumpEdge = false;

    if (this.axeEdge && P.throwCd <= 0 && P.rush <= 0) {
      const boosted = P.overcharge > 0;
      P.throwCd = boosted ? 10 : 15;
      P.throwAnim = 11;
      const tip = getMountedHornTip(P);
      this.fb.push({
        x: tip.x,
        y: tip.y,
        vx: P.facing * 9.8 + P.vx * 0.2,
        vy: 0.42,
        rot: Math.atan2(0.42, P.facing * 9.8),
        fromPlayer: true,
        damage: boosted ? 2 : 1,
        life: 52,
        kind: 'hornBlast',
        tint: boosted ? 'rgba(250, 204, 21, 0.36)' : undefined,
      });
      this.spawnBurst(tip.x, tip.y, boosted ? '#FDE047' : '#7DD3FC', 6, 2.2, true);
      sfxHornBlast();
    }
    this.axeEdge = false;

    const prevYBottom = P.y + P.h;
    const wasOnGround = P.onGround;
    const preLandVy = P.vy;
    P.vy = Math.min(11, P.vy + (P.rush > 0 ? GR * 0.35 : GR));
    P.x = Math.max(4, Math.min(L.ww - P.w - 4, P.x + P.vx));
    P.y = Math.max(8, P.y + P.vy);
    P.onGround = false;

    for (let i = 0; i < this.platforms.length; i++) {
      const pl = this.platforms[i];
      if (
        P.vy >= 0 &&
        P.x + P.w > pl.x + 2 &&
        P.x < pl.x + pl.w - 2 &&
        prevYBottom <= pl.y + 7 &&
        P.y + P.h >= pl.y
      ) {
        P.y = pl.y - P.h;
        P.vy = 0;
        P.onGround = true;
        P.jumpsLeft = 2;
        P.x += pl.x - prevPlatPos[i].x;
      }
    }

    for (let i = 0; i < L.groundSpans.length; i++) {
      const gs = L.groundSpans[i];
      if (
        P.vy >= 0 &&
        P.x + P.w > gs.x + 2 &&
        P.x < gs.x + gs.w - 2 &&
        prevYBottom <= gs.y + 7 &&
        P.y + P.h >= gs.y
      ) {
        P.y = gs.y - P.h;
        P.vy = 0;
        P.onGround = true;
        P.jumpsLeft = 2;
      }
    }

    if (!wasOnGround && P.onGround && preLandVy > 2.2) {
      sfxLand(this.level, preLandVy);
      this.spawnBurst(P.x + 14, P.y + P.h, L.top, 4, 1.5);
    }

    if (P.onGround && Math.abs(P.vx) > 0.3) {
      P.stridePhase += Math.abs(P.vx) * 0.145;
      const gY = this.getSurfaceBelow(P.x, P.y + P.h, P.w);
      const ft = computeCraigFootTargets(P, gY);
      if ((ft.leftPlanted && !P.prevLeftPlanted) || (ft.rightPlanted && !P.prevRightPlanted)) {
        playFootstep(this.level);
        const footX = ft.leftPlanted && !P.prevLeftPlanted ? ft.lx : ft.rx;
        this.spawnBurst(footX, gY, L.top, 2, 0.9);
      }
      P.prevLeftPlanted = ft.leftPlanted;
      P.prevRightPlanted = ft.rightPlanted;
    } else {
      P.prevLeftPlanted = P.onGround;
      P.prevRightPlanted = P.onGround;
    }

    // Bottom pit fall recovery
    if (P.y > L.wh + 12) {
      this.spawnBurst(P.x + 14, L.wh - 12, L.hazardColor, 16, 3.6, true);
      this.hurtPlayer(-P.facing);
      if (this.status === 'PLAYING') {
        P.x = L.startX;
        P.y = L.startY - 12;
        P.vx = 0;
        P.vy = 0;
      }
    }

    // Smooth 2D multi-directional camera (tracks Left, Right, Up, Down!)
    const lookAheadX = P.facing * 26 + P.vx * 4;
    const targetCamX = Math.max(0, Math.min(L.ww - W, P.x + lookAheadX - W * 0.42));
    const targetCamY = Math.max(0, Math.min(L.wh - H, P.y - H * 0.56));
    this.camX += (targetCamX - this.camX) * 0.13;
    this.camY += (targetCamY - this.camY) * 0.13;

    // Chests: open on touch OR when hit by Horn Blast
    for (let i = 0; i < this.chests.length; i++) {
      const c = this.chests[i];
      if (c.openAnim > 0) c.openAnim--;
      if (c.opened) continue;
      if (
        P.x + P.w > c.x - 4 &&
        P.x < c.x + c.w + 4 &&
        P.y + P.h > c.y - 4 &&
        P.y < c.y + c.h + 4
      ) {
        this.openChest(c);
        continue;
      }
      for (let j = this.fb.length - 1; j >= 0; j--) {
        const f = this.fb[j];
        if (!f.fromPlayer) continue;
        if (f.x + 10 > c.x && f.x - 10 < c.x + c.w && f.y + 10 > c.y && f.y - 10 < c.y + c.h) {
          this.openChest(c);
          this.fb.splice(j, 1);
          break;
        }
      }
    }

    // Projectiles update
    for (let i = this.fb.length - 1; i >= 0; i--) {
      const f = this.fb[i];
      f.x += f.vx;
      f.y += f.vy;
      if (f.kind === 'hornBlast') {
        f.rot = Math.atan2(f.vy, f.vx);
        if (this.fc % 2 === 0 && this.fxQuality === 'high') {
          this.spawnGlitterStar(f.x, f.y);
        }
      }
      f.life--;

      if (f.life <= 0 || f.y > L.wh + 20 || f.y < -20) {
        this.fb.splice(i, 1);
        continue;
      }

      if (!f.fromPlayer) {
        if (
          P.rush <= 0 &&
          f.x + 8 > P.x &&
          f.x - 4 < P.x + P.w &&
          f.y + 8 > P.y &&
          f.y - 4 < P.y + P.h
        ) {
          this.hurtPlayer(f.vx >= 0 ? 1 : -1);
          this.fb.splice(i, 1);
        }
      }
    }

    // Harder Enemies: patrol, aggro lunge, and ranged fire
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash--;

      const dxToP = P.x - e.x;
      const dyToP = Math.abs(P.y - e.y);
      const aggro = Math.abs(dxToP) < 155 && dyToP < 48;
      const stepVx = aggro ? (dxToP >= 0 ? 1 : -1) * Math.abs(e.vx) * 1.35 : e.vx;
      e.x += stepVx;

      if (e.x <= e.minX) {
        e.x = e.minX;
        e.vx = Math.abs(e.vx);
      } else if (e.x + e.w >= e.maxX) {
        e.x = e.maxX - e.w;
        e.vx = -Math.abs(e.vx);
      }

      if (e.shooter && aggro) {
        e.shootCd--;
        if (e.shootCd <= 0) {
          e.shootCd = 95;
          const dir = dxToP >= 0 ? 1 : -1;
          this.fb.push({
            x: e.x + 10,
            y: e.y + 6,
            vx: dir * 3.6,
            vy: 0,
            rot: 0,
            fromPlayer: false,
            life: 90,
            kind: 'orb',
            tint: 'rgba(244, 63, 94, 0.35)',
          });
        }
      }

      const enemyHitTop = e.y + e.h - (e.kind === 'slime' ? 27 : e.kind === 'imp' ? 29 : 38);
      for (let j = this.fb.length - 1; j >= 0; j--) {
        const f = this.fb[j];
        if (!f.fromPlayer) continue;
        if (
          f.x + 12 > e.x - 6 &&
          f.x - 12 < e.x + e.w + 6 &&
          f.y + 10 > enemyHitTop &&
          f.y - 10 < e.y + e.h
        ) {
          e.hp -= f.damage || 1;
          e.hitFlash = 7;
          this.fb.splice(j, 1);
          if (e.hp <= 0) {
            e.alive = false;
            this.score += 175;
            sfxHitEnemy(true);
            this.spawnBurst(e.x + 10, e.y + 10, '#FBBF24', 14, 3.0, true);
          } else {
            sfxHitEnemy(false);
            this.spawnBurst(e.x + 10, e.y + 10, '#F87171', 6, 2.2);
          }
          break;
        }
      }
      if (!e.alive) continue;

      if (
        P.x + P.w > e.x + 2 &&
        P.x < e.x + e.w - 2 &&
        P.y + P.h > e.y + 2 &&
        P.y < e.y + e.h - 2
      ) {
        if (P.rush > 0) {
          e.alive = false;
          this.score += 220;
          sfxHitEnemy(true);
          this.spawnBurst(e.x + 10, e.y + 10, '#38BDF8', 16, 3.4, true);
        } else if (P.vy > 0 && prevYBottom <= e.y + 10) {
          e.hp--;
          e.hitFlash = 7;
          P.vy = -6.8;
          P.jumpsLeft = 1;
          if (e.hp <= 0) {
            e.alive = false;
            this.score += 175;
            sfxHitEnemy(true);
            this.spawnBurst(e.x + 10, e.y + 10, '#FBBF24', 12, 2.8, true);
          } else {
            sfxHitEnemy(false);
          }
        } else {
          this.hurtPlayer(P.x < e.x ? -1 : 1);
        }
      }
    }

    // Powerups
    for (let i = 0; i < this.pus.length; i++) {
      const u = this.pus[i];
      if (u.taken) continue;
      if (
        P.x + P.w > u.x &&
        P.x < u.x + u.w &&
        P.y + P.h > u.y &&
        P.y < u.y + u.h
      ) {
        u.taken = true;
        sfxPowerup(u.kind);
        if (u.kind === 'heart') {
          P.hp = Math.min(P.maxHp, P.hp + 1);
          this.score += 100;
          this.spawnBurst(u.x + 8, u.y + 8, '#FB7185', 14, 2.6, true);
        } else if (u.kind === 'rush') {
          P.rushEnergy = P.maxRushEnergy;
          this.score += 150;
          this.spawnBurst(u.x + 8, u.y + 8, '#38BDF8', 16, 3.0, true);
        } else if (u.kind === 'kidney') {
          this.score += 350;
          P.rushEnergy = Math.min(P.maxRushEnergy, P.rushEnergy + 40);
          this.spawnBurst(u.x + 8, u.y + 8, '#A3E635', 14, 2.8, true);
        } else {
          this.score += 200;
          P.rushEnergy = Math.min(P.maxRushEnergy, P.rushEnergy + 25);
          this.spawnBurst(u.x + 8, u.y + 8, '#F97316', 12, 2.4, true);
        }
        this.pushHud();
      }
    }

    // Rival Unicorn Boss Fight on EVERY Level (1..666)!
    if (this.boss.alive) {
      const b = this.boss;
      if (!this.bossTriggered && Math.abs(P.x - b.x) < 340 && Math.abs(P.y - b.y) < 170) {
        this.bossTriggered = true;
        b.active = true;
        if (L.bossDialogue) {
          this.queueDialogue(L.bossDialogue, 'PLAYING');
        }
      }

      if (b.active) {
        if (b.hitFlash > 0) b.hitFlash--;
        b.phaseTimer--;

        const bossFloorY = this.getSurfaceBelow(b.x, b.y + b.h, b.w);

        if (b.phaseTimer <= 0) {
          const roll = Math.random();
          const dir = P.x < b.x ? -1 : 1;
          if (roll < 0.36) {
            b.action = 'charge';
            b.vx = dir * (b.speed * 2.15);
            b.phaseTimer = 48;
          } else if (roll < 0.72) {
            b.action = 'cast';
            b.vx = dir * 0.4;
            b.phaseTimer = 44;
            const bTip = getBossHornTip(b);
            const aimDx = P.x + P.w * 0.5 - bTip.x;
            const aimDy = P.y + P.h * 0.4 - bTip.y;
            const len = Math.hypot(aimDx, aimDy) || 1;
            const pSpd = 4.4 + Math.min(2.4, this.level * 0.01);
            this.fb.push({
              x: bTip.x,
              y: bTip.y,
              vx: (aimDx / len) * pSpd,
              vy: (aimDy / len) * pSpd,
              rot: Math.atan2(aimDy, aimDx),
              fromPlayer: false,
              life: 105,
              kind: 'orb',
              tint: BOSS_PROJ_TINT[b.kind],
            });
          } else {
            b.action = 'leap';
            b.vy = -8.6;
            b.vx = dir * (b.speed * 1.4);
            b.phaseTimer = 54;
          }
        }

        b.vy = Math.min(10, b.vy + GR);
        b.x += b.vx;
        b.y += b.vy;
        if (b.y + b.h >= bossFloorY) {
          b.y = bossFloorY - b.h;
          b.vy = 0;
        }
        if (b.x < b.minX) {
          b.x = b.minX;
          b.vx = Math.abs(b.vx);
        }
        if (b.x > b.maxX) {
          b.x = b.maxX;
          b.vx = -Math.abs(b.vx);
        }

        for (let j = this.fb.length - 1; j >= 0; j--) {
          const f = this.fb[j];
          if (!f.fromPlayer) continue;
          if (
            f.x + 12 > b.x - 8 &&
            f.x - 12 < b.x + b.w + 8 &&
            f.y + 12 > b.y - 8 &&
            f.y - 12 < b.y + b.h
          ) {
            b.hp -= f.damage || 1;
            b.hitFlash = 8;
            this.fb.splice(j, 1);
            this.screenShake = 4;
            sfxBossHit();
            this.spawnBurst(b.x + 24, b.y + 24, '#C084FC', 12, 3.0, true);
            if (b.hp <= 0) {
              this.defeatBoss();
              return;
            }
            this.pushHud();
            break;
          }
        }

        if (
          b.alive &&
          P.x + P.w > b.x + 4 &&
          P.x < b.x + b.w - 4 &&
          P.y + P.h > b.y + 4 &&
          P.y < b.y + b.h - 4
        ) {
          if (P.rush > 0) {
            b.hp -= 2;
            b.hitFlash = 10;
            P.rush = 0;
            P.vx = -P.facing * 4.4;
            P.vy = -5.6;
            this.screenShake = 7;
            sfxBossHit();
            this.spawnBurst(b.x + 24, b.y + 24, '#38BDF8', 18, 3.5, true);
            if (b.hp <= 0) {
              this.defeatBoss();
              return;
            }
            this.pushHud();
          } else {
            this.hurtPlayer(P.x < b.x + b.w * 0.5 ? -1 : 1);
          }
        }
      }
    }

    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.x += s.vx;
      s.y += s.vy;
      s.life--;
      if (s.life <= 0) this.stars.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.gravity ?? 0.1;
      pt.life--;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    this.updateAmbientOnly();
  }

  private drawParallaxBackground(): void {
    const ctx = this.ctx;
    const L = getLevelConfig(this.level);
    const strip = this.activeBackdropBiome === L.biomeId ? this.activeBackdropStrip : null;

    if (strip) {
      const doubleW = W * 2;
      const scroll = ((this.camX * 0.32) % doubleW + doubleW) % doubleW;
      const imgH = GY + 40;
      const yOffset = -this.camY * 0.42;

      // Deep subterranean earth backdrop below surface
      ctx.fillStyle = L.dirt;
      ctx.fillRect(0, 0, W, H);

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(strip, -scroll, yOffset, doubleW, imgH);
      if (doubleW - scroll < W) {
        ctx.drawImage(strip, doubleW - scroll, yOffset, doubleW, imgH);
      }

      const haze = ctx.createLinearGradient(0, yOffset + 70, 0, yOffset + imgH);
      haze.addColorStop(0, 'rgba(0, 0, 0, 0)');
      haze.addColorStop(1, 'rgba(10, 12, 18, 0.55)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, Math.max(0, yOffset + 70), W, imgH);
      ctx.restore();
      return;
    }

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, L.skyTop);
    sky.addColorStop(0.75, L.skyBot);
    sky.addColorStop(1, L.farColor);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
  }

  private drawTerrainAndHazards(): LightSourcePoint[] {
    const ctx = this.ctx;
    const L = getLevelConfig(this.level);
    const extraLights: LightSourcePoint[] = [];

    // Pit fluid along bottom of world
    const pitY = L.wh - 18 - this.camY;
    if (pitY < H + 10) {
      const lg = ctx.createLinearGradient(0, pitY, 0, H);
      lg.addColorStop(0, L.hazardColor);
      lg.addColorStop(1, '#090910');
      ctx.fillStyle = lg;
      ctx.fillRect(0, pitY, W, H - pitY + 4);
    }

    ctx.save();
    ctx.translate(-this.camX, -this.camY);

    for (let i = 0; i < L.groundSpans.length; i++) {
      const s = L.groundSpans[i];
      if (s.x + s.w < this.camX - 16 || s.x > this.camX + W + 16) continue;
      if (s.y > this.camY + H + 16) continue;
      const spanH = s.y >= 300 ? L.wh - s.y + 12 : 42;

      ctx.fillStyle = this.biomeTex?.dirtPattern || L.dirt;
      ctx.fillRect(s.x, s.y, s.w, spanH);

      if (this.biomeTex?.topPattern) {
        ctx.save();
        ctx.translate(0, s.y);
        ctx.fillStyle = this.biomeTex.topPattern;
        ctx.fillRect(s.x, 0, s.w, 12);
        ctx.restore();
      } else {
        ctx.fillStyle = L.top;
        ctx.fillRect(s.x, s.y, s.w, 8);
      }

      ctx.fillStyle = L.biomeId === 3 ? 'rgba(224,242,254,0.78)' : 'rgba(255,255,255,0.2)';
      ctx.fillRect(s.x, s.y, s.w, 2);
      if (s.y < 300) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(s.x, s.y + spanH - 4, s.w, 4);
      }
    }

    for (let i = 0; i < this.platforms.length; i++) {
      const pl = this.platforms[i];
      if (pl.x + pl.w < this.camX - 16 || pl.x > this.camX + W + 16) continue;
      if (pl.y + pl.h < this.camY - 16 || pl.y > this.camY + H + 16) continue;

      ctx.fillStyle = this.biomeTex?.dirtPattern || L.dirt;
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

      if (this.biomeTex?.topPattern) {
        ctx.save();
        ctx.translate(0, pl.y);
        ctx.fillStyle = this.biomeTex.topPattern;
        ctx.fillRect(pl.x, 0, pl.w, 7);
        ctx.restore();
      } else {
        ctx.fillStyle = L.top;
        ctx.fillRect(pl.x, pl.y, pl.w, 6);
      }

      ctx.fillStyle = pl.ice ? 'rgba(224, 247, 255, 0.88)' : 'rgba(255, 255, 255, 0.28)';
      ctx.fillRect(pl.x, pl.y, pl.w, 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(pl.x, pl.y + pl.h - 3, pl.w, 3);
    }

    ctx.restore();
    return extraLights;
  }

  private drawPowerupsAndProjectiles(): void {
    const ctx = this.ctx;

    for (let i = 0; i < this.pus.length; i++) {
      const u = this.pus[i];
      if (u.taken) continue;
      const sx = u.x - this.camX;
      const sy = u.y - this.camY;
      if (sx < -24 || sx > W + 24 || sy < -24 || sy > H + 24) continue;
      const bob = Math.sin(this.fc * 0.08 + u.bobPhase) * 2.0;
      const cx = sx + 8;
      const cy = sy + 8 + bob;

      drawContactShadow(
        ctx,
        u.x + 8,
        u.y + 18,
        this.getSurfaceBelow(u.x, u.y + 16, 16),
        6,
        this.camX,
        this.camY
      );

      ctx.save();
      if (u.kind === 'fruit') {
        const fg = ctx.createRadialGradient(cx - 1.5, cy - 1.5, 1, cx, cy, 6);
        fg.addColorStop(0, '#FB7185');
        fg.addColorStop(0.55, '#E83000');
        fg.addColorStop(1, '#7F1D1D');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.kind === 'rush') {
        const rg = ctx.createRadialGradient(cx, cy, 1, cx, cy, 8);
        rg.addColorStop(0, '#FFFFFF');
        rg.addColorStop(0.5, '#38BDF8');
        rg.addColorStop(1, '#A855F7');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (u.kind === 'heart') {
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.arc(cx - 2.6, cy - 1.5, 3.2, 0, Math.PI * 2);
        ctx.arc(cx + 2.6, cy - 1.5, 3.2, 0, Math.PI * 2);
        ctx.moveTo(cx - 5.6, cy - 0.5);
        ctx.lineTo(cx, cy + 5.8);
        ctx.lineTo(cx + 5.6, cy - 0.5);
        ctx.fill();
      } else {
        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.ellipse(cx, cy, 5.2, 6.6, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (let i = 0; i < this.fb.length; i++) {
      const f = this.fb[i];
      const sx = f.x - this.camX;
      const sy = f.y - this.camY;
      if (sx < -36 || sx > W + 36 || sy < -36 || sy > H + 36) continue;

      ctx.save();
      ctx.translate(sx, sy);
      if (f.kind === 'hornBlast') {
        ctx.rotate(f.rot);
        ctx.globalCompositeOperation = 'lighter';

        const boosted = (f.damage || 1) > 1;
        const bg = ctx.createRadialGradient(0, 0, 1, 0, 0, boosted ? 16 : 13);
        bg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        bg.addColorStop(0.38, boosted ? 'rgba(250, 204, 21, 0.72)' : 'rgba(56, 189, 248, 0.65)');
        bg.addColorStop(0.75, 'rgba(250, 204, 21, 0.25)');
        bg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(-4, 0, boosted ? 18 : 15, boosted ? 6.5 : 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const beamG = ctx.createLinearGradient(-16, 0, 8, 0);
        beamG.addColorStop(0, 'rgba(56, 189, 248, 0)');
        beamG.addColorStop(0.55, boosted ? '#FDE047' : '#7DD3FC');
        beamG.addColorStop(1, '#FFFFFF');
        ctx.fillStyle = beamG;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(-2, boosted ? -2.8 : -2.2);
        ctx.lineTo(8, 0);
        ctx.lineTo(-2, boosted ? 2.8 : 2.2);
        ctx.closePath();
        ctx.fill();
      } else {
        const og = ctx.createRadialGradient(0, 0, 1, 0, 0, 8);
        og.addColorStop(0, '#FFFFFF');
        og.addColorStop(0.45, f.tint || '#C084FC');
        og.addColorStop(1, 'rgba(147, 51, 234, 0)');
        ctx.fillStyle = og;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawParticlesAndMotes(): void {
    const ctx = this.ctx;
    const bId = getLevelConfig(this.level).biomeId;

    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      ctx.fillStyle =
        bId === 1
          ? `rgba(254, 240, 138, ${m.alpha})`
          : bId === 2
            ? `rgba(251, 146, 60, ${m.alpha})`
            : bId === 3
              ? `rgba(241, 245, 249, ${m.alpha})`
              : bId === 4
                ? `rgba(163, 230, 53, ${m.alpha * 0.85})`
                : `rgba(196, 181, 253, ${m.alpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const sx = s.x - this.camX;
      const sy = s.y - this.camY;
      const a = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.fc * 0.15 + i);
      ctx.fillStyle = `hsla(${s.hue}, 95%, 72%, ${a})`;
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.35, -s.size * 0.35);
      ctx.lineTo(s.size, 0);
      ctx.lineTo(s.size * 0.35, s.size * 0.35);
      ctx.lineTo(0, s.size);
      ctx.lineTo(-s.size * 0.35, s.size * 0.35);
      ctx.lineTo(-s.size, 0);
      ctx.lineTo(-s.size * 0.35, -s.size * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a * p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - this.camX, p.y - this.camY, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawBossCompass(): void {
    if (this.status !== 'PLAYING' || !this.boss.alive || this.boss.active) return;
    const ctx = this.ctx;
    const dx = this.boss.x - this.P.x;
    const dy = this.boss.y - this.P.y;
    const dist = Math.round(Math.hypot(dx, dy) / 10);
    const angle = Math.atan2(dy, dx);

    ctx.save();
    ctx.translate(W - 44, 18);
    ctx.fillStyle = 'rgba(10, 12, 20, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-34, -10, 68, 20, 5);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(-20, 0);
    ctx.rotate(angle);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 9px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Boss ${dist}m`, -10, 0.5);
    ctx.restore();
  }

  private draw(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);

    if (this.screenShake > 0) {
      const ox = (Math.random() - 0.5) * this.screenShake;
      const oy = (Math.random() - 0.5) * this.screenShake;
      ctx.translate(ox, oy);
    }

    this.drawParallaxBackground();
    const extraLights = this.drawTerrainAndHazards();

    for (let i = 0; i < this.chests.length; i++) {
      const c = this.chests[i];
      const gY = this.getSurfaceBelow(c.x, c.y + c.h, c.w);
      drawChest(ctx, c, this.camX, this.camY, gY);
    }

    this.drawPowerupsAndProjectiles();

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const gY = this.getSurfaceBelow(e.x, e.y + e.h, e.w);
      drawEnemy(ctx, e, this.camX, this.camY, gY);
    }

    if (this.boss.alive) {
      const bGround = this.getSurfaceBelow(this.boss.x, this.boss.y + this.boss.h, this.boss.w);
      drawBoss(ctx, this.boss, this.camX, this.camY, bGround);
    }

    const rushing = this.P.rush > 0;
    const playerGround = this.getSurfaceBelow(this.P.x, this.P.y + this.P.h, this.P.w);
    drawMountedHero(ctx, this.P, this.camX, this.camY, playerGround, rushing);

    this.drawParticlesAndMotes();

    drawLighting(
      ctx,
      this.level,
      this.camX,
      this.camY,
      this.P,
      this.fb,
      this.stars,
      this.pus,
      this.boss,
      extraLights,
      this.fxQuality
    );

    if (this.fxQuality === 'high' && this.filmGrainCanvas) {
      ctx.save();
      const fx = this.fc % 2 === 0 ? 1 : -1;
      const fy = (this.fc >> 1) % 2 === 0 ? 1 : -1;
      ctx.translate(fx < 0 ? W : 0, fy < 0 ? H : 0);
      ctx.scale(fx, fy);
      ctx.drawImage(this.filmGrainCanvas, 0, 0, W, H);
      ctx.restore();
    }

    this.drawBossCompass();
  }

  private pushHud(): void {
    const L = getLevelConfig(this.level);
    const pct = Math.min(100, Math.max(0, Math.round((this.P.x / Math.max(1, L.ww - 80)) * 100)));
    const rushEnergy = Math.round(this.P.rushEnergy);
    const rushing = this.P.rush > 0;
    const overchargeSec = Math.ceil(this.P.overcharge / 60);
    const chestsOpened = this.chests.filter((c) => c.opened).length;
    const chestsTotal = this.chests.length;
    const bossHp = this.boss.active && this.boss.alive ? this.boss.hp : null;
    const bossMaxHp = this.boss.active && this.boss.alive ? this.boss.maxHp : null;
    const bossName = this.boss.active && this.boss.alive ? this.boss.name : null;
    const bossTitle = this.boss.active && this.boss.alive ? this.boss.title : null;
    const musicOn = isMusicEnabled();
    const dlgText = this.currentDialogue ? this.currentDialogue.text : '';
    const hudKey = `${this.status}|${this.level}|${this.P.hp}|${this.score}|${rushEnergy}|${rushing}|${overchargeSec}|${chestsOpened}|${chestsTotal}|${pct}|${bossHp}|${dlgText}|${musicOn}|${this.fxQuality}`;
    if (hudKey === this.lastHudKey) return;
    this.lastHudKey = hudKey;

    this.onHudUpdate({
      status: this.status,
      level: this.level,
      totalLevels: TOTAL_LEVELS,
      levelName: L.name,
      levelSubtitle: L.subtitle,
      hp: this.P.hp,
      maxHp: this.P.maxHp,
      score: this.score,
      rushEnergy,
      maxRushEnergy: this.P.maxRushEnergy,
      rushing,
      overchargeSec,
      chestsOpened,
      chestsTotal,
      progressPct: pct,
      bossHp,
      bossMaxHp,
      bossName,
      bossTitle,
      dialogue: this.currentDialogue,
      musicOn,
      fxQuality: this.fxQuality,
    });
  }
}
