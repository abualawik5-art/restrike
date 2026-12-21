import React from 'react';
import { motion, AnimatePresence } from 'motion/react';

interface ServeCountdownProps {
  countdown: number | null;
  isImageLoaded: boolean;
  isCalibrating?: boolean;
  server?: 'player' | 'opponent';
}

export const ServeCountdown: React.FC<ServeCountdownProps> = ({
  countdown,
  isImageLoaded,
  isCalibrating = false,
  server = 'player',
}) => {
  const isPlayer = server === 'player';

  return (
    <AnimatePresence>
      {countdown !== null && isImageLoaded && !isCalibrating && (
        <div
          id="serve-countdown-overlay"
          className="absolute top-1/2 -translate-y-1/2 left-6 sm:left-12 md:left-16 z-40 flex flex-col items-center justify-center pointer-events-none select-none animate-fadeIn"
        >
          <motion.div
            key={countdown}
            initial={{ scale: 0.2, x: -30, rotate: -15, opacity: 0 }}
            animate={{ scale: [0.2, 1.2, 1], x: 0, rotate: [-15, 4, 0], opacity: 1 }}
            exit={{ scale: 1.3, opacity: 0, x: -20 }}
            transition={{ duration: 0.35, ease: 'backOut' }}
            className="flex flex-col items-center gap-3 drop-shadow-2xl"
          >
            {/* Server side badge indicator */}
            <motion.div
              initial={{ y: -6, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className={`px-3.5 py-1 rounded-full border-2 font-mono font-black text-[11px] sm:text-xs uppercase tracking-wider shadow-[2px_2px_0px_#0f172a] ${
                isPlayer
                  ? 'bg-emerald-500 text-slate-950 border-slate-900'
                  : 'bg-cyan-400 text-slate-950 border-slate-900'
              }`}
            >
              {isPlayer ? '🎾 YOUR SERVE' : '🤖 CPU SERVE'}
            </motion.div>

            <div
              className={`w-28 h-28 sm:w-36 sm:h-36 rounded-3xl border-4 border-slate-900 flex items-center justify-center font-black font-mono shadow-[6px_6px_0px_#0f172a] ${
                countdown === 3
                  ? 'bg-amber-400 text-slate-950 text-6xl sm:text-7xl -rotate-6'
                  : countdown === 2
                  ? 'bg-cyan-400 text-slate-950 text-6xl sm:text-7xl rotate-6'
                  : countdown === 1
                  ? 'bg-emerald-400 text-slate-950 text-6xl sm:text-7xl -rotate-3'
                  : 'bg-rose-500 text-white text-3xl sm:text-4xl px-8 w-auto rotate-0'
              }`}
            >
              {countdown === 0 ? 'SERVE!' : countdown}
            </div>

            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="px-4 py-1.5 rounded-full bg-slate-900 text-amber-300 border-3 border-slate-900 font-mono font-black text-xs uppercase shadow-[3px_3px_0px_#0f172a]"
            >
              {countdown === 0 ? '🔥 PLAY!' : '⚡ GET READY!'}
            </motion.div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
