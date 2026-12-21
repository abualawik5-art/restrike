import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users, ChevronRight } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';
import { TRANSLATIONS, Language } from '../../utils/translations';

interface AgeSelectionOverlayProps {
  isVisible: boolean;
  language: Language;
  onSelect: (age: string) => void;
}

export const AgeSelectionOverlay: React.FC<AgeSelectionOverlayProps> = ({
  isVisible,
  language,
  onSelect
}) => {
  const t = TRANSLATIONS[language];

  return (
    <AnimatePresence>
      {isVisible && (
        <div
          id="age-selection-overlay"
          className="absolute inset-0 z-[60] flex flex-col items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="w-full max-w-[240px] bg-amber-400 border-[5px] border-slate-900 rounded-[2rem] p-5 flex flex-col items-center text-center gap-4 shadow-[6px_6px_0px_#0f172a] relative"
          >
            <div className="absolute -top-7 flex items-center justify-center">
              <div className="bg-white border-[3px] border-slate-900 rounded-xl px-3 py-1 shadow-[3px_3px_0px_#0f172a] rotate-2">
                <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Setup</span>
              </div>
            </div>

            <div className="mt-2">
              <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight leading-none">
                {t.ageGroupTitle}
              </h2>
            </div>

            <div className="flex flex-col gap-2 w-full">
              {(['6+', '9+', '16+'] as const).map((age) => (
                <button
                  key={age}
                  onClick={() => {
                    onSelect(age);
                    cartoonyAudio.playPop();
                  }}
                  className="group relative flex items-center justify-between px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-400 border-[3px] border-slate-900 text-slate-900 font-black text-sm transition-all active:scale-95 shadow-[3px_3px_0px_#0f172a] cursor-pointer"
                >
                  <span>{age === '6+' ? t.ageGroup6 : age === '9+' ? t.ageGroup9 : t.ageGroup16}</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
