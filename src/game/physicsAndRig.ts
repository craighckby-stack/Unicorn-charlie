import { drawContactShadow } from './lighting';
import {
  getBossSprite,
  getChestSprite,
  getEnemySprite,
  getHeroSprite,
  ProcessedSprite,
} from './sprites';
import { BossKind, BossState, ChestState, EnemyKind, EnemyState, PlayerState, VerletNode } from './types';

export const HERO_DRAW_H = 54;
export const BOSS_DRAW_H = 62;
export const CHEST_DRAW_H = 24;

const ENEMY_DRAW_H: Record<EnemyKind, number> = {
  slime: 27,
  imp: 29,
  yeti: 38,
  thug: 42,
  knight: 44,
};

const BOSS_GLOW_COLOR: Record<BossKind, string> = {
  obsidian: 'rgba(168, 85, 247, 0.36)',
  crimson: 'rgba(249, 115, 22, 0.38)',
  glacial: 'rgba(56, 189, 248, 0.36)',
  golden: 'rgba(250, 204, 21, 0.36)',
  emerald: 'rgba(74, 222, 128, 0.34)',
};

export function makeChain(n: number, segLen: number, x: number, y: number): VerletNode[] {
  return Array.from({ length: n }, (_, i) => ({
    x: x - i * segLen,
    y,
    px: x - i * segLen,
    py: y,
    len: segLen,
  }));
}

export function stepChain(
  ch: VerletNode[],
  ax: number,
  ay: number,
  windX: number,
  grav = 0.22,
  damp = 0.92,
  iters = 4
): void {
  ch[0].x = ch[0].px = ax;
  ch[0].y = ch[0].py = ay;
  for (let i = 1; i < ch.length; i++) {
    const p = ch[i];
    const vx = (p.x - p.px) * damp;
    const vy = (p.y - p.py) * damp;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + windX;
    p.y += vy + grav;
  }
  for (let k = 0; k < iters; k++) {
    for (let i = 1; i < ch.length; i++) {
      const a = ch[i - 1];
      const b = ch[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - b.len) / d;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.5;
        a.y += dy * diff * 0.5;
        b.x -= dx * diff * 0.5;
        b.y -= dy * diff * 0.5;
      }
    }
  }
}

export function computeCraigFootTargets(
  P: PlayerState,
  groundY: number
): {
  lx: number;
  ly: number;
  rx: number;
  ry: number;
  leftPlanted: boolean;
  rightPlanted: boolean;
} {
  const cx = P.x + P.w * 0.5;
  const footBaseY = P.y + P.h;
  const speed = Math.abs(P.vx);

  if (!P.onGround || speed <= 0.3) {
    return {
      lx: cx - 8,
      ly: Math.min(groundY, footBaseY),
      rx: cx + 8,
      ry: Math.min(groundY, footBaseY),
      leftPlanted: P.onGround,
      rightPlanted: P.onGround,
    };
  }

  const sL = Math.sin(P.stridePhase);
  const sR = Math.sin(P.stridePhase + Math.PI);
  return {
    lx: cx - 10 * P.facing,
    ly: groundY,
    rx: cx + 10 * P.facing,
    ry: groundY,
    leftPlanted: sL <= 0.08,
    rightPlanted: sR <= 0.08,
  };
}

export function getMountedHornTip(P: PlayerState): { x: number; y: number } {
  const sprite = getHeroSprite();
  const drawW = sprite ? HERO_DRAW_H * sprite.aspect : 66;
  const cx = P.x + P.w * 0.5;
  const bottomY = P.y + P.h;
  return {
    x: cx + P.facing * (drawW * 0.44),
    y: bottomY - HERO_DRAW_H * 0.81,
  };
}

export function getBossHornTip(boss: BossState): { x: number; y: number } {
  const dir = boss.vx >= 0 ? 1 : -1;
  const sprite = getBossSprite(boss.kind);
  const drawW = sprite ? BOSS_DRAW_H * sprite.aspect : 76;
  const cx = boss.x + boss.w * 0.5;
  const bottomY = boss.y + boss.h;
  return {
    x: cx + dir * (drawW * 0.36),
    y: bottomY - BOSS_DRAW_H * 0.86,
  };
}

