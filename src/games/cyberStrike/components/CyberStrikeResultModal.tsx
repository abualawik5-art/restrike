import React from 'react';
import { RotateCcw, Star } from 'lucide-react';
import { ChapterConfig, CyberStrikeHUDState } from '../types';
import { DIFFICULTY_MODES } from '../chaptersData';

interface CyberStrikeResultModalProps {
  hud: CyberStrikeHUDState;
  chapter: ChapterConfig;
  hasNextChapter: boolean;
  onNextChapter: () => void;
  onReplay: () => void;
  onReturnToHub: () => void;
}

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CyberStrikeResultModal: React.FC<CyberStrikeResultModalProps> = ({
  hud,
  chapter,
  hasNextChapter,
  onNextChapter,
  onReplay,
  onReturnToHub,
}) => {
  const isVictory = hud.phase === 'VICTORY';
  const diffCfg = DIFFICULTY_MODES[hud.difficulty];

  return (
    <div
      className="fixed inset-0 z-30 bg-[#0b0f17]/80 backdrop-blur-sm flex items-center justify-center p-4"
      style={{ fontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif' }}
    >
      <div className="w-full max-w-md rounded-xl bg-[#111827] border border-white/10 p-6 sm:p-7 text-center space-y-5 shadow-2xl">
        <div className="space-y-1">
          <div className="text-xs text-slate-400">
            Chapter {chapter.roman} · {diffCfg.label}
          </div>
          <h2
            className={`text-4xl font-bold tracking-tight ${
              isVictory ? 'text-amber-400' : 'text-rose-400'
            }`}
            style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
          >
            {isVictory ? 'Mission Cleared' : 'Defeated'}
          </h2>
        </div>

        {isVictory && (
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-7 h-7 ${
                  s <= hud.starsEarned ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                }`}
              />
            ))}
          </div>
        )}

        {/* Clean Unboxed Stats Grid */}
        <div className="grid grid-cols-2 gap-y-4 gap-x-6 py-4 border-y border-white/[0.08] text-center tabular-nums">
          <div>
            <div className="text-xs text-slate-400">Defeated</div>
            <div className="text-xl font-bold text-white">
              {hud.killsTotal} / {hud.killsGoal}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Time</div>
            <div className="text-xl font-bold text-white">{formatTime(hud.missionTimeSec)}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Score</div>
            <div className="text-xl font-bold text-white">{hud.score}</div>
          </div>
          <div>
            <div className="text-xs text-slate-400">Max Combo</div>
            <div className="text-xl font-bold text-white">{hud.maxCombo}x</div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          {isVictory && hasNextChapter && (
            <button
              onClick={onNextChapter}
              className="w-full sm:flex-1 min-h-[44px] px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
            >
              Next Chapter
            </button>
          )}
          <button
            onClick={onReplay}
            className={`w-full sm:flex-1 min-h-[44px] px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              !isVictory || !hasNextChapter
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-slate-800 hover:bg-slate-700 text-white'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isVictory ? 'Replay' : 'Retry'}</span>
          </button>
          <button
            onClick={onReturnToHub}
            className="w-full sm:w-auto min-h-[44px] px-4 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            Hub
          </button>
        </div>
      </div>
    </div>
  );
};
