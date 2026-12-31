import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flame,
  Heart,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { VirtualKey, WonderCraigEngine } from './game/engine';
import { LV, TOTAL_LEVELS } from './game/levels';
import { HudSnapshot } from './game/types';

const MILESTONE_STAGES = [1, 100, 250, 500, 666];

const INITIAL_HUD: HudSnapshot = {
  status: 'TITLE',
  level: 1,
  totalLevels: TOTAL_LEVELS,
  levelName: LV[0].name,
  levelSubtitle: LV[0].subtitle,
  hp: 5,
  maxHp: 5,
  score: 0,
  rushEnergy: 100,
  maxRushEnergy: 100,
  rushing: false,
  overchargeSec: 0,
  chestsOpened: 0,
  chestsTotal: LV[0].chests.length,
  progressPct: 0,
  bossHp: null,
  bossMaxHp: null,
  bossName: null,
  bossTitle: null,
  dialogue: null,
  musicOn: true,
  fxQuality: 'high',
};

function clampStage(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(n)));
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WonderCraigEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [selectedStartLevel, setSelectedStartLevel] = useState(1);
  const [stageInput, setStageInput] = useState('1');
  const [pauseStageInput, setPauseStageInput] = useState('1');

  const activePointersRef = useRef<Record<VirtualKey, Set<number>>>({
    left: new Set(),
    right: new Set(),
    jump: new Set(),
    axe: new Set(),
    rush: new Set(),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new WonderCraigEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    const handleResize = () => engine.resizeCanvas();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hud.status === 'TITLE') {
      setSelectedStartLevel(hud.level);
      setStageInput(String(hud.level));
    }
    if (hud.status === 'PAUSED') {
      setPauseStageInput(String(hud.level));
    }
  }, [hud.status, hud.level]);

  useEffect(() => {
    if (hud.status !== 'PLAYING') {
      (Object.keys(activePointersRef.current) as VirtualKey[]).forEach((k) => {
        if (activePointersRef.current[k].size > 0) {
          activePointersRef.current[k].clear();
          engineRef.current?.setVirtualKey(k, false);
        }
      });
    }
  }, [hud.status]);

  const selectTitleStage = (next: number) => {
    const clamped = clampStage(next);
    setSelectedStartLevel(clamped);
    setStageInput(String(clamped));
    engineRef.current?.previewLevel(clamped);
  };

  const jumpPauseStage = (next: number) => {
    const clamped = clampStage(next);
    setPauseStageInput(String(clamped));
    engineRef.current?.loadLevel(clamped, true);
    canvasRef.current?.focus();
  };

  const releaseTouchPointer = (key: VirtualKey, pointerId: number) => {
    const set = activePointersRef.current[key];
    if (set.delete(pointerId) && set.size === 0) {
      engineRef.current?.setVirtualKey(key, false);
    }
  };

  const bindTouchKey = (key: VirtualKey) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
      const set = activePointersRef.current[key];
      const wasEmpty = set.size === 0;
      set.add(e.pointerId);
      if (wasEmpty) {
        engineRef.current?.setVirtualKey(key, true);
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      releaseTouchPointer(key, e.pointerId);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      releaseTouchPointer(key, e.pointerId);
    },
    onLostPointerCapture: (e: React.PointerEvent<HTMLButtonElement>) => {
      releaseTouchPointer(key, e.pointerId);
    },
  });

  const portraitAccent =
    hud.dialogue?.portrait === 'unicorn'
      ? 'border-sky-400/50 bg-sky-950/60 text-sky-200'
      : hud.dialogue?.portrait === 'boss'
        ? 'border-purple-400/50 bg-purple-950/70 text-purple-200'
        : hud.dialogue?.portrait === 'vendor'
          ? 'border-lime-400/50 bg-lime-950/60 text-lime-200'
          : 'border-amber-400/50 bg-amber-950/60 text-amber-200';

  return (
    <div
      onPointerDown={() => {
        if (hud.status === 'PLAYING') {
          canvasRef.current?.focus();
        }
      }}
      className="min-h-screen w-full bg-[#0b0d12] text-stone-100 flex flex-col items-center justify-center px-2.5 py-2 sm:px-6 sm:py-4"
    >
      <div className="w-full max-w-[960px] flex flex-col gap-2 sm:gap-3">
        {/* Top Control & Telemetry Bar (#bar) */}
        <header
          id="bar"
          className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 px-2.5 py-1.5 sm:px-4 sm:py-2.5 bg-[#12151e] border border-white/10 rounded-lg"
        >
          {/* Zone 1: Brand & Current Stage */}
          <div className="flex items-baseline gap-2.5 sm:gap-3 min-w-0">
            <h1 className="font-display text-sm sm:text-lg font-bold tracking-wide text-stone-100 whitespace-nowrap shrink-0">
              Unicorn @ charlie
            </h1>
            <span className="hidden md:inline text-xs text-stone-400 truncate">
              Stage {hud.level}/{hud.totalLevels} <span aria-hidden="true">·</span> {hud.levelName}
            </span>
          </div>

          {/* Zone 2: Clean Unboxed Meters */}
          <div className="flex items-center gap-2.5 sm:gap-4 text-xs font-mono-num">
            <div className="flex items-center gap-1.5" aria-label={`Health ${hud.hp} of ${hud.maxHp}`}>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: hud.maxHp }, (_, idx) => (
                  <Heart
                    key={idx}
                    className={`w-3.5 h-3.5 ${
                      idx < hud.hp
                        ? 'fill-rose-500 text-rose-500'
                        : 'fill-stone-800 text-stone-700'
                    }`}
                  />
                ))}
              </div>
              <span className="text-stone-300">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            <div className="flex items-center gap-1.5" aria-label={`Rush Energy ${hud.rushEnergy}%`}>
              <Zap
                className={`w-3.5 h-3.5 ${
                  hud.rushing
                    ? 'text-sky-300 fill-sky-300'
                    : hud.rushEnergy >= 45
                      ? 'text-sky-400'
                      : 'text-stone-500'
                }`}
              />
              <div className="w-12 sm:w-16 h-2 bg-stone-800 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all duration-75 ${
                    hud.rushing
                      ? 'bg-gradient-to-r from-sky-400 to-fuchsia-400'
                      : hud.rushEnergy >= 45
                        ? 'bg-sky-400'
                        : 'bg-stone-500'
                  }`}
                  style={{ width: `${hud.rushEnergy}%` }}
                />
              </div>
              <span className="text-stone-400 w-7 sm:w-8 text-right">{hud.rushEnergy}%</span>
            </div>

            <div className="flex items-center gap-2 text-stone-300">
              <span className="text-amber-300">
                Chests {hud.chestsOpened}/{hud.chestsTotal}
              </span>
              {hud.overchargeSec > 0 && (
                <span className="text-yellow-300 font-semibold">
                  2x {hud.overchargeSec}s
                </span>
              )}
            </div>

            <div className="hidden sm:flex items-center gap-2 text-stone-300">
              <span>Score {hud.score.toLocaleString()}</span>
            </div>
          </div>

          {/* Zone 3: Interactive Audio, Quality, and Pause Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.toggleMusicSetting();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md bg-white/5 hover:bg-white/10 text-stone-200 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
            >
              {hud.musicOn ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-stone-500" />
              )}
              <span>Music: {hud.musicOn ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.toggleFxQuality();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md bg-white/5 hover:bg-white/10 text-stone-200 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
              title="Toggle volumetric light shafts and particle density"
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${
                  hud.fxQuality === 'high' ? 'text-amber-400' : 'text-stone-500'
                }`}
              />
              <span>FX: {hud.fxQuality === 'high' ? 'High' : 'Low'}</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.togglePause();
              }}
              disabled={hud.status !== 'PLAYING' && hud.status !== 'PAUSED'}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium rounded-md bg-amber-500/90 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-stone-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              {hud.status === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>Pause</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Primary 960x540 (16:9) Game Stage (expands safely on mobile menus so CTAs never clip) */}
        <main
          className={`relative w-full bg-black rounded-lg overflow-hidden border border-white/12 shadow-2xl ${
            hud.status === 'PLAYING' ? 'aspect-video' : 'min-h-[410px] sm:min-h-0 aspect-video'
          }`}
        >
          <canvas
            ref={canvasRef}
            tabIndex={0}
            onPointerDown={() => {
              canvasRef.current?.focus();
            }}
            className="absolute inset-0 w-full h-full object-cover block cursor-pointer outline-none"
          />

          {/* Rival Unicorn Boss Health Bar (Every Stage Boss Encounter) */}
          {hud.bossHp !== null && hud.bossMaxHp !== null && (
            <div className="absolute top-2.5 sm:top-3 left-1/2 -translate-x-1/2 w-[min(390px,86%)] bg-black/84 border border-purple-400/35 rounded-md px-3 py-2 pointer-events-none">
              <div className="flex items-baseline justify-between gap-2 text-[11px] font-medium text-purple-100 mb-1">
                <div className="min-w-0 truncate">
                  <span className="font-display tracking-wide text-white">
                    {hud.bossName ?? 'Rival Unicorn'}
                  </span>
                  {hud.bossTitle && (
                    <span className="text-purple-300/85 ml-1.5 text-[10px]">
                      · {hud.bossTitle}
                    </span>
                  )}
                </div>
                <span className="font-mono-num shrink-0 text-purple-200">
                  {hud.bossHp}/{hud.bossMaxHp}
                </span>
              </div>
              <div className="w-full h-2 bg-purple-950 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-500 via-fuchsia-500 to-rose-500 transition-all duration-100"
                  style={{ width: `${Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Non-Blocking Story Banner */}
          {hud.status === 'PLAYING' && hud.dialogue && (
            <div
              onClick={() => {
                engineRef.current?.advanceDialogue();
                canvasRef.current?.focus();
              }}
              className="absolute inset-x-2.5 bottom-2.5 sm:inset-x-6 sm:bottom-4 bg-[#0e111a]/92 border border-white/15 rounded-lg p-2.5 sm:p-3.5 flex items-center justify-between gap-2.5 sm:gap-3 shadow-xl cursor-pointer"
            >
              <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                <div
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-md border flex items-center justify-center shrink-0 font-display font-bold text-xs sm:text-sm ${portraitAccent}`}
                >
                  {hud.dialogue.speaker.charAt(0)}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-semibold text-amber-300 mb-0.5">
                    {hud.dialogue.speaker}
                  </div>
                  <p className="text-[11px] sm:text-sm text-stone-100 leading-snug line-clamp-2 sm:line-clamp-none">
                    {hud.dialogue.text}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    engineRef.current?.skipDialogue();
                    canvasRef.current?.focus();
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-white/8 hover:bg-white/15 text-stone-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    engineRef.current?.advanceDialogue();
                    canvasRef.current?.focus();
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}

          {/* Title Screen Overlay */}
          {hud.status === 'TITLE' && (
            <div className="absolute inset-0 bg-gradient-to-t from-[#090b10]/94 via-[#090b10]/72 to-[#090b10]/32 flex flex-col items-center justify-center p-3 sm:p-5 text-center overflow-y-auto">
              <div className="max-w-xl w-full flex flex-col items-center gap-2.5 sm:gap-3.5 my-auto">
                <div>
                  <p className="text-[11px] sm:text-xs text-amber-300/90 font-medium tracking-wide mb-1">
                    666 Multi-Directional Realms · Rival Unicorn Bosses · Treasure Chests
                  </p>
                  <h2 className="font-display text-2xl sm:text-5xl font-bold text-white tracking-tight text-balance">
                    Unicorn @ charlie
                  </h2>
                  <p className="text-xs sm:text-sm text-stone-300 mt-1 sm:mt-2 max-w-lg mx-auto">
                    Ride Starlight across West, East, Sky Canopies, and Deep Crypts on 666 unique
                    worlds. Loot hidden chests and defeat each realm&apos;s rival unicorn boss.
                  </p>
                </div>

                {/* Stage 1-666 Picker */}
                <div className="w-full max-w-md bg-white/5 p-2 sm:p-2.5 rounded-lg border border-white/10 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-300">
                    <span className="font-medium truncate">
                      Stage {selectedStartLevel}/{hud.totalLevels}: {hud.levelName}
                    </span>
                    <span className="text-amber-300/90 shrink-0 hidden sm:inline">
                      {hud.chestsTotal} Chests
                    </span>
                  </div>

                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        selectTitleStage(selectedStartLevel - 10);
                      }}
                      className="px-2 py-1.5 text-[11px] font-mono-num rounded bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 cursor-pointer"
                    >
                      -10
                    </button>
                    <button
                      type="button"
                      aria-label="Previous Stage"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        selectTitleStage(selectedStartLevel - 1);
                      }}
                      className="p-1.5 rounded bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>

                    <input
                      type="number"
                      min={1}
                      max={TOTAL_LEVELS}
                      aria-label="Select Stage Number"
                      value={stageInput}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setStageInput(raw);
                        const parsed = parseInt(raw, 10);
                        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= TOTAL_LEVELS) {
                          setSelectedStartLevel(parsed);
                          engineRef.current?.previewLevel(parsed);
                        }
                      }}
                      onBlur={() => {
                        const parsed = parseInt(stageInput, 10);
                        selectTitleStage(Number.isNaN(parsed) ? selectedStartLevel : parsed);
                      }}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          const parsed = parseInt(stageInput, 10);
                          selectTitleStage(Number.isNaN(parsed) ? selectedStartLevel : parsed);
                          e.currentTarget.blur();
                        }
                      }}
                      className="w-16 text-center py-1 text-xs font-mono-num rounded bg-[#0c0f17] border border-white/20 text-white focus:outline-none focus:border-amber-400"
                    />

                    <button
                      type="button"
                      aria-label="Next Stage"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        selectTitleStage(selectedStartLevel + 1);
                      }}
                      className="p-1.5 rounded bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        selectTitleStage(selectedStartLevel + 10);
                      }}
                      className="px-2 py-1.5 text-[11px] font-mono-num rounded bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 cursor-pointer"
                    >
                      +10
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {MILESTONE_STAGES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          selectTitleStage(m);
                        }}
                        className={`px-2 py-1 text-[11px] font-mono-num rounded border transition-colors cursor-pointer ${
                          selectedStartLevel === m
                            ? 'bg-amber-400 border-amber-300 text-stone-950 font-semibold'
                            : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/12'
                        }`}
                      >
                        #{m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="hidden sm:flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-stone-400">
                  <span>Move: A / D or Arrows</span>
                  <span aria-hidden="true">·</span>
                  <span>Double Jump: Space / W</span>
                  <span aria-hidden="true">·</span>
                  <span>Horn Blast: X / J</span>
                  <span aria-hidden="true">·</span>
                  <span>Unicorn Rush: C / Shift</span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.startGame(selectedStartLevel);
                    canvasRef.current?.focus();
                  }}
                  className="min-h-[44px] px-7 py-2.5 text-sm font-semibold rounded-md bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-stone-950 transition-all cursor-pointer shadow-lg"
                >
                  Start Adventure (Stage {selectedStartLevel})
                </button>
              </div>
            </div>
          )}

          {/* Pause Modal */}
          {hud.status === 'PAUSED' && (
            <div className="absolute inset-0 bg-[#090b10]/85 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
              <div className="w-full max-w-sm bg-[#121621] border border-white/15 rounded-lg p-4 sm:p-5 flex flex-col gap-3 sm:gap-3.5 text-center my-auto">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">Game Paused</h2>
                  <p className="text-xs text-stone-400 mt-1">
                    Stage {hud.level}/{hud.totalLevels}: {hud.levelName}
                  </p>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      engineRef.current?.togglePause();
                      canvasRef.current?.focus();
                    }}
                    className="w-full py-2 text-xs font-semibold rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors cursor-pointer"
                  >
                    Resume Play
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      engineRef.current?.restartLevel();
                      canvasRef.current?.focus();
                    }}
                    className="w-full py-2 text-xs font-medium rounded-md bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 transition-colors cursor-pointer"
                  >
                    Restart Stage
                  </button>
                </div>

                <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
                  <div className="text-[11px] text-stone-400">Jump to Any Stage (1–666)</div>
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        jumpPauseStage(hud.level - 10);
                      }}
                      className="px-2 py-1 text-[11px] font-mono-num rounded bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 cursor-pointer"
                    >
                      -10
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={TOTAL_LEVELS}
                      aria-label="Jump to Stage Number"
                      value={pauseStageInput}
                      onChange={(e) => setPauseStageInput(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') {
                          const parsed = parseInt(pauseStageInput, 10);
                          if (!Number.isNaN(parsed)) {
                            jumpPauseStage(parsed);
                          }
                        }
                      }}
                      className="w-16 text-center py-1 text-xs font-mono-num rounded bg-[#0c0f17] border border-white/20 text-white focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        const parsed = parseInt(pauseStageInput, 10);
                        jumpPauseStage(Number.isNaN(parsed) ? hud.level : parsed);
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded bg-amber-400/90 hover:bg-amber-300 text-stone-950 cursor-pointer"
                    >
                      Go
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        jumpPauseStage(hud.level + 10);
                      }}
                      className="px-2 py-1 text-[11px] font-mono-num rounded bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 cursor-pointer"
                    >
                      +10
                    </button>
                  </div>
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {MILESTONE_STAGES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          jumpPauseStage(m);
                        }}
                        className={`px-2 py-1 text-[11px] font-mono-num rounded border transition-colors cursor-pointer ${
                          hud.level === m
                            ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                            : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'
                        }`}
                      >
                        #{m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stage Clear Overlay */}
          {hud.status === 'STAGE_CLEAR' && (
            <div className="absolute inset-0 bg-[#090b10]/86 flex items-center justify-center p-3 sm:p-4 text-center overflow-y-auto">
              <div className="max-w-sm w-full bg-[#121621] border border-white/15 rounded-lg p-5 sm:p-6 flex flex-col items-center gap-2.5 my-auto">
                <p className="text-xs text-emerald-400 font-medium">
                  Stage {hud.level} of {hud.totalLevels} Complete
                </p>
                <h2 className="font-display text-2xl font-bold text-white">{hud.levelName} Cleared</h2>
                <p className="text-xs font-mono-num text-amber-300">
                  Chests Looted: {hud.chestsOpened}/{hud.chestsTotal}
                </p>
                <p className="text-sm font-mono-num text-stone-300">
                  Current Score: {hud.score.toLocaleString()}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.nextStage();
                    canvasRef.current?.focus();
                  }}
                  className="mt-2 min-h-[44px] px-5 py-2 text-xs font-semibold rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors cursor-pointer"
                >
                  Enter Stage {hud.level + 1}
                </button>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {hud.status === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-[#090b10]/88 flex items-center justify-center p-3 sm:p-4 text-center overflow-y-auto">
              <div className="max-w-sm w-full bg-[#121621] border border-rose-500/25 rounded-lg p-5 sm:p-6 flex flex-col items-center gap-3 my-auto">
                <h2 className="font-display text-2xl font-bold text-rose-400">Craig Fell in Battle</h2>
                <p className="text-xs text-stone-300">
                  Stage {hud.level}/{hud.totalLevels}: {hud.levelName} · Score{' '}
                  {hud.score.toLocaleString()}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      engineRef.current?.restartLevel();
                      canvasRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry Stage</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      engineRef.current?.startGame(1);
                      canvasRef.current?.focus();
                    }}
                    className="px-4 py-2 text-xs font-medium rounded-md bg-white/8 hover:bg-white/15 text-stone-200 border border-white/10 transition-colors cursor-pointer"
                  >
                    New Run
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Victory Overlay */}
          {hud.status === 'VICTORY' && (
            <div className="absolute inset-0 bg-[#090b10]/88 flex items-center justify-center p-3 sm:p-4 text-center overflow-y-auto">
              <div className="max-w-md w-full bg-[#121621] border border-amber-400/35 rounded-lg p-5 sm:p-6 flex flex-col items-center gap-3 my-auto">
                <p className="text-xs text-amber-300 font-medium">All 666 Realms Conquered</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Victory for Unicorn @ charlie
                </h2>
                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                  Malakor, 666th Sovereign is defeated, every stolen chest is reclaimed, and Craig
                  and Starlight reign supreme across all 666 worlds!
                </p>
                <p className="text-sm font-mono-num text-amber-300 font-semibold">
                  Final Score: {hud.score.toLocaleString()}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.startGame(1);
                    canvasRef.current?.focus();
                  }}
                  className="mt-2 min-h-[44px] px-5 py-2 text-xs font-semibold rounded-md bg-amber-400 hover:bg-amber-300 text-stone-950 transition-colors cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Bottom Controls Strip & Touch Pad (Wider Thumb Spacing for Mobile) */}
        <footer className="flex flex-col sm:flex-row items-center justify-between gap-2 sm:gap-3 px-0.5 sm:px-1">
          <div className="text-xs text-stone-400 hidden sm:flex items-center gap-3 truncate">
            <span className="truncate">{hud.levelSubtitle}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">Space/W Jump · X/J Blast · C/Shift Rush · P Pause</span>
          </div>

          {/* Touch Controls (generous spacing prevents accidental simultaneous presses) */}
          <div className="flex items-center justify-between w-full sm:w-auto gap-3 sm:gap-4 touch-none select-none py-0.5">
            <div className="flex items-center gap-5 sm:gap-6">
              <button
                type="button"
                aria-label="Move Left"
                {...bindTouchKey('left')}
                className="w-12 h-12 rounded-xl bg-[#151924] active:bg-white/20 border border-white/15 flex items-center justify-center text-stone-200 cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                {...bindTouchKey('right')}
                className="w-12 h-12 rounded-xl bg-[#151924] active:bg-white/20 border border-white/15 flex items-center justify-center text-stone-200 cursor-pointer"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3.5">
              <button
                type="button"
                aria-label="Horn Blast"
                {...bindTouchKey('axe')}
                className="min-w-[46px] h-12 px-2 sm:px-3.5 rounded-xl bg-[#151924] active:bg-sky-500/30 border border-white/15 flex items-center justify-center gap-1 text-[11px] sm:text-xs font-medium text-stone-200 cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300 shrink-0" />
                <span>Blast</span>
              </button>
              <button
                type="button"
                aria-label="Unicorn Rush"
                {...bindTouchKey('rush')}
                className="min-w-[46px] h-12 px-2 sm:px-3.5 rounded-xl bg-[#151924] active:bg-sky-500/30 border border-white/15 flex items-center justify-center gap-1 text-[11px] sm:text-xs font-medium text-stone-200 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0" />
                <span>Rush</span>
              </button>
              <button
                type="button"
                aria-label="Jump"
                {...bindTouchKey('jump')}
                className="min-w-[50px] h-12 px-2.5 sm:px-4 rounded-xl bg-amber-500/90 active:bg-amber-400 text-stone-950 font-semibold text-[11px] sm:text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>Jump</span>
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
