import React from 'react';
import { 
  RotateCcw, 
  X, 
  Camera, 
  MousePointer, 
  Bot, 
  FastForward, 
  Activity, 
  Bug,
  Flame
} from 'lucide-react';
import { TRANSLATIONS, Language } from '../../../utils/translations';
import { CourtZone, TelemetryMetrics } from '../types';

interface MatchHUDProps {
  score: { player: number; opponent: number; rally: number };
  activeZone: CourtZone;
  controlMode: 'camera-motion' | 'mouse-touch' | 'dual-ai';
  simulationPace: 'normal' | 'fast' | 'hyper';
  telemetry: TelemetryMetrics;
  isDebug: boolean;
  isStandaloneGame: boolean;
  language: Language;
  targetPoints?: number;
  onToggleTargetPoints?: () => void;
  onSelectControlMode: (mode: 'camera-motion' | 'mouse-touch' | 'dual-ai') => void;
  onSetSimulationPace: (pace: 'normal' | 'fast' | 'hyper') => void;
  onResetRally: () => void;
  onExitGame?: () => void;
  onToggleDebug?: () => void;
}

export const MatchHUD: React.FC<MatchHUDProps> = ({
  score,
  activeZone,
  controlMode,
  simulationPace,
  telemetry,
  isDebug,
  isStandaloneGame,
  language,
  targetPoints = 10,
  onToggleTargetPoints,
  onSelectControlMode,
  onSetSimulationPace,
  onResetRally,
  onExitGame,
  onToggleDebug
}) => {
  const t = TRANSLATIONS[language];

  return (
    <>
      {/* Top Mode Selection & HUD Bar (Hidden in standalone game mode) */}
      {!isStandaloneGame && (
        <div
          id="hud-telemetry-bar"
          className="w-full bg-slate-900 border-2 border-slate-900 rounded-2xl p-2 sm:p-2.5 flex flex-wrap items-center justify-between gap-2 text-sm shadow-[0_4px_0_#0f172a] text-white"
        >
          {/* Left: Control Mode & Speed */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono">
              <button
                onClick={() => onSelectControlMode('camera-motion')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-black transition-all cursor-pointer ${
                  controlMode === 'camera-motion'
                    ? 'bg-amber-400 text-slate-950 border border-slate-900 shadow-[0_2px_0_#0f172a]'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Control racket with Right Hand Camera Motion"
              >
                <Camera className="w-3.5 h-3.5" />
                <span className="text-[11px]">MOTION</span>
              </button>
              <button
                onClick={() => onSelectControlMode('mouse-touch')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-black transition-all cursor-pointer ${
                  controlMode === 'mouse-touch'
                    ? 'bg-emerald-400 text-slate-950 border border-slate-900 shadow-[0_2px_0_#0f172a]'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Control racket with Mouse or Touch"
              >
                <MousePointer className="w-3.5 h-3.5" />
                <span className="text-[11px]">MOUSE</span>
              </button>
              <button
                onClick={() => onSelectControlMode('dual-ai')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-black transition-all cursor-pointer ${
                  controlMode === 'dual-ai'
                    ? 'bg-sky-400 text-slate-950 border border-slate-900 shadow-[0_2px_0_#0f172a]'
                    : 'text-slate-400 hover:text-white'
                }`}
                title="Dual AI Auto Match"
              >
                <Bot className="w-3.5 h-3.5" />
                <span className="text-[11px]">DUAL AI</span>
              </button>
            </div>

            <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
              <FastForward className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-400 text-[11px] font-mono font-bold mr-1">SPEED:</span>
              {(['normal', 'fast', 'hyper'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => onSetSimulationPace(p)}
                  className={`px-2 py-0.5 rounded-lg text-[11px] font-mono uppercase transition-all cursor-pointer ${
                    simulationPace === p
                      ? 'bg-amber-400 text-slate-950 font-black border border-slate-900 shadow-[0_2px_0_#0f172a]'
                      : 'text-slate-400 hover:text-white font-bold'
                  }`}
                >
                  {p === 'normal' ? '1.0x' : p === 'fast' ? '1.3x' : '1.6x'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 font-mono">
              <div className="flex items-center gap-2 px-2.5 py-0.5 rounded-xl bg-emerald-500 text-white font-black border border-slate-950 shadow-sm">
                <span className="text-[10px] font-black tracking-wider uppercase opacity-90">YOU</span>
                <span className="text-xl font-mono font-black leading-none">{score.player}</span>
              </div>
              <span className="px-1.5 py-0.5 rounded-md bg-white text-slate-900 border border-slate-950 font-mono font-black text-[10px] shadow-sm">
                VS
              </span>
              <div className="flex items-center gap-2 px-2.5 py-0.5 rounded-xl bg-sky-500 text-white font-black border border-slate-950 shadow-sm">
                <span className="text-xl font-mono font-black leading-none">{score.opponent}</span>
                <span className="text-[10px] font-black tracking-wider uppercase opacity-90">AI</span>
              </div>
            </div>

            <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono">
              <span className="text-slate-400 text-[10px] font-black hidden sm:inline mr-0.5">AIM:</span>
              {(['left', 'mid', 'right'] as const).map((zone) => (
                <span
                  key={zone}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-black transition-all duration-150 ${
                    activeZone === zone
                      ? `shadow-[0_2px_0_#0f172a] scale-105 border border-slate-900 text-slate-950 ${
                          zone === 'left' ? 'bg-amber-400' : zone === 'mid' ? 'bg-emerald-400' : 'bg-sky-400'
                        }`
                      : 'text-slate-500'
                  }`}
                >
                  {zone.toUpperCase()}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isDebug && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-950/60 text-emerald-400 border border-emerald-500/30 font-mono font-black text-xs">
                <Activity className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
                <span>{telemetry.fps} FPS</span>
              </div>
            )}
            <button
              onClick={onResetRally}
              className="w-9 h-9 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center cursor-pointer"
              title="Reset Score & Rally"
            >
              <RotateCcw className="w-4 h-4 stroke-[2.5]" />
            </button>
            {onExitGame && (
              <button
                onClick={onExitGame}
                className="w-9 h-9 rounded-xl bg-rose-500 hover:bg-rose-400 text-white border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center cursor-pointer -rotate-2 hover:rotate-0"
                title="Exit Game (ESC)"
              >
                <X className="w-5 h-5 stroke-[3]" />
              </button>
            )}
            {onToggleDebug && (
              <button
                onClick={onToggleDebug}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-black transition-all cursor-pointer border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none ${
                  isDebug ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                <Bug className={`w-3.5 h-3.5 ${isDebug ? 'text-slate-950' : 'text-amber-400'}`} />
                <span>{isDebug ? 'Debug: ON' : 'Debug: OFF'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Standalone HUD Overlay */}
      {isStandaloneGame && (
        <div className="absolute inset-x-0 top-0 p-3 sm:p-5 pointer-events-none flex items-start justify-between z-40">
          <div className="pointer-events-auto flex items-center gap-1.5 font-mono">
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-emerald-500 text-white font-black border-2 border-slate-900 shadow-[0_3px_0_#0f172a]">
              <span className="text-[10px] sm:text-[11px] font-black tracking-wider uppercase opacity-90">YOU</span>
              <span className="text-xl sm:text-2xl font-mono font-black leading-none">{score.player}</span>
            </div>
            <span className="px-1.5 py-0.5 rounded-lg bg-white text-slate-900 border-2 border-slate-900 font-mono font-black text-[10px] shadow-[0_2px_0_#0f172a]">
              VS
            </span>
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-sky-500 text-white font-black border-2 border-slate-900 shadow-[0_3px_0_#0f172a]">
              <span className="text-xl sm:text-2xl font-mono font-black leading-none">{score.opponent}</span>
              <span className="text-[10px] sm:text-[11px] tracking-wider uppercase opacity-90">AI</span>
            </div>
          </div>
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
            {onExitGame && (
              <button
                onClick={onExitGame}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white border-2 border-slate-900 flex items-center justify-center shadow-[0_4px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer -rotate-3 hover:rotate-0"
                title="Exit Game (ESC)"
              >
                <X className="w-5 h-5 stroke-[3]" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Combo Pill */}
      {score.rally > 0 && (
        <div className="absolute bottom-4 left-4 pointer-events-none z-30 animate-pulse">
          <div className="flex items-center gap-1.5 bg-amber-400 border-2 border-slate-900 rounded-xl px-2.5 py-1 shadow-[0_3px_0_#0f172a] text-slate-950 font-mono font-black text-xs -rotate-1">
            <Flame className="w-3.5 h-3.5 fill-slate-950 text-slate-950" />
            <span className="text-[10px] tracking-wider uppercase font-bold text-slate-900">COMBO</span>
            <span className="text-xs font-black bg-slate-950 text-amber-300 px-1.5 py-0.5 rounded-md leading-none">
              {score.rally}x
            </span>
          </div>
        </div>
      )}
    </>
  );
};
