import { getLevelConfig } from './levels';
import { PowerupKind } from './types';

let ac: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;
let reverbNode: ConvolverNode | null = null;
let reverbSend: GainNode | null = null;
let masterGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicEnabled = true;
let musicStep = 0;
let lastMusicTick = -999;
let pendingBiomeLvl = 1;

function autoCleanup(node: AudioScheduledSourceNode, toDisconnect: AudioNode[]): void {
  node.onended = () => {
    for (let i = 0; i < toDisconnect.length; i++) {
      try {
        toDisconnect[i].disconnect();
      } catch {
        // ignore already disconnected nodes
      }
    }
  };
}

export function getAC(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ac = new AudioCtx();
    } catch {
      return null;
    }
  }
  return ac;
}

export function resumeAudio(): void {
  try {
    const a = ensureAudioFX();
    if (!a) return;
    if (a.state === 'suspended') {
      a.resume()
        .then(() => {
          setBiomeAudio(pendingBiomeLvl);
        })
        .catch(() => {});
    }
  } catch {
    // ignore browser audio restriction
  }
}

export function ensureAudioFX(): AudioContext | null {
  const a = getAC();
  if (!a) return null;
  if (noiseBuf && reverbNode && reverbSend && masterGain && musicGain) return a;

  try {
    masterGain = a.createGain();
    masterGain.gain.value = 0.85;
    masterGain.connect(a.destination);

    musicGain = a.createGain();
    musicGain.gain.value = musicEnabled ? 0.16 : 0;

    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) {
      nd[i] = Math.random() * 2 - 1;
    }

    reverbNode = a.createConvolver();
    reverbNode.normalize = false;
    reverbSend = a.createGain();
    reverbSend.gain.value = 0.28;
    reverbSend.connect(reverbNode);
    reverbNode.connect(masterGain);

    musicGain.connect(masterGain);
    musicGain.connect(reverbSend);
    setBiomeAudio(pendingBiomeLvl);
  } catch {
    return null;
  }

  return a;
}

export function setBiomeReverb(decaySec: number, preDelayMs: number, wet: number): void {
  try {
    const a = ac ? ensureAudioFX() : null;
    if (!a || !reverbNode || !reverbSend) return;
    const sr = a.sampleRate;
    const pd = Math.round((sr * preDelayMs) / 1000);
    const tail = Math.max(1, Math.round(sr * decaySec));
    const ir = a.createBuffer(2, pd + tail, sr);
    const k = Math.log(1000) / tail;
    let energy = 0;

    for (let ch = 0; ch < 2; ch++) {
      const out = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < tail; i++) {
        const w = (Math.random() * 2 - 1) * Math.exp(-k * i);
        lp += (w - lp) * (0.28 - 0.18 * (i / tail));
        out[pd + i] = lp;
        energy += lp * lp;
      }
    }

    const scale = 1 / Math.sqrt(Math.max(energy / 2, 1e-6));
    for (let ch = 0; ch < 2; ch++) {
      const out = ir.getChannelData(ch);
      for (let i = pd; i < out.length; i++) {
        out[i] *= scale;
      }
    }

    reverbNode.buffer = ir;
    reverbSend.gain.value = wet;
  } catch {
    // ignore audio setup errors
  }
}

export function setBiomeAudio(lvl: number): void {
  pendingBiomeLvl = lvl;
  if (!ac) return;
  const cfg = getLevelConfig(lvl).reverb;
  setBiomeReverb(cfg.decay, cfg.preDelayMs, cfg.wet);
}

