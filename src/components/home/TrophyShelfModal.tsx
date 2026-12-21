import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, X, CheckCircle2, Lock } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';

import { Language, TRANSLATIONS } from '../../utils/translations';

interface TrophyShelfModalProps {
  isOpen: boolean;
  onClose: () => void;
  matchesPlayed: number;
  highRally: number;
  language?: Language;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  color: string;
}

export const TrophyShelfModal: React.FC<TrophyShelfModalProps> = ({
  isOpen,
  onClose,
  matchesPlayed,
  highRally,
  language = 'en',
}) => {
  const t = TRANSLATIONS[language];
  if (!isOpen) return null;

  const achievements: Achievement[] = [
    {
      id: 'first-game',
      title: t.achievement1Title || 'Arcade Rookie',
      description: t.achievement1Desc || 'Played 1 arcade match',
      icon: '🏆',
      unlocked: matchesPlayed >= 1,
      color: 'bg-amber-300 text-slate-950',
    },
    {
      id: 'rally-master',
      title: t.achievement2Title || 'Rally Machine',
      description: t.achievement2Desc || 'Achieved 5+ hits rally',
      icon: '🏓',
      unlocked: highRally >= 5,
      color: 'bg-emerald-300 text-slate-950',
    },
    {
      id: 'spike-king',
      title: t.achievement3Title || 'Net Crusher',
      description: t.achievement3Desc || 'Played Volleyball Pro',
      icon: '🏐',
      unlocked: matchesPlayed >= 2,
      color: 'bg-cyan-300 text-slate-950',
    },
    {
      id: 'header-champ',
      title: t.achievement4Title || 'Header Hero',
      description: t.achievement4Desc || 'Played Jumpo Ball 1v1',
      icon: '⚽',
      unlocked: matchesPlayed >= 3,
      color: 'bg-purple-300 text-slate-950',
    },
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          className="relative w-full max-w-lg rounded-[2.5rem] border-4 border-slate-900 bg-cyan-400 p-6 sm:p-8 flex flex-col gap-5 shadow-[10px_10px_0px_#0f172a] text-slate-950"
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

          {/* Header */}
          <div className="flex flex-col items-center gap-1.5 text-center">
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-300 text-slate-950 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] -rotate-1">
              {t.trophyShelf}
            </span>
            <h3 className="text-2xl font-black text-slate-950 font-heading uppercase tracking-tight flex items-center gap-2 drop-shadow-[0_1px_0_#ffffff]">
              {t.achievements}
              <Trophy className="w-6 h-6 text-amber-300 fill-amber-300 stroke-slate-900 stroke-[2]" />
            </h3>
            <p className="text-xs text-slate-950 font-bold">
              {t.unlockedCount?.replace('{unlockedCount}', unlockedCount.toString()).replace('{total}', achievements.length.toString()) || `Unlocked ${unlockedCount} of ${achievements.length} Badges`}
            </p>
          </div>

          {/* Achievement Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
            {achievements.map((item) => (
              <div
                key={item.id}
                className={`p-3.5 rounded-2xl border-3 border-slate-900 flex items-center gap-3 shadow-[2px_2px_0px_#0f172a] ${
                  item.unlocked
                    ? 'bg-white'
                    : 'bg-cyan-200/80 opacity-60'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl border-2 border-slate-900 flex items-center justify-center text-xl shrink-0 ${
                    item.unlocked ? item.color : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {item.unlocked ? item.icon : <Lock className="w-4 h-4 text-slate-500" />}
                </div>

                <div className="flex flex-col text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-slate-950 uppercase font-sans">
                      {item.title}
                    </span>
                    {item.unlocked && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 fill-emerald-100" />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-700 font-bold leading-tight">
                    {item.description}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Stats Bar */}
          <div className="p-3.5 rounded-2xl bg-amber-300 border-3 border-slate-900 flex items-center justify-around text-center text-xs font-sans font-bold text-slate-950 shadow-[2px_2px_0px_#0f172a]">
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-950">{t.matchesPlayedCount}</p>
              <p className="text-base text-slate-950 font-black">{matchesPlayed}</p>
            </div>
            <div className="w-0.5 h-8 bg-slate-900" />
            <div>
              <p className="text-[10px] uppercase font-bold text-slate-950">{t.highestRally}</p>
              <p className="text-base text-slate-950 font-black">{highRally} {t.hits || 'Hits'}</p>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
