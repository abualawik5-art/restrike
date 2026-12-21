import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Dices, X, Play } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';

import { Language, TRANSLATIONS } from '../../utils/translations';

interface SurpriseWheelModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame: (game: 'ping-pong' | 'volleyball' | 'head-ball') => void;
  language?: Language;
}

export const SurpriseWheelModal: React.FC<SurpriseWheelModalProps> = ({
  isOpen,
  onClose,
  onSelectGame,
  language = 'en',
}) => {
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedResult, setSelectedResult] = useState<'ping-pong' | 'volleyball' | 'head-ball' | null>(null);
  const [wheelRotation, setWheelRotation] = useState(0);
  const t = TRANSLATIONS[language];

  if (!isOpen) return null;

  const handleSpin = () => {
    if (isSpinning) return;
    setIsSpinning(true);
    setSelectedResult(null);

    cartoonyAudio.playCoin();

    const choices: ('ping-pong' | 'volleyball' | 'head-ball')[] = ['ping-pong', 'volleyball', 'head-ball'];
    const chosenIndex = Math.floor(Math.random() * choices.length);
    const chosen = choices[chosenIndex];

    const baseSpins = 360 * 5;
    const sliceAngle = 120;
    const targetAngle = baseSpins + chosenIndex * sliceAngle + Math.floor(Math.random() * 40 - 20);

    setWheelRotation(prev => prev + targetAngle);

    let ticks = 0;
    const interval = setInterval(() => {
      ticks++;
      cartoonyAudio.playSpinTick();
      if (ticks > 25) clearInterval(interval);
    }, 120);

    setTimeout(() => {
      setIsSpinning(false);
      setSelectedResult(chosen);
      cartoonyAudio.playCoin();
    }, 3200);
  };

  const getGameTitle = (game: 'ping-pong' | 'volleyball' | 'head-ball') => {
    if (game === 'ping-pong') return `🏓 ${t.pingPong}`;
    if (game === 'volleyball') return `🏐 ${t.volleyball}`;
    return `⚽ ${t.headBall}`;
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          className="relative w-full max-w-md rounded-[2.5rem] border-4 border-slate-900 bg-amber-400 p-6 sm:p-8 text-center flex flex-col items-center gap-6 shadow-[10px_10px_0px_#0f172a] text-slate-950"
        >
          {/* Close Button */}
          <button
            onClick={() => {
              cartoonyAudio.playPop();
              onClose();
            }}
            className="absolute top-4 right-4 p-2 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 border-3 border-slate-900 cursor-pointer shadow-[2px_2px_0px_#0f172a]"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Title Header */}
          <div className="flex flex-col items-center gap-1">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white text-slate-950 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] -rotate-2">
              {t.surpriseWheel}
            </span>
            <h3 className="text-2xl font-black text-slate-950 font-heading uppercase tracking-tight drop-shadow-[0_1px_0_#ffffff]">
              {t.spinAndPlay}
            </h3>
          </div>

          {/* Cartoony Wheel Container */}
          <div className="relative w-56 h-56 flex items-center justify-center my-2">
            <div className="absolute -top-3 z-20 w-8 h-8 text-slate-950">
              <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-slate-950 filter drop-shadow-[0_2px_0_#ffffff]" />
            </div>

            <motion.div
              style={{
                rotate: wheelRotation,
                background: 'conic-gradient(#10b981 0deg 120deg, #06b6d4 120deg 240deg, #ec4899 240deg 360deg)'
              }}
              transition={{ duration: 3, ease: [0.15, 0.9, 0.2, 1] }}
              className="w-52 h-52 rounded-full border-4 border-slate-900 relative shadow-[4px_4px_0px_#0f172a] flex items-center justify-center"
            >
              <span className="absolute text-2xl font-black transform translate-y-[-55px] translate-x-[30px]">🏓</span>
              <span className="absolute text-2xl font-black transform translate-y-[50px] translate-x-[30px]">🏐</span>
              <span className="absolute text-2xl font-black transform translate-x-[-55px]">⚽</span>

              <div className="absolute w-14 h-14 rounded-full bg-white border-3 border-slate-900 flex items-center justify-center z-10 shadow-md">
                <Dices className="w-7 h-7 text-slate-950 animate-spin-slow" />
              </div>
            </motion.div>
          </div>

          {selectedResult ? (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full flex flex-col gap-3"
            >
              <div className="p-3 rounded-2xl bg-white text-slate-950 border-3 border-slate-900 font-sans font-black text-xs uppercase shadow-[3px_3px_0px_#0f172a]">
                {t.landedOn} {getGameTitle(selectedResult)}
              </div>
              <button
                onClick={() => {
                  cartoonyAudio.playCoin();
                  onSelectGame(selectedResult);
                }}
                className="w-full py-3.5 rounded-2xl bg-emerald-300 hover:bg-emerald-200 text-slate-950 font-black text-sm uppercase font-sans tracking-wider flex items-center justify-center gap-2 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-y-0.5 active:shadow-[2px_2px_0px_#0f172a] transition-all cursor-pointer"
              >
                <span>{t.enterArena}</span>
                <Play className="w-5 h-5 fill-slate-950" />
              </button>
            </motion.div>
          ) : (
            <button
              onClick={handleSpin}
              disabled={isSpinning}
              className={`w-full py-4 rounded-2xl bg-cyan-300 hover:bg-cyan-200 text-slate-950 font-black text-sm uppercase font-sans tracking-wider flex items-center justify-center gap-2 border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-y-0.5 active:shadow-[2px_2px_0px_#0f172a] transition-all cursor-pointer ${
                isSpinning ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            >
              <Dices className="w-5 h-5 text-slate-950" />
              <span>{isSpinning ? t.spinning : t.spinTheWheel}</span>
            </button>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