export function playFootstep(lvl: number): void {
  const a = ensureAudioFX();
  if (!a || !noiseBuf || !masterGain || !reverbSend || a.state !== 'running') return;
  const bId = getLevelConfig(lvl).biomeId;
  const t = a.currentTime;
  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  const cfg = [
    { ty: 'bandpass' as BiquadFilterType, fq: 1600, q: 1.4, d: 0.055, v: 0.07 },
    { ty: 'highpass' as BiquadFilterType, fq: 900, q: 1.8, d: 0.04, v: 0.09 },
    { ty: 'bandpass' as BiquadFilterType, fq: 2400, q: 0.9, d: 0.08, v: 0.08 },
    { ty: 'lowpass' as BiquadFilterType, fq: 650, q: 3.0, d: 0.09, v: 0.1 },
    { ty: 'highpass' as BiquadFilterType, fq: 700, q: 2.2, d: 0.045, v: 0.1 },
  ][bId - 1];

  src.buffer = noiseBuf;
  src.playbackRate.value = 0.85 + Math.random() * 0.3;
  f.type = cfg.ty;
  f.frequency.setValueAtTime(cfg.fq * (0.9 + Math.random() * 0.2), t);
  f.Q.value = cfg.q;

  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(cfg.v, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.001, t + cfg.d);

  src.connect(f);
  f.connect(g);
  g.connect(masterGain);
  g.connect(reverbSend);
  autoCleanup(src, [src, f, g]);
  src.start(t, Math.random() * 1.2, cfg.d + 0.02);
}

