import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Flame, Zap, Trophy, HelpCircle, Camera, MousePointer, Keyboard, Link } from 'lucide-react';
import { cartoonyAudio } from '../../utils/cartoonyAudio';
import { ThemeId, THEMES } from '../../utils/themeConfig';
import { Language, TRANSLATIONS } from '../../utils/translations';

interface GameCardsGridProps {
  onSelectGame: (
    game: 'ping-pong' | 'volleyball' | 'head-ball' | 'cyber-strike',
    mode?: 'camera-motion' | 'mouse-touch' | 'keyboard-touch',
    targetPoints?: number
  ) => void;
  currentTheme: ThemeId;
  language: Language;
  onOpenHowToPlay?: (game: 'ping-pong' | 'volleyball' | 'head-ball') => void;
}

type InfoCardType = 'none' | 'ping-pong' | 'volleyball' | 'head-ball' | 'cyber-strike';

export const GameCardsGrid: React.FC<GameCardsGridProps> = ({ onSelectGame, currentTheme, language, onOpenHowToPlay }) => {
  const theme = THEMES[currentTheme];
  const t = TRANSLATIONS[language];
  const [activeInfo, setActiveInfo] = useState<InfoCardType>('none');

  // Mode Selection per game
  const [pingPongMode, setPingPongMode] = useState<'camera-motion' | 'mouse-touch'>('camera-motion');
  const [volleyballMode, setVolleyballMode] = useState<'camera-motion' | 'keyboard-touch'>('camera-motion');
  const [headballMode, setHeadballMode] = useState<'camera-motion' | 'keyboard-touch'>('camera-motion');
  const [cyberStrikeMode, setCyberStrikeMode] = useState<'camera-motion' | 'mouse-touch'>('camera-motion');

  // Target Points Selection per game (Default: 10 PTS, switchable to 5 PTS)
  const [pingPongPoints, setPingPongPoints] = useState<number>(10);
  const [volleyballPoints, setVolleyballPoints] = useState<number>(10);
  const [headballPoints, setHeadballPoints] = useState<number>(10);

  const handleToggleInfo = (e: React.MouseEvent, type: InfoCardType) => {
    e.stopPropagation();
    cartoonyAudio.playCoin();
    setActiveInfo(activeInfo === type ? 'none' : type);
  };

  const handleCopyLink = (e: React.MouseEvent, game: string) => {
    e.stopPropagation();
    cartoonyAudio.playCoin();
    const url = new URL(window.location.href);
    url.searchParams.set('game', game);
    navigator.clipboard.writeText(url.toString());
    // Visual feedback could be added here, but simplicity first
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-2 pb-[20px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* ---------------- CARD 1: PING PONG ---------------- */}
      <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onMouseEnter={() => cartoonyAudio.playHover()}
        onClick={() => {
          cartoonyAudio.playCoin();
          onSelectGame('ping-pong', pingPongMode);
        }}
        className={`group relative rounded-3xl p-4 sm:p-5 pb-[20px] flex flex-col justify-between gap-3 transition-all cursor-pointer overflow-hidden ${theme.pingPongCardBg}`}
      >
        {/* Header with Emoji Icon & Title */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white border-3 border-slate-900 flex items-center justify-center text-2xl shadow-[3px_3px_0px_#0f172a] shrink-0 group-hover:scale-110 group-hover:-rotate-6 transition-transform">
              🏓
            </div>
            <div className="flex flex-col text-left">
              <h3 className={`text-xl font-black uppercase font-heading tracking-tight ${theme.pingPongCardText}`}>
                {t.pingPong}
              </h3>
              <span className="text-[10px] font-sans font-black uppercase tracking-wider opacity-85 text-slate-950 flex items-center gap-1">
                <Flame className="w-3 h-3 fill-slate-950" />
                {t.pingPongSubtitle}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Selector & Play CTA */}
        <div className="flex flex-col gap-2 pt-2 border-t-2 border-slate-900/20" onClick={(e) => e.stopPropagation()}>
          {/* Mode Switcher Toggle */}
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setPingPongMode('camera-motion');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                pingPongMode === 'camera-motion'
                  ? 'bg-emerald-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>{t.motion}</span>
            </button>
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setPingPongMode('mouse-touch');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                pingPongMode === 'mouse-touch'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MousePointer className="w-3 h-3" />
              <span>{t.mouse}</span>
            </button>
          </div>

          {/* Points To Win Switcher Toggle */}
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <span className="text-[10px] font-sans font-black uppercase text-amber-300 pl-2 flex items-center gap-1">
              <Trophy className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>{t.ptsToWin}:</span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  cartoonyAudio.playPop();
                  setPingPongPoints(10);
                }}
                className={`py-1 px-2.5 rounded-xl text-[10px] font-sans font-black uppercase transition-all cursor-pointer ${
                  pingPongPoints === 10
                    ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                10 PTS
              </button>
              <button
                onClick={() => {
                  cartoonyAudio.playPop();
                  setPingPongPoints(5);
                }}
                className={`py-1 px-2.5 rounded-xl text-[10px] font-sans font-black uppercase transition-all cursor-pointer ${
                  pingPongPoints === 5
                    ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                5 PTS
              </button>
            </div>
          </div>

          {/* PLAY BUTTON */}
          <button
            onClick={() => {
              cartoonyAudio.playCoin();
              onSelectGame('ping-pong', pingPongMode, pingPongPoints);
            }}
            className={`w-full py-2 rounded-2xl font-black text-xs sm:text-sm uppercase font-sans tracking-wider flex items-center justify-center gap-2 border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer ${theme.pingPongBtnBg}`}
          >
            <span>{t.play} {pingPongMode === 'camera-motion' ? t.motion : t.mouse} ({pingPongPoints} PTS)</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Simple Direct Instruction below Play */}
          <div className="text-[10px] font-sans font-bold text-slate-950/90 text-center bg-white/75 py-1 px-2 rounded-xl border border-slate-900/30 flex items-center justify-center gap-1">
            {pingPongMode === 'camera-motion' ? (
              <span>{t.motionInstruction}</span>
            ) : (
              <span>{t.mouseInstruction}</span>
            )}
          </div>
        </div>

        {/* Inline Ping Pong Key Info Overlay */}
        <AnimatePresence>
          {activeInfo === 'ping-pong' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 bg-slate-950/98 p-3.5 flex flex-col justify-between z-20 text-white font-sans rounded-3xl overflow-hidden border-2 border-slate-800"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 mb-1.5 shrink-0">
                <span className="text-[11px] font-black tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <span>🏓</span> {t.pingPong.toUpperCase()} {t.guideTitle}
                </span>
                <button
                  onClick={() => setActiveInfo('none')}
                  className="w-5 h-5 rounded-lg bg-rose-500 text-white border border-slate-950 flex items-center justify-center font-black text-xs shadow-[1px_1px_0px_#000] active:translate-y-0.5 transition-all cursor-pointer"
                  title={t.close}
                >
                  ×
                </button>
              </div>

              {/* Scrollable Guide Body - Always force scrollbar to right */}
              <div className="flex-1 overflow-hidden relative">
                <div
                  className="absolute inset-0 overflow-y-auto pr-1 space-y-2 text-[10px] leading-relaxed text-slate-300 overscroll-contain"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: '#10b981 #020617', direction: 'ltr' }}
                  onWheel={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-col gap-2" style={{ direction: language === 'ar' ? 'rtl' : 'ltr' }}>
                    <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-emerald-400 font-black uppercase text-[10px]">{t.guideControls}</div>
                      <div>{t.pingPongControls}</div>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-amber-400 font-black uppercase text-[10px]">{t.guideRules}</div>
                      <div>{t.pingPongRules}</div>
                    </div>

                    <div className="p-2 rounded-xl bg-emerald-950/40 border border-emerald-800/40 text-emerald-200">
                      💡 <b>{t.guideTip}:</b> {t.pingPongTip}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Row */}
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800 shrink-0">
                {onOpenHowToPlay && (
                  <button
                    onClick={() => {
                      cartoonyAudio.playPop();
                      onOpenHowToPlay('ping-pong');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[10px] font-black uppercase cursor-pointer"
                    title={t.howToPlay}
                  >
                    📖 {t.howToPlay.toUpperCase()}
                  </button>
                )}
                <button
                  onClick={() => {
                    cartoonyAudio.playCoin();
                    onSelectGame('ping-pong');
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-emerald-400 text-slate-950 font-black text-[10px] uppercase tracking-wider border border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{t.playNow}</span>
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ---------------- CARD 2: VOLLEYBALL PRO ---------------- */}
      <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onMouseEnter={() => cartoonyAudio.playHover()}
        onClick={() => {
          cartoonyAudio.playCoin();
          onSelectGame('volleyball', volleyballMode);
        }}
        className={`group relative rounded-3xl p-4 sm:p-5 pb-[20px] flex flex-col justify-between gap-3 transition-all cursor-pointer overflow-hidden ${theme.volleyballCardBg}`}
      >
        {/* Header with Emoji Icon & Title */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white border-3 border-slate-900 flex items-center justify-center text-2xl shadow-[3px_3px_0px_#0f172a] shrink-0 group-hover:scale-110 group-hover:rotate-6 transition-transform">
              🏐
            </div>
            <div className="flex flex-col text-left">
              <h3 className={`text-xl font-black uppercase font-heading tracking-tight ${theme.volleyballCardText}`}>
                {t.volleyball}
              </h3>
              <span className="text-[10px] font-sans font-black uppercase tracking-wider opacity-85 text-slate-950 flex items-center gap-1">
                <Zap className="w-3 h-3 fill-slate-950" />
                {t.volleyballSubtitle}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Selector & Play CTA */}
        <div className="flex flex-col gap-2 pt-2 border-t-2 border-slate-900/20" onClick={(e) => e.stopPropagation()}>
          {/* Mode Switcher Toggle */}
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setVolleyballMode('camera-motion');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                volleyballMode === 'camera-motion'
                  ? 'bg-emerald-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>{t.motion}</span>
            </button>
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setVolleyballMode('keyboard-touch');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                volleyballMode === 'keyboard-touch'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Keyboard className="w-3 h-3" />
              <span>{t.keyboard}</span>
            </button>
          </div>

          {/* Points To Win Switcher Toggle */}
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <span className="text-[10px] font-sans font-black uppercase text-amber-300 pl-2 flex items-center gap-1">
              <Trophy className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>{t.ptsToWin}:</span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  cartoonyAudio.playPop();
                  setVolleyballPoints(10);
                }}
                className={`py-1 px-2.5 rounded-xl text-[10px] font-sans font-black uppercase transition-all cursor-pointer ${
                  volleyballPoints === 10
                    ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                10 PTS
              </button>
              <button
                onClick={() => {
                  cartoonyAudio.playPop();
                  setVolleyballPoints(5);
                }}
                className={`py-1 px-2.5 rounded-xl text-[10px] font-sans font-black uppercase transition-all cursor-pointer ${
                  volleyballPoints === 5
                    ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                5 PTS
              </button>
            </div>
          </div>

          {/* PLAY BUTTON */}
          <button
            onClick={() => {
              cartoonyAudio.playCoin();
              onSelectGame('volleyball', volleyballMode, volleyballPoints);
            }}
            className={`w-full py-2 rounded-2xl font-black text-xs sm:text-sm uppercase font-sans tracking-wider flex items-center justify-center gap-2 border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer ${theme.volleyballBtnBg}`}
          >
            <span>{t.play} {volleyballMode === 'camera-motion' ? t.motion : t.keyboard} ({volleyballPoints} PTS)</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Simple Direct Instruction below Play */}
          <div className="text-[10px] font-sans font-bold text-slate-950/90 text-center bg-white/75 py-1 px-2 rounded-xl border border-slate-900/30 flex items-center justify-center gap-1">
            {volleyballMode === 'camera-motion' ? (
              <span>{t.volleyballMotionInstruction}</span>
            ) : (
              <span>{t.volleyballKeyboardInstruction}</span>
            )}
          </div>
        </div>

        {/* Inline Volleyball Key Info Overlay */}
        <AnimatePresence>
          {activeInfo === 'volleyball' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 bg-slate-950/98 p-3.5 flex flex-col justify-between z-20 text-white font-sans rounded-3xl overflow-hidden border-2 border-slate-800"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 mb-1.5 shrink-0">
                <span className="text-[11px] font-black tracking-wider text-amber-400 flex items-center gap-1.5">
                  <span>🏐</span> {t.volleyball.toUpperCase()} {t.guideTitle}
                </span>
                <button
                  onClick={() => setActiveInfo('none')}
                  className="w-5 h-5 rounded-lg bg-rose-500 text-white border border-slate-950 flex items-center justify-center font-black text-xs shadow-[1px_1px_0px_#000] active:translate-y-0.5 transition-all cursor-pointer"
                  title={t.close}
                >
                  ×
                </button>
              </div>

              {/* Scrollable Guide Body - Always force scrollbar to right */}
              <div className="flex-1 overflow-hidden relative">
                <div
                  className="absolute inset-0 overflow-y-auto pr-1 space-y-2 text-[10px] leading-relaxed text-slate-300 overscroll-contain"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: '#f59e0b #020617', direction: 'ltr' }}
                  onWheel={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-col gap-2" style={{ direction: language === 'ar' ? 'rtl' : 'ltr' }}>
                    <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-emerald-400 font-black uppercase text-[10px]">{t.guideControls}</div>
                      <div>{t.volleyballControls}</div>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-amber-400 font-black uppercase text-[10px]">{t.guideRules}</div>
                      <div>{t.volleyballRules}</div>
                    </div>

                    <div className="p-2 rounded-xl bg-cyan-950/40 border border-cyan-800/40 text-cyan-200">
                      💡 <b>{t.guideTip}:</b> {t.volleyballTip}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Row */}
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800 shrink-0">
                {onOpenHowToPlay && (
                  <button
                    onClick={() => {
                      cartoonyAudio.playPop();
                      onOpenHowToPlay('volleyball');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[10px] font-black uppercase cursor-pointer"
                    title={t.howToPlay}
                  >
                    📖 {t.howToPlay.toUpperCase()}
                  </button>
                )}
                <button
                  onClick={() => {
                    cartoonyAudio.playCoin();
                    onSelectGame('volleyball');
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-[10px] uppercase tracking-wider border border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{t.playNow}</span>
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ---------------- CARD 3: HEAD BALL ---------------- */}
      <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onMouseEnter={() => cartoonyAudio.playHover()}
        onClick={() => {
          cartoonyAudio.playCoin();
          onSelectGame('head-ball', headballMode);
        }}
        className={`group relative rounded-3xl p-4 sm:p-5 pb-[20px] flex flex-col justify-between gap-3 transition-all cursor-pointer overflow-hidden ${theme.headBallCardBg}`}
      >
        {/* Header with Emoji Icon & Title */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-white border-3 border-slate-900 flex items-center justify-center text-2xl shadow-[3px_3px_0px_#0f172a] shrink-0 group-hover:scale-110 group-hover:-rotate-6 transition-transform">
              ⚽
            </div>
            <div className="flex flex-col text-left">
              <h3 className={`text-xl font-black uppercase font-heading tracking-tight ${theme.headBallCardText}`}>
                {t.headBall}
              </h3>
              <span className="text-[10px] font-sans font-black uppercase tracking-wider opacity-85 text-slate-950 flex items-center gap-1">
                <Trophy className="w-3 h-3 fill-slate-950" />
                {t.headBallSubtitle}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Selector & Play CTA */}
        <div className="flex flex-col gap-2 pt-2 border-t-2 border-slate-900/20" onClick={(e) => e.stopPropagation()}>
          {/* Mode Switcher Toggle */}
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setHeadballMode('camera-motion');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                headballMode === 'camera-motion'
                  ? 'bg-emerald-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>{t.motion}</span>
            </button>
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setHeadballMode('keyboard-touch');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                headballMode === 'keyboard-touch'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Keyboard className="w-3 h-3" />
              <span>{t.keyboard}</span>
            </button>
          </div>

          {/* Points To Win Switcher Toggle */}
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <span className="text-[10px] font-sans font-black uppercase text-amber-300 pl-2 flex items-center gap-1">
              <Trophy className="w-3 h-3 text-amber-400 fill-amber-400" />
              <span>{t.ptsToWin}:</span>
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => {
                  cartoonyAudio.playPop();
                  setHeadballPoints(10);
                }}
                className={`py-1 px-2.5 rounded-xl text-[10px] font-sans font-black uppercase transition-all cursor-pointer ${
                  headballPoints === 10
                    ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                10 PTS
              </button>
              <button
                onClick={() => {
                  cartoonyAudio.playPop();
                  setHeadballPoints(5);
                }}
                className={`py-1 px-2.5 rounded-xl text-[10px] font-sans font-black uppercase transition-all cursor-pointer ${
                  headballPoints === 5
                    ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                5 PTS
              </button>
            </div>
          </div>

          {/* PLAY BUTTON */}
          <button
            onClick={() => {
              cartoonyAudio.playCoin();
              onSelectGame('head-ball', headballMode, headballPoints);
            }}
            className={`w-full py-2 rounded-2xl font-black text-xs sm:text-sm uppercase font-sans tracking-wider flex items-center justify-center gap-2 border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer ${theme.headBallBtnBg}`}
          >
            <span>{t.play} {headballMode === 'camera-motion' ? t.motion : t.keyboard} ({headballPoints} PTS)</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          {/* Simple Direct Instruction below Play */}
          <div className="text-[10px] font-sans font-bold text-slate-950/90 text-center bg-white/75 py-1 px-2 rounded-xl border border-slate-900/30 flex items-center justify-center gap-1">
            {headballMode === 'camera-motion' ? (
              <span>{t.headballMotionInstruction}</span>
            ) : (
              <span>{t.headballKeyboardInstruction}</span>
            )}
          </div>
        </div>

        {/* Inline Head Ball Key Info Overlay */}
        <AnimatePresence>
          {activeInfo === 'head-ball' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 bg-slate-950/98 p-3.5 flex flex-col justify-between z-20 text-white font-sans rounded-3xl overflow-hidden border-2 border-slate-800"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-1.5 border-b border-slate-800 mb-1.5 shrink-0">
                <span className="text-[11px] font-black tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <span>⚽</span> {t.headBall.toUpperCase()} {t.guideTitle}
                </span>
                <button
                  onClick={() => setActiveInfo('none')}
                  className="w-5 h-5 rounded-lg bg-rose-500 text-white border border-slate-950 flex items-center justify-center font-black text-xs shadow-[1px_1px_0px_#000] active:translate-y-0.5 transition-all cursor-pointer"
                  title={t.close}
                >
                  ×
                </button>
              </div>

              {/* Scrollable Guide Body - Always force scrollbar to right */}
              <div className="flex-1 overflow-hidden relative">
                <div
                  className="absolute inset-0 overflow-y-auto pr-1 space-y-2 text-[10px] leading-relaxed text-slate-300 overscroll-contain"
                  style={{ scrollbarWidth: 'thin', scrollbarColor: '#06b6d4 #020617', direction: 'ltr' }}
                  onWheel={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-col gap-2" style={{ direction: language === 'ar' ? 'rtl' : 'ltr' }}>
                    <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-emerald-400 font-black uppercase text-[10px]">{t.guideControls}</div>
                      <div>{t.headballControls}</div>
                    </div>

                    <div className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1">
                      <div className="text-cyan-400 font-black uppercase text-[10px]">{t.guideRules}</div>
                      <div>{t.headballRules}</div>
                    </div>

                    <div className="p-2 rounded-xl bg-purple-950/40 border border-purple-800/40 text-purple-200">
                      💡 <b>{t.guideTip}:</b> {t.headballTip}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Action Row */}
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800 shrink-0">
                {onOpenHowToPlay && (
                  <button
                    onClick={() => {
                      cartoonyAudio.playPop();
                      onOpenHowToPlay('head-ball');
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[10px] font-black uppercase cursor-pointer"
                    title={t.howToPlay}
                  >
                    📖 {t.howToPlay.toUpperCase()}
                  </button>
                )}
                <button
                  onClick={() => {
                    cartoonyAudio.playCoin();
                    onSelectGame('head-ball');
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-cyan-400 text-slate-950 font-black text-[10px] uppercase tracking-wider border border-slate-950 shadow-[2px_2px_0px_#000] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>{t.playNow}</span>
                  <Play className="w-3 h-3 fill-current" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ---------------- CARD 4: CYBER STRIKE ARENA ---------------- */}
      <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onMouseEnter={() => cartoonyAudio.playHover()}
        onClick={() => {
          cartoonyAudio.playCoin();
          onSelectGame('cyber-strike', cyberStrikeMode);
        }}
        className="group relative rounded-3xl p-4 sm:p-5 pb-[20px] flex flex-col justify-between gap-3 transition-all cursor-pointer overflow-hidden bg-sky-400 border-4 border-slate-900 text-slate-950 shadow-[6px_6px_0px_#0f172a]"
      >
        {/* Header with Icon & Title */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-950 border-3 border-slate-900 flex items-center justify-center text-2xl shadow-[3px_3px_0px_#0f172a] shrink-0 group-hover:scale-110 group-hover:rotate-6 transition-transform">
              ⚡
            </div>
            <div className="flex flex-col text-left">
              <h3 className="text-xl font-black uppercase font-heading tracking-tight text-slate-950">
                {t.cyberStrike}
              </h3>
              <span className="text-[10px] font-sans font-black uppercase tracking-wider opacity-85 text-slate-950 flex items-center gap-1">
                <Flame className="w-3 h-3 fill-slate-950" />
                {t.cyberStrikeSubtitle}
              </span>
            </div>
          </div>
        </div>

        {/* Mode Selector & Play CTA */}
        <div className="flex flex-col gap-2 pt-2 border-t-2 border-slate-900/20" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a]">
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setCyberStrikeMode('camera-motion');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                cyberStrikeMode === 'camera-motion'
                  ? 'bg-emerald-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3 h-3" />
              <span>{t.motion}</span>
            </button>
            <button
              onClick={() => {
                cartoonyAudio.playPop();
                setCyberStrikeMode('mouse-touch');
              }}
              className={`flex-1 py-1 px-2 rounded-xl text-[10px] font-sans font-black uppercase flex items-center justify-center gap-1 transition-all cursor-pointer ${
                cyberStrikeMode === 'mouse-touch'
                  ? 'bg-amber-400 text-slate-950 shadow-[0_2px_0_#000] border border-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <MousePointer className="w-3 h-3" />
              <span>{t.mouse}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-1 bg-slate-950/80 p-1.5 rounded-2xl border-2 border-slate-900 shadow-[0_2px_0_#0f172a] text-[10px] font-sans font-black uppercase text-sky-300 px-3">
            <span>3 FULL CHAPTERS · 20 MISSIONS</span>
          </div>

          <button
            onClick={() => {
              cartoonyAudio.playCoin();
              onSelectGame('cyber-strike', cyberStrikeMode);
            }}
            className="w-full py-2 rounded-2xl font-black text-xs sm:text-sm uppercase font-sans tracking-wider flex items-center justify-center gap-2 border-2 border-slate-900 shadow-[0_3px_0_#0f172a] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer bg-amber-300 hover:bg-amber-200 text-slate-950"
          >
            <span>{t.play} {cyberStrikeMode === 'camera-motion' ? t.motion : t.mouse}</span>
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>

          <div className="text-[10px] font-sans font-bold text-slate-950/90 text-center bg-white/75 py-1 px-2 rounded-xl border border-slate-900/30 flex items-center justify-center gap-1">
            {cyberStrikeMode === 'camera-motion' ? (
              <span>{t.cyberStrikeMotionInstruction}</span>
            ) : (
              <span>{t.cyberStrikeMouseInstruction}</span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};
