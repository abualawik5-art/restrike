import React from 'react';
import { motion } from 'motion/react';
import { CameraOff, RefreshCw, Settings } from 'lucide-react';
import { Language, TRANSLATIONS } from '../../utils/translations';
import { cartoonyAudio } from '../../utils/cartoonyAudio';

interface CameraPermissionErrorProps {
  onRetry: () => void;
  language: Language;
}

export const CameraPermissionError: React.FC<CameraPermissionErrorProps> = ({
  onRetry,
  language,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="relative w-full max-w-md rounded-[3rem] border-4 border-slate-900 bg-rose-400 p-8 flex flex-col items-center text-center gap-6 shadow-[12px_12px_0px_#0f172a] text-slate-950"
      >
        {/* Animated Icon Container */}
        <div className="relative">
          <motion.div
            animate={{ 
              rotate: [0, -5, 5, -5, 0],
              scale: [1, 1.1, 1]
            }}
            transition={{ duration: 4, repeat: Infinity }}
            className="w-24 h-24 rounded-full bg-white border-4 border-slate-900 flex items-center justify-center shadow-[6px_6px_0px_#0f172a]"
          >
            <CameraOff className="w-12 h-12 text-rose-500 stroke-[2.5]" />
          </motion.div>
          <motion.div
            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-amber-400 border-3 border-slate-900 flex items-center justify-center font-black text-lg"
          >
            !
          </motion.div>
        </div>

        {/* Text Content */}
        <div className="flex flex-col gap-2">
          <h2 className="text-3xl font-black font-sans uppercase tracking-tight drop-shadow-[0_2px_0_#ffffff]">
            {t.cameraErrorTitle}
          </h2>
          <p className="text-sm font-bold text-slate-900 leading-relaxed px-2">
            {t.cameraErrorDesc}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col w-full gap-3 mt-2">
          <button
            onClick={() => {
              cartoonyAudio.playCoin();
              onRetry();
            }}
            className="w-full py-4 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-lg uppercase font-sans tracking-widest border-4 border-slate-900 shadow-[6px_6px_0px_#0f172a] active:translate-y-1 active:shadow-[2px_2px_0px_#0f172a] transition-all flex items-center justify-center gap-3 cursor-pointer"
          >
            <RefreshCw className="w-6 h-6" />
            {t.cameraRetry}
          </button>
          
          <div className="p-4 rounded-2xl bg-white/30 border-2 border-slate-900/20 flex flex-col gap-2">
            <div className="flex items-center justify-center gap-2 text-[10px] font-black uppercase text-slate-900 opacity-60">
              <Settings className="w-3 h-3" />
              {t.cameraManualTip}
            </div>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute -bottom-4 -left-4 w-12 h-12 bg-amber-300 border-3 border-slate-900 rounded-2xl rotate-12 shadow-[4px_4px_0px_#0f172a] -z-10" />
        <div className="absolute -top-4 -right-4 w-10 h-10 bg-cyan-300 border-3 border-slate-900 rounded-full shadow-[4px_4px_0px_#0f172a] -z-10" />
      </motion.div>
    </div>
  );
};
