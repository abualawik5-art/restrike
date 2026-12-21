import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  BookOpen,
  Play,
  Sparkles,
  Zap,
  Target,
  Flame,
  Shield,
  Keyboard,
  MousePointer,
  Smartphone,
  ChevronRight,
  Globe
} from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';
import { Language, TRANSLATIONS } from '../../utils/translations';

export type GameGuideTab = 'ping-pong' | 'volleyball' | 'head-ball' | 'general';

interface HowToPlayModalProps {
  isOpen: boolean;
  initialTab?: GameGuideTab;
  language: Language;
  onClose: () => void;
  onSelectGame?: (game: 'ping-pong' | 'volleyball' | 'head-ball') => void;
}

export const HowToPlayModal: React.FC<HowToPlayModalProps> = ({
  isOpen,
  initialTab = 'ping-pong',
  language,
  onClose,
  onSelectGame,
}) => {
  const [activeTab, setActiveTab] = useState<GameGuideTab>(initialTab);
  const t = TRANSLATIONS[language];

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md" dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <motion.div
          initial={{ scale: 0.85, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.85, opacity: 0, y: 20 }}
          className="relative w-full max-w-2xl max-h-[90vh] rounded-[2.5rem] border-4 border-slate-900 bg-amber-400 p-4 sm:p-6 flex flex-col gap-4 shadow-[10px_10px_0px_#0f172a] text-slate-950 overflow-hidden"
        >
          {/* Close Button */}
          <button
            onClick={() => {
              cartoonyAudio.playPop();
              onClose();
            }}
            className={`absolute top-4 ${language === 'ar' ? 'left-4' : 'right-4'} p-2 rounded-2xl bg-white hover:bg-slate-100 text-slate-950 border-3 border-slate-900 cursor-pointer shadow-[2px_2px_0px_#0f172a] active:translate-y-0.5 z-20`}
            title={t.close}
            aria-label={t.close}
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Modal Header */}
          <div className="flex flex-col items-center text-center gap-1.5 shrink-0 pr-10 pl-2">
            <span className="px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-950 text-amber-300 border-2 border-slate-900 shadow-[2px_2px_0px_#0f172a] -rotate-1 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-amber-300" />
              {t.howToPlay.toUpperCase()}
            </span>
            <h3 className="text-2xl sm:text-3xl font-black text-slate-950 font-heading uppercase tracking-tight flex items-center gap-2 drop-shadow-[0_1px_0_#ffffff]">
              {t.guideTitle} & {t.guideControls.toUpperCase()}
            </h3>
          </div>

          {/* Navigation Tabs */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 shrink-0 bg-amber-300/80 p-1.5 rounded-2xl border-3 border-slate-900 shadow-[2px_2px_0px_#0f172a]">
            {[
              { id: 'ping-pong' as const, label: t.pingPong, icon: '🏓' },
              { id: 'volleyball' as const, label: t.volleyball, icon: '🏐' },
              { id: 'head-ball' as const, label: t.headBall, icon: '⚽' },
              { id: 'general' as const, label: 'Hotkeys', icon: '⚡' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  cartoonyAudio.playPop();
                  setActiveTab(tab.id);
                }}
                className={`py-2 px-1 sm:px-2 rounded-xl text-[11px] sm:text-xs font-sans font-black uppercase transition-all flex items-center justify-center gap-1.5 border-2 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-slate-950 text-amber-300 border-slate-950 shadow-[2px_2px_0px_#000] -translate-y-0.5'
                    : 'bg-white/80 text-slate-900 border-transparent hover:bg-white'
                }`}
              >
                <span>{tab.icon}</span>
                <span className="hidden xs:inline truncate">{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Scrollable Guide Content Area - Force scrollbar to right */}
          <div className="flex-1 overflow-hidden relative">
            <div
              id="how-to-play-scroll-content"
              className="absolute inset-0 overflow-y-auto pr-2 space-y-4 text-xs font-sans max-h-[52vh] sm:max-h-[55vh] overscroll-contain"
              style={{
                scrollbarWidth: 'thin',
                scrollbarColor: '#0f172a #fbbf24',
                direction: 'ltr' // Force scrollbar to right
              }}
            >
              <div className="flex flex-col gap-4" style={{ direction: language === 'ar' ? 'rtl' : 'ltr' }}>
                {/* ---------------- PING PONG TAB ---------------- */}
                {activeTab === 'ping-pong' && (
                  <div className="space-y-3 animate-fadeIn">
                    {/* Section 1: Objective & Scoring */}
                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <Target className="w-4 h-4 text-emerald-600" />
                        <span>{t.guideRules}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed font-medium">
                        {t.pingPongRules}
                      </p>
                    </div>

                    {/* Section 2: Controls */}
                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2.5">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <MousePointer className="w-4 h-4 text-cyan-600" />
                        <span>{t.guideControls}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-[11px]">
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex items-start gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 text-white font-bold text-[10px]">MOUSE</span>
                          <span className="text-slate-800">{t.pingPongControls}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex items-start gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 text-white font-bold text-[10px]">MOTION</span>
                          <span className="text-slate-800">{t.motionInstruction}</span>
                        </div>
                      </div>
                    </div>

                    {/* Section 4: Pro Strategy Tips */}
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-100 to-teal-100 border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-1.5">
                      <div className="flex items-center gap-2 font-sans font-black text-emerald-950 uppercase text-xs">
                        <Flame className="w-4 h-4 text-emerald-600" />
                        <span>{t.guideTip}</span>
                      </div>
                      <p className="text-emerald-900 font-medium">
                        {t.pingPongTip}
                      </p>
                    </div>
                  </div>
                )}

                {/* ---------------- VOLLEYBALL TAB ---------------- */}
                {activeTab === 'volleyball' && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <Target className="w-4 h-4 text-cyan-600" />
                        <span>{t.guideRules}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed font-medium">
                        {t.volleyballRules}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2.5">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <Keyboard className="w-4 h-4 text-purple-600" />
                        <span>{t.guideControls}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-[11px]">
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex items-start gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 text-white font-bold text-[10px]">KEYBOARD</span>
                          <span className="text-slate-800">{t.volleyballControls}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex items-start gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 text-white font-bold text-[10px]">MOTION</span>
                          <span className="text-slate-800">{t.volleyballMotionInstruction}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-cyan-100 border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-1.5">
                      <div className="flex items-center gap-2 font-sans font-black text-cyan-950 uppercase text-xs">
                        <Flame className="w-4 h-4 text-cyan-600" />
                        <span>{t.guideTip}</span>
                      </div>
                      <p className="text-cyan-900 font-medium">
                        {t.volleyballTip}
                      </p>
                    </div>
                  </div>
                )}

                {/* ---------------- HEAD BALL TAB ---------------- */}
                {activeTab === 'head-ball' && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <Target className="w-4 h-4 text-rose-600" />
                        <span>{t.guideRules}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed font-medium">
                        {t.headballRules}
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2.5">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <Keyboard className="w-4 h-4 text-indigo-600" />
                        <span>{t.guideControls}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-[11px]">
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex items-start gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 text-white font-bold text-[10px]">KEYBOARD</span>
                          <span className="text-slate-800">{t.headballControls}</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-100 border border-slate-300 flex items-start gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-950 text-white font-bold text-[10px]">MOTION</span>
                          <span className="text-slate-800">{t.headballMotionInstruction}</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-purple-100 border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-1.5">
                      <div className="flex items-center gap-2 font-sans font-black text-purple-950 uppercase text-xs">
                        <Flame className="w-4 h-4 text-purple-600" />
                        <span>{t.guideTip}</span>
                      </div>
                      <p className="text-purple-900 font-medium">
                        {t.headballTip}
                      </p>
                    </div>
                  </div>
                )}

                {/* ---------------- GENERAL / HOTKEYS TAB ---------------- */}
                {activeTab === 'general' && (
                  <div className="space-y-3 animate-fadeIn">
                    <div className="p-4 rounded-2xl bg-white border-3 border-slate-900 shadow-[3px_3px_0px_#0f172a] space-y-2.5">
                      <div className="flex items-center gap-2 font-sans font-black text-slate-950 uppercase text-xs">
                        <Keyboard className="w-4 h-4 text-cyan-600" />
                        <span>Universal Hotkeys & Shortcuts</span>
                      </div>
                      <div className="space-y-2 font-sans text-[11px]">
                        <div className="p-2 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-between">
                          <span className="text-slate-800">Toggle 3D Camera / Physics Live Tuner</span>
                          <span className="px-2 py-0.5 rounded bg-slate-950 text-amber-300 font-black">D Key</span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-between">
                          <span className="text-slate-800">Exit Current Match to Arena Hub</span>
                          <span className="px-2 py-0.5 rounded bg-slate-950 text-rose-300 font-black">ESC Key</span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-100 border border-slate-300 flex items-center justify-between">
                          <span className="text-slate-800">Switch Visual Theme</span>
                          <span className="px-2 py-0.5 rounded bg-slate-950 text-purple-300 font-black">Palette Icon</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Launch Button */}
          {activeTab !== 'general' && onSelectGame && (
            <div className="pt-2 border-t-3 border-slate-900 shrink-0">
              <button
                onClick={() => {
                  cartoonyAudio.playCoin();
                  onClose();
                  onSelectGame(activeTab as 'ping-pong' | 'volleyball' | 'head-ball');
                }}
                className="w-full py-3 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-sans font-black text-sm uppercase tracking-wider border-3 border-slate-900 shadow-[4px_4px_0px_#0f172a] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t.playNow} {activeTab.toUpperCase()}</span>
                <Play className="w-4 h-4 fill-slate-950 text-slate-950" />
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