function drawSpriteGrounded(
  ctx: CanvasRenderingContext2D,
  sprite: ProcessedSprite,
  cx: number,
  bottomY: number,
  targetH: number,
  flipX: 1 | -1,
  tiltRad = 0,
  flashAlpha = 0
): void {
  const drawW = targetH * sprite.aspect;
  ctx.save();
  ctx.translate(cx, bottomY);
  if (tiltRad !== 0) {
    ctx.rotate(tiltRad);
  }
  ctx.scale(flipX, 1);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sprite.canvas, -drawW * 0.5, -targetH, drawW, targetH);

  if (flashAlpha > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 240, 210, ${flashAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(0, -targetH * 0.48, drawW * 0.36, targetH * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawMountedHero(
  ctx: CanvasRenderingContext2D,
  P: PlayerState,
  camX: number,
  camY: number,
  groundY: number,
  rushing: boolean
): void {
  if (P.invuln > 0 && Math.floor(P.invuln / 3) % 2 === 1 && !rushing) {
    return;
  }

  const worldCx = P.x + P.w * 0.5;
  const sx = worldCx - camX;
  const bottomY = P.y + P.h;
  const sy = bottomY - camY;

  drawContactShadow(ctx, worldCx, bottomY, groundY, 21, camX, camY);

  const sprite = getHeroSprite();
  if (!sprite) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 24, 32, 0.75)';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 20, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (rushing || P.overcharge > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(sx, sy - 24, 4, sx - P.facing * 8, sy - 24, rushing ? 46 : 36);
    rg.addColorStop(0, rushing ? 'rgba(125, 211, 252, 0.46)' : 'rgba(250, 204, 21, 0.3)');
    rg.addColorStop(0.55, rushing ? 'rgba(192, 132, 252, 0.2)' : 'rgba(56, 189, 248, 0.14)');
    rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(sx - P.facing * 6, sy - 24, 42, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const airTilt = !P.onGround ? Math.max(-0.1, Math.min(0.1, P.vy * 0.011 * P.facing)) : 0;
  const sprintTilt = rushing ? P.facing * 0.04 : 0;
  drawSpriteGrounded(ctx, sprite, sx, sy, HERO_DRAW_H, P.facing, airTilt + sprintTilt, 0);

  if (P.throwAnim > 0) {
    const tip = getMountedHornTip(P);
    const tx = tip.x - camX;
    const ty = tip.y - camY;
    const t = P.throwAnim / 11;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(tx, ty, 0.5, tx, ty, 16 * t + 4);
    fg.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * t).toFixed(2)})`);
    fg.addColorStop(
      0.4,
      P.overcharge > 0
        ? `rgba(250, 204, 21, ${(0.82 * t).toFixed(2)})`
        : `rgba(125, 211, 252, ${(0.75 * t).toFixed(2)})`
    );
    fg.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(tx, ty, 16 * t + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyState,
  camX: number,
  camY: number,
  groundY: number
): void {
  if (!e.alive) return;
  const sx = e.x - camX;
  const sy = e.y - camY;
  if (sx < -64 || sx > 544 || sy < -64 || sy > 334) return;

  const worldCx = e.x + e.w * 0.5;
  const cx = worldCx - camX;
  const bottomY = e.y + e.h;
  const drawBottomY = bottomY - camY;
  const dir: 1 | -1 = e.vx >= 0 ? 1 : -1;
  const targetH = ENEMY_DRAW_H[e.kind] || 32;

  drawContactShadow(ctx, worldCx, bottomY, groundY, targetH * 0.42, camX, camY);

  const sprite = getEnemySprite(e.kind);
  if (!sprite) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 26, 0.7)';
    ctx.beginPath();
    ctx.ellipse(cx, drawBottomY - targetH * 0.4, targetH * 0.4, targetH * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  drawSpriteGrounded(
    ctx,
    sprite,
    cx,
    drawBottomY,
    targetH,
    dir,
    0,
    e.hitFlash > 0 ? 0.55 : 0
  );
}

export function drawBoss(
  ctx: CanvasRenderingContext2D,
  boss: BossState,
  camX: number,
  camY: number,
  groundY: number
): void {
  if (!boss.alive) return;
  const worldCx = boss.x + boss.w * 0.5;
  const cx = worldCx - camX;
  const bottomY = boss.y + boss.h;
  const drawBottomY = bottomY - camY;
  if (cx < -90 || cx > 570 || drawBottomY < -20 || drawBottomY > 360) return;

  const dir: 1 | -1 = boss.vx >= 0 ? 1 : -1;
  drawContactShadow(ctx, worldCx, bottomY, groundY, 27, camX, camY);

  const sprite = getBossSprite(boss.kind);
  if (!sprite) {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 14, 22, 0.8)';
    ctx.fillRect(cx - 24, drawBottomY - BOSS_DRAW_H, 48, BOSS_DRAW_H);
    ctx.restore();
    return;
  }

  // Boss aura around rival unicorn
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ag = ctx.createRadialGradient(cx, drawBottomY - 30, 4, cx, drawBottomY - 30, 44);
  ag.addColorStop(0, BOSS_GLOW_COLOR[boss.kind]);
  ag.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ag;
  ctx.beginPath();
  ctx.arc(cx, drawBottomY - 30, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const chargeTilt = boss.action === 'charge' ? dir * 0.06 : 0;
  // Rival unicorn boss photos naturally face LEFT (-1), so flipX = -dir
  drawSpriteGrounded(
    ctx,
    sprite,
    cx,
    drawBottomY,
    BOSS_DRAW_H,
    (-dir) as 1 | -1,
    chargeTilt,
    boss.hitFlash > 0 ? 0.6 : 0
  );
}

export function drawChest(
  ctx: CanvasRenderingContext2D,
  chest: ChestState,
  camX: number,
  camY: number,
  groundY: number
): void {
  const worldCx = chest.x + chest.w * 0.5;
  const cx = worldCx - camX;
  const bottomY = chest.y + chest.h;
  const drawBottomY = bottomY - camY;
  if (cx < -48 || cx > 528 || drawBottomY < -20 || drawBottomY > 310) return;

  drawContactShadow(ctx, worldCx, bottomY, groundY, 14, camX, camY);

  if (!chest.opened) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tg = ctx.createRadialGradient(cx, drawBottomY - 12, 2, cx, drawBottomY - 12, 24);
    tg.addColorStop(0, 'rgba(250, 204, 21, 0.34)');
    tg.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(cx, drawBottomY - 12, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const sprite = getChestSprite();
  if (!sprite) {
    ctx.save();
    ctx.fillStyle = chest.opened ? '#44403C' : '#92400E';
    ctx.fillRect(cx - 12, drawBottomY - 18, 24, 18);
    ctx.restore();
    return;
  }

  ctx.save();
  if (chest.opened) {
    ctx.globalAlpha = 0.45;
  }
  drawSpriteGrounded(ctx, sprite, cx, drawBottomY, CHEST_DRAW_H, 1, 0, 0);
  ctx.restore();
}
