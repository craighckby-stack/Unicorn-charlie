import { getLevelConfig, H, W } from './levels';
import { BossState, FxQuality, GlitterStar, PlayerState, PowerupState, ProjectileState } from './types';

const vignetteCv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
if (vignetteCv) {
  vignetteCv.width = W;
  vignetteCv.height = H;
  const vctx = vignetteCv.getContext('2d');
  if (vctx) {
    const vig = vctx.createRadialGradient(W * 0.5, H * 0.48, H * 0.42, W * 0.5, H * 0.5, W * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,12,0.38)');
    vctx.fillStyle = vig;
    vctx.fillRect(0, 0, W, H);
  }
}

export interface LightSourcePoint {
  x: number;
  y: number;
  r: number;
  alpha?: number;
  tint?: string;
}

export function drawContactShadow(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wyBottom: number,
  groundY: number,
  baseRadiusX: number,
  camX: number,
  camY = 0
): void {
  const dist = Math.max(0, groundY - wyBottom);
  if (dist > 95) return;
  const t = Math.max(0, 1 - dist / 95);
  const rx = Math.max(2, baseRadiusX * (0.42 + 0.6 * t));
  const ry = Math.max(1.1, rx * 0.28);
  const sx = wx - camX;
  const sy = groundY - camY + 1;
  if (sx < -40 || sx > W + 40 || sy < -20 || sy > H + 20) return;
  ctx.save();
  ctx.fillStyle = `rgba(4, 6, 12, ${(0.48 * t * t).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const LIGHT_SCRIMS = [
  'rgba(220, 235, 255, 0.04)',
  'rgba(32, 10, 12, 0.22)',
  'rgba(18, 34, 64, 0.14)',
  'rgba(24, 10, 32, 0.20)',
  'rgba(6, 8, 22, 0.28)',
];

export function drawLighting(
  ctx: CanvasRenderingContext2D,
  level: number,
  camX: number,
  camY: number,
  P: PlayerState,
  fb: ProjectileState[],
  _stars: GlitterStar[],
  _pus: PowerupState[],
  _boss: BossState,
  extraLights: LightSourcePoint[],
  fxQuality: FxQuality
): void {
  const L = getLevelConfig(level);
  const bId = L.biomeId;

  ctx.save();

  // 1. Lightweight biome atmospheric tint + unique stage color grade
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = LIGHT_SCRIMS[bId - 1] || LIGHT_SCRIMS[0];
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = L.colorGrade;
  ctx.fillRect(0, 0, W, H);

  // Underground depth darkening when descending into deep vaults
  if (camY > 60) {
    const depthAlpha = Math.min(0.28, ((camY - 60) / 140) * 0.28);
    ctx.fillStyle = `rgba(4, 6, 12, ${depthAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }

  // 2. Additive emissive hero halo, projectile lights, chest glints, and optional god rays
  ctx.globalCompositeOperation = 'lighter';

  const uniHaloR = P.rush > 0 ? 74 : P.overcharge > 0 ? 52 : 36;
  const uhx = P.x + P.w * 0.5 - camX;
  const uhy = P.y + P.h * 0.45 - camY;
  const uhg = ctx.createRadialGradient(uhx, uhy, 2, uhx, uhy, uniHaloR);
  uhg.addColorStop(
    0,
    P.rush > 0
      ? 'rgba(125, 211, 252, 0.26)'
      : P.overcharge > 0
        ? 'rgba(250, 204, 21, 0.22)'
        : 'rgba(192, 132, 252, 0.11)'
  );
  uhg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = uhg;
  ctx.beginPath();
  ctx.arc(uhx, uhy, uniHaloR, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < fb.length; i++) {
    const f = fb[i];
    const lx = f.x - camX;
    const ly = f.y - camY;
    if (lx < -40 || lx > W + 40 || ly < -40 || ly > H + 40) continue;
    const fg = ctx.createRadialGradient(lx, ly, 1, lx, ly, f.kind === 'hornBlast' ? 28 : 20);
    fg.addColorStop(
      0,
      f.tint ? f.tint : f.kind === 'hornBlast' ? 'rgba(125, 211, 252, 0.26)' : 'rgba(192, 132, 252, 0.22)'
    );
    fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(lx, ly, f.kind === 'hornBlast' ? 28 : 20, 0, Math.PI * 2);
    ctx.fill();
  }

  if (fxQuality === 'high') {
    const shaftBase = bId === 1 ? 0.05 : bId === 5 ? 0.045 : 0.025;
    const shaftColor =
      bId === 2
        ? '255, 115, 45'
        : bId === 4
          ? '145, 255, 110'
          : bId === 5
            ? '195, 210, 255'
            : '245, 250, 230';
    ctx.fillStyle = `rgba(${shaftColor}, ${shaftBase})`;
    for (let i = 0; i < 3; i++) {
      const sx0 =
        (((i * 220 - camX * 0.25) % (W + 180)) + (W + 180)) % (W + 180) - 90;
      ctx.beginPath();
      ctx.moveTo(sx0, 0);
      ctx.lineTo(sx0 + 52, 0);
      ctx.lineTo(sx0 - 34, H);
      ctx.lineTo(sx0 - 98, H);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < extraLights.length; i++) {
      const el = extraLights[i];
      if (!el.tint) continue;
      const lx = el.x - camX;
      const ly = el.y - camY;
      if (lx < -70 || lx > W + 70 || ly < -70 || ly > H + 70) continue;
      const r = el.r * 0.45;
      const bg = ctx.createRadialGradient(lx, ly, 1, lx, ly, r);
      bg.addColorStop(0, el.tint);
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Subtle cinematic optical vignette framing (pre-baked offscreen)
  ctx.globalCompositeOperation = 'source-over';
  if (vignetteCv) {
    ctx.drawImage(vignetteCv, 0, 0, W, H);
  }

  ctx.restore();
}
