import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Bot, CameraOff, RotateCcw, X } from 'lucide-react';
import { TRANSLATIONS, Language } from '../../../utils/translations';

interface GameOverModalProps {
  gameOver: { isOver: boolean; winner: 'player' | 'opponent' | null };
  score: { player: number; opponent: number };
  language: Language;
  targetPoints?: number;
  onPlayAgain: () => void;
  onExitGame?: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  gameOver,
  score,
  language,
  targetPoints = 10,
  onPlayAgain,
  onExitGame,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <AnimatePresence>
      {gameOver.isOver && (
        <div
          id="game-over-overlay"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/80 backdrop-blur-sm select-none animate-fadeIn"
        >
          <motion.div
            initial={{ scale: 0.75, y: 15, rotate: -2, opacity: 0 }}
            animate={{ scale: 1, y: 0, rotate: 0, opacity: 1 }}
            exit={{ scale: 0.75, y: 15, opacity: 0 }}
            transition={{ type: 'spring', damping: 18, stiffness: 240 }}
            className={`relative w-full max-w-[270px] sm:max-w-[290px] rounded-3xl border-3 border-slate-900 p-3.5 sm:p-4 flex flex-col items-center text-center gap-2 shadow-[6px_6px_0px_#0f172a] text-slate-950 overflow-visible ${
              gameOver.winner === 'player' ? 'bg-amber-400' : 'bg-sky-400'
            }`}
          >
            {/* Floating Mascot Icon */}
            <div
              className={`w-11 h-11 -mt-9 sm:-mt-10 rounded-2xl border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] flex items-center justify-center ${
                gameOver.winner === 'player' ? 'bg-amber-300 rotate-3 animate-bounce' : 'bg-rose-300 -rotate-3'
              }`}
            >
              {gameOver.winner === 'player' ? (
                <Trophy className="w-5 h-5 text-amber-600 fill-amber-400 stroke-slate-900 stroke-[2.5]" />
              ) : (
                <Bot className="w-5 h-5 text-slate-800 stroke-slate-900 stroke-[2.5]" />
              )}
            </div>

            {/* Header & Winner Badge */}
            <div className="flex flex-col items-center gap-0.5">
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase font-mono tracking-wider border-2 border-slate-900 shadow-[1px_1px_0px_#0f172a] ${
                  gameOver.winner === 'player'
                    ? 'bg-emerald-400 text-slate-950 -rotate-1'
                    : 'bg-rose-400 text-white rotate-1'
                }`}
              >
                {gameOver.winner === 'player' ? t.youWon : t.cpuWon}
              </span>

              <h2 className="text-xl sm:text-2xl font-black font-mono tracking-tight uppercase text-slate-950 drop-shadow-[0_1px_0_#ffffff]">
                {gameOver.winner === 'player' ? t.victory : t.gameOver}
              </h2>

              <p className="text-[10px] sm:text-[11px] font-bold text-slate-900 leading-tight">
                {gameOver.winner === 'player'
                  ? (targetPoints === 10 ? (t.youScored10 || t.youScored) : (t.youScored5 || `You scored 5 points to win!`))
                  : (targetPoints === 10 ? (t.cpuScored10 || t.cpuScored) : (t.cpuScored5 || `The CPU reached 5 points first.`))}
              </p>
            </div>

            {/* Scoreboard Showdown */}
            <div className="w-full flex items-center justify-around bg-slate-950/15 py-1 px-3 rounded-xl border-2 border-slate-900 font-mono">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-black uppercase opacity-85">{t.you}</span>
                <span className="text-2xl font-black leading-none">{score.player}</span>
              </div>

              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-white text-slate-950 border border-slate-900 shadow-[1px_1px_0px_#0f172a]">
                {t.vs}
              </span>

              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-black leading-none">{score.opponent}</span>
                <span className="text-[10px] font-black uppercase opacity-85">{t.ai}</span>
              </div>
            </div>

            {/* Camera Powered Off Note */}
            <div className="flex items-center gap-1 text-[9px] font-mono font-bold text-slate-900/80">
              <CameraOff className="w-3 h-3 text-slate-800" />
              <span>{t.cameraOff}</span>
            </div>

            {/* Action Buttons: Play Again & Go Back to Home */}
            <div className="w-full flex flex-col gap-1.5 pt-0.5">
              <button
                id="btn-play-again"
                onClick={onPlayAgain}
                className="w-full py-2 px-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-3 border-slate-900 shadow-[2.5px_2.5px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[0.5px_0.5px_0px_#0f172a] font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{t.playAgain}</span>
              </button>

              {onExitGame && (
                <button
                  id="btn-exit-to-menu"
                  onClick={onExitGame}
                  className="w-full py-2 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-900 border-3 border-slate-900 shadow-[2.5px_2.5px_0px_#0f172a] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[0.5px_0.5px_0px_#0f172a] font-mono font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{t.exitToHome}</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