export function sfxJump(isDouble: boolean): void {
  const a = ensureAudioFX();
  if (!a || !noiseBuf || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;

  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const ng = a.createGain();
  src.buffer = noiseBuf;
  src.playbackRate.value = isDouble ? 1.25 : 1.0;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(isDouble ? 900 : 520, t);
  f.frequency.exponentialRampToValueAtTime(isDouble ? 2400 : 1500, t + 0.09);
  f.Q.value = 1.6;
  ng.gain.setValueAtTime(0.001, t);
  ng.gain.linearRampToValueAtTime(0.09, t + 0.01);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  src.connect(f);
  f.connect(ng);
  ng.connect(masterGain);
  ng.connect(reverbSend);
  autoCleanup(src, [src, f, ng]);
  src.start(t, Math.random() * 0.9, 0.13);

  const osc = a.createOscillator();
  const og = a.createGain();
  osc.type = isDouble ? 'sine' : 'triangle';
  const baseF = isDouble ? 390 : 210;
  osc.frequency.setValueAtTime(baseF * (0.96 + Math.random() * 0.08), t);
  osc.frequency.exponentialRampToValueAtTime(baseF * 1.85, t + 0.1);
  og.gain.setValueAtTime(0.001, t);
  og.gain.linearRampToValueAtTime(isDouble ? 0.07 : 0.055, t + 0.008);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(og);
  og.connect(masterGain);
  og.connect(reverbSend);
  autoCleanup(osc, [osc, og]);
  osc.start(t);
  osc.stop(t + 0.13);
}

export function sfxLand(lvl: number, impactSpeed: number): void {
  const a = ensureAudioFX();
  if (!a || !noiseBuf || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;
  const strength = Math.min(1, Math.max(0.25, impactSpeed / 9));

  const thump = a.createOscillator();
  const tg = a.createGain();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(118 + Math.random() * 14, t);
  thump.frequency.exponentialRampToValueAtTime(42, t + 0.09);
  tg.gain.setValueAtTime(0.001, t);
  tg.gain.linearRampToValueAtTime(0.14 * strength, t + 0.005);
  tg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  thump.connect(tg);
  tg.connect(masterGain);
  tg.connect(reverbSend);
  autoCleanup(thump, [thump, tg]);
  thump.start(t);
  thump.stop(t + 0.12);

  playFootstep(lvl);
}

export function sfxHornBlast(): void {
  const a = ensureAudioFX();
  if (!a || !noiseBuf || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;

  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = noiseBuf;
  src.playbackRate.value = 1.35 + Math.random() * 0.2;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(3400, t);
  f.frequency.exponentialRampToValueAtTime(750, t + 0.14);
  f.Q.value = 2.6;
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.11, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  src.connect(f);
  f.connect(g);
  g.connect(masterGain);
  g.connect(reverbSend);
  autoCleanup(src, [src, f, g]);
  src.start(t, Math.random() * 0.8, 0.16);

  const osc = a.createOscillator();
  const og = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1280 + Math.random() * 120, t);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.12);
  og.gain.setValueAtTime(0.075, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
  osc.connect(og);
  og.connect(masterGain);
  og.connect(reverbSend);
  autoCleanup(osc, [osc, og]);
  osc.start(t);
  osc.stop(t + 0.14);
}

export function sfxHitEnemy(defeated = false): void {
  const a = ensureAudioFX();
  if (!a || !noiseBuf || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;

  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = noiseBuf;
  src.playbackRate.value = 0.8 + Math.random() * 0.3;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(220, t + 0.12);
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
  src.connect(f);
  f.connect(g);
  g.connect(masterGain);
  g.connect(reverbSend);
  autoCleanup(src, [src, f, g]);
  src.start(t, Math.random() * 0.8, 0.14);

  const osc = a.createOscillator();
  const og = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(defeated ? 320 : 180, t);
  osc.frequency.exponentialRampToValueAtTime(defeated ? 520 : 85, t + 0.11);
  og.gain.setValueAtTime(0.09, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  osc.connect(og);
  og.connect(masterGain);
  og.connect(reverbSend);
  autoCleanup(osc, [osc, og]);
  osc.start(t);
  osc.stop(t + 0.13);
}

export function sfxPlayerHurt(): void {
  const a = ensureAudioFX();
  if (!a || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;

  const osc = a.createOscillator();
  const g = a.createGain();
  const f = a.createBiquadFilter();
  osc.type = 'sawtooth';
  f.type = 'lowpass';
  f.frequency.setValueAtTime(620, t);
  f.frequency.exponentialRampToValueAtTime(140, t + 0.22);
  osc.frequency.setValueAtTime(195, t);
  osc.frequency.exponentialRampToValueAtTime(72, t + 0.22);
  g.gain.setValueAtTime(0.14, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
  osc.connect(f);
  f.connect(g);
  g.connect(masterGain);
  g.connect(reverbSend);
  autoCleanup(osc, [osc, f, g]);
  osc.start(t);
  osc.stop(t + 0.25);
}

export function sfxPowerup(kind: PowerupKind): void {
  const a = ensureAudioFX();
  if (!a || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;
  const notes =
    kind === 'rush'
      ? [523.25, 659.25, 783.99, 1046.5]
      : kind === 'heart'
        ? [440, 554.37, 659.25]
        : [587.33, 739.99, 880];

  notes.forEach((freq, idx) => {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = 'sine';
    const st = t + idx * 0.055;
    osc.frequency.setValueAtTime(freq, st);
    g.gain.setValueAtTime(0.001, st);
    g.gain.linearRampToValueAtTime(0.09, st + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
    osc.connect(g);
    g.connect(masterGain!);
    g.connect(reverbSend!);
    autoCleanup(osc, [osc, g]);
    osc.start(st);
    osc.stop(st + 0.3);
  });
}

export function sfxRushStart(): void {
  const a = ensureAudioFX();
  if (!a || !noiseBuf || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;

  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  src.buffer = noiseBuf;
  f.type = 'bandpass';
  f.frequency.setValueAtTime(380, t);
  f.frequency.exponentialRampToValueAtTime(2200, t + 0.22);
  f.Q.value = 1.2;
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.15, t + 0.04);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  src.connect(f);
  f.connect(g);
  g.connect(masterGain);
  g.connect(reverbSend);
  autoCleanup(src, [src, f, g]);
  src.start(t, 0.2, 0.4);

  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const osc = a.createOscillator();
    const og = a.createGain();
    osc.type = 'triangle';
    const st = t + i * 0.035;
    osc.frequency.setValueAtTime(freq, st);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, st + 0.28);
    og.gain.setValueAtTime(0.001, st);
    og.gain.linearRampToValueAtTime(0.06, st + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
    osc.connect(og);
    og.connect(masterGain!);
    og.connect(reverbSend!);
    autoCleanup(osc, [osc, og]);
    osc.start(st);
    osc.stop(st + 0.34);
  });
}

export function sfxBossHit(): void {
  sfxHitEnemy(false);
  const a = ensureAudioFX();
  if (!a || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(52, t + 0.24);
  g.gain.setValueAtTime(0.15, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(g);
  g.connect(masterGain);
  g.connect(reverbSend);
  autoCleanup(osc, [osc, g]);
  osc.start(t);
  osc.stop(t + 0.26);
}

export function sfxVictory(): void {
  const a = ensureAudioFX();
  if (!a || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;
  const fanfare = [392, 523.25, 659.25, 783.99, 1046.5];
  fanfare.forEach((freq, i) => {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = 'triangle';
    const st = t + i * 0.11;
    osc.frequency.setValueAtTime(freq, st);
    g.gain.setValueAtTime(0.001, st);
    g.gain.linearRampToValueAtTime(0.1, st + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, st + 0.55);
    osc.connect(g);
    g.connect(masterGain!);
    g.connect(reverbSend!);
    autoCleanup(osc, [osc, g]);
    osc.start(st);
    osc.stop(st + 0.58);
  });
}

export function sfxChestOpen(): void {
  const a = ensureAudioFX();
  if (!a || !masterGain || !reverbSend || a.state !== 'running') return;
  const t = a.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = 'triangle';
    const st = t + i * 0.045;
    osc.frequency.setValueAtTime(freq, st);
    g.gain.setValueAtTime(0.001, st);
    g.gain.linearRampToValueAtTime(0.09, st + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
    osc.connect(g);
    g.connect(masterGain!);
    g.connect(reverbSend!);
    autoCleanup(osc, [osc, g]);
    osc.start(st);
    osc.stop(st + 0.36);
  });
}

export function sfxDialogueBlip(): void {
  const a = ensureAudioFX();
  if (!a || !masterGain || a.state !== 'running') return;
  const t = a.currentTime;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(480 + Math.random() * 90, t);
  g.gain.setValueAtTime(0.025, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
  osc.connect(g);
  g.connect(masterGain);
  autoCleanup(osc, [osc, g]);
  osc.start(t);
  osc.stop(t + 0.04);
}

export function toggleMusic(): boolean {
  musicEnabled = !musicEnabled;
  const a = ensureAudioFX();
  if (a && musicGain) {
    musicGain.gain.setTargetAtTime(musicEnabled ? 0.16 : 0, a.currentTime, 0.04);
  }
  return musicEnabled;
}

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

const BIOME_SCALES: Record<number, number[]> = {
  1: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  2: [196.0, 207.65, 246.94, 293.66, 311.13, 392.0],
  3: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
  4: [196.0, 233.08, 261.63, 277.18, 293.66, 349.23],
  5: [146.83, 174.61, 207.65, 220.0, 261.63, 293.66],
};

const MELODY_PATTERN = [0, 2, 4, 3, 5, 2, 1, 4];

export function tickMusic(lvl: number, fc: number): void {
  if (!musicEnabled) return;
  const a = getAC();
  if (!a || a.state !== 'running' || !musicGain) return;
  if (fc < lastMusicTick) lastMusicTick = fc - 18;
  if (fc - lastMusicTick < 18) return;
  lastMusicTick = fc;

  const bId = getLevelConfig(lvl).biomeId;
  const scale = BIOME_SCALES[bId] || BIOME_SCALES[1];
  const idx = MELODY_PATTERN[musicStep % MELODY_PATTERN.length];
  const bassFreq = scale[0] * 0.5;
  const noteFreq = scale[idx];
  const t = a.currentTime;

  const osc = a.createOscillator();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  osc.type = bId === 5 || bId === 2 ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(noteFreq, t);
  f.type = 'lowpass';
  f.frequency.setValueAtTime(1400, t);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.18, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
  osc.connect(f);
  f.connect(g);
  g.connect(musicGain);
  autoCleanup(osc, [osc, f, g]);
  osc.start(t);
  osc.stop(t + 0.38);

  if (musicStep % 4 === 0) {
    const bass = a.createOscillator();
    const bg = a.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(bassFreq, t);
    bg.gain.setValueAtTime(0.001, t);
    bg.gain.linearRampToValueAtTime(0.24, t + 0.04);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    bass.connect(bg);
    bg.connect(musicGain);
    autoCleanup(bass, [bass, bg]);
    bass.start(t);
    bass.stop(t + 0.88);
  }

  musicStep++;
}
