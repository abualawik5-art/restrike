import React from 'react';
import { Sparkles, Zap } from 'lucide-react';
import { TRANSLATIONS, Language } from '../../../utils/translations';

interface LoadingScreenProps {
  language: Language;
  loadingProgress: number;
  loadingStage: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  language,
  loadingProgress,
  loadingStage,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <div
      id="pingpong-loading-screen"
      className="absolute inset-0 z-50 flex flex-col items-center justify-center p-4 select-none animate-fadeIn overflow-hidden bg-gradient-to-br from-indigo-950/95 via-sky-950/90 to-purple-950/95 backdrop-blur-md text-slate-100"
    >
      {/* Playful Arcade Geometric Pattern Background */}
      <div className="absolute inset-0 bg-[radial-gradient(#38bdf8_2px,transparent_2px)] [background-size:24px_24px] opacity-25 pointer-events-none" />

      {/* Cheerful Animated Ambient Blobs */}
      <div className="absolute top-6 left-8 w-60 h-60 bg-amber-400/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute bottom-6 right-8 w-64 h-64 bg-emerald-400/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-sky-400/15 rounded-full blur-3xl pointer-events-none" />

      {/* Central Pop Card */}
      <div className="relative max-w-md w-full bg-gradient-to-b from-slate-900/95 via-indigo-950/95 to-slate-950 border-4 border-slate-900 rounded-[2rem] p-6 sm:p-7 flex flex-col items-center text-center gap-5 shadow-[8px_8px_0px_#0f172a] overflow-hidden">
        {/* Top Colorful Arcade Badge */}
        <div className="absolute -top-1 left-1/2 -translate-x-1/2 px-4 py-1 rounded-b-2xl bg-amber-400 text-slate-950 font-mono font-black text-[11px] uppercase tracking-wider border-2 border-t-0 border-slate-900 shadow-[0_3px_0_#0f172a] flex items-center gap-1.5 z-10">
          <Sparkles className="w-3.5 h-3.5 fill-slate-950 text-slate-950 animate-spin" />
          <span>3D PING PONG ARENA</span>
        </div>

        {/* Bouncing Cartoon Paddle & Ball Icon */}
        <div className="relative mt-2">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-amber-400 via-amber-300 to-yellow-200 border-4 border-slate-900 flex items-center justify-center text-4xl sm:text-5xl shadow-[5px_5px_0px_#0f172a] -rotate-3 hover:rotate-0 transition-transform">
            <span className="animate-bounce">🏓</span>
          </div>
          <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-emerald-400 border-2 border-slate-900 flex items-center justify-center text-xs font-black text-slate-950 shadow-[2px_2px_0px_#0f172a] animate-pulse">
            ⚡
          </span>
          <span className="absolute -bottom-2 -left-2 w-6 h-6 rounded-full bg-sky-400 border-2 border-slate-900 flex items-center justify-center text-[10px] font-black text-slate-950 shadow-[2px_2px_0px_#0f172a]">
            ✨
          </span>
        </div>

        {/* Main Heading & Dynamic Stage */}
        <div className="flex flex-col items-center gap-2">
          <h2 className="text-2xl sm:text-3xl font-black uppercase font-mono tracking-tight text-white drop-shadow-[0_2px_0_#0f172a]">
            {t.gettingReady}
          </h2>
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-indigo-900/80 text-amber-300 font-mono font-black text-xs uppercase border-2 border-indigo-700/60 shadow-[2px_2px_0px_#0f172a]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{loadingStage}</span>
          </div>
        </div>

        {/* Chunky Candy-Striped Progress Bar */}
        <div className="w-full flex flex-col gap-2">
          <div className="w-full h-6 rounded-full bg-slate-950 p-1 border-3 border-slate-900 shadow-inner overflow-hidden relative">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-400 border border-slate-900 transition-all duration-150 relative overflow-hidden flex items-center justify-end"
              style={{ width: `${Math.max(10, loadingProgress)}%` }}
            >
              {/* Candy diagonal stripes */}
              <div
                className="absolute inset-0 opacity-35"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(0,0,0,0.2) 0, rgba(0,0,0,0.2) 8px, transparent 8px, transparent 16px)',
                }}
              />
              <div className="absolute inset-0 bg-white/30 animate-pulse" />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs font-mono font-black px-1 text-slate-300">
            <span className="flex items-center gap-1 text-slate-400">
              <Zap className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              Ultra 60FPS Mode
            </span>
            <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 border border-slate-900 font-mono font-black text-xs shadow-[1px_1px_0px_#0f172a]">
              {loadingProgress}%
            </span>
          </div>
        </div>

        {/* Modern Cartoony Gameplay Tip */}
        <div className="w-full px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 text-slate-950 border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] text-xs font-mono font-black text-center flex items-center justify-center gap-1.5 -rotate-0.5">
          <span>{t.gameplayTipPingPong}</span>
        </div>
      </div>
    </div>
  );
};
