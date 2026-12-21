import React, { useState } from 'react';
import {
  Camera,
  ChevronLeft,
  Eye,
  MousePointer,
  Play,
  Shield,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ChapterConfig,
  ChapterProgressRecord,
  CyberStrikeControlMode,
  DifficultyId,
} from '../types';
import { CYBER_STRIKE_CHAPTERS, DIFFICULTY_MODES, ENEMY_ARCHETYPES } from '../chaptersData';
import { CHAPTER_ARENA_URLS } from '../engine/SpriteAtlasProcessor';

interface CyberStrikeHubProps {
  selectedChapterIndex: number;
  selectedDifficulty: DifficultyId;
  controlMode: CyberStrikeControlMode;
  isMuted: boolean;
  progress: ChapterProgressRecord;
  onSelectChapter: (idx: number) => void;
  onSelectDifficulty: (diff: DifficultyId) => void;
  onSelectControlMode: (mode: CyberStrikeControlMode) => void;
  onToggleMute: () => void;
  onOpenPreview: () => void;
  onStartMission: () => void;
  onExitGame: () => void;
}

const DIFF_ORDER: DifficultyId[] = ['recruit', 'operative', 'nightmare'];

function formatShortTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const CyberStrikeHub: React.FC<CyberStrikeHubProps> = ({
  selectedChapterIndex,
  selectedDifficulty,
  controlMode,
  isMuted,
  progress,
  onSelectChapter,
  onSelectDifficulty,
  onSelectControlMode,
  onToggleMute,
  onOpenPreview,
  onStartMission,
  onExitGame,
}) => {
  const [loadoutOpen, setLoadoutOpen] = useState(false);

  const chapter: ChapterConfig = CYBER_STRIKE_CHAPTERS[selectedChapterIndex];
  const arenaUrl = CHAPTER_ARENA_URLS[chapter.arenaKey];
  const boss = ENEMY_ARCHETYPES[chapter.bossKind];

  return (
    <div
      className="fixed inset-0 w-full h-full bg-[#0b0f17] text-slate-100 flex flex-col overflow-y-auto"
      style={{ fontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif' }}
    >
      {/* Top Bar Contract: Brand — Minimal Links — Exit Action */}
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 h-16 shrink-0 flex items-center justify-between gap-8 border-b border-white/[0.07]">
        <div
          className="text-2xl font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
        >
          Cyber Strike
        </div>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-400">
          <button
            onClick={onOpenPreview}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Eye className="w-4 h-4" />
            <span>Preview</span>
          </button>
          <button
            onClick={() => setLoadoutOpen(true)}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Shield className="w-4 h-4" />
            <span>Intel</span>
          </button>
          <button
            onClick={onToggleMute}
            className="hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
            title={isMuted ? 'Unmute audio' : 'Mute audio'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound'}</span>
          </button>
        </nav>

        <button
          onClick={onExitGame}
          className="min-h-[40px] px-3 text-sm font-medium text-slate-300 hover:text-white flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Exit</span>
        </button>
      </header>

      {/* Main Clean 2-Column Mission Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-6 sm:py-8 flex flex-col justify-between gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch flex-1 min-h-0">
          {/* Left: Full-Bleed Chapter Preview */}
          <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[400px] rounded-xl overflow-hidden bg-slate-900">
            <img
              key={arenaUrl}
              src={arenaUrl}
              alt={`${chapter.title} arena`}
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-opacity duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0f17] via-[#0b0f17]/40 to-transparent" />

            <div className="absolute inset-x-6 bottom-6 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                <span>Chapter {chapter.roman}</span>
                <span aria-hidden="true">·</span>
                <span>{chapter.biome}</span>
              </div>

              <h1
                className="text-4xl sm:text-5xl font-bold text-white leading-none tracking-tight"
                style={{ fontFamily: '"Barlow Condensed", sans-serif', textWrap: 'balance' }}
              >
                {chapter.title}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300 tabular-nums pt-0.5">
                <span>{chapter.waves.length} Escalating Waves</span>
                <span aria-hidden="true">·</span>
                <span>{chapter.totalKillsToBoss} Enemies</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-medium">Boss: {boss.name}</span>
              </div>
            </div>
          </div>

          {/* Right: 5 Clean Chapter Rows */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h2 className="text-xs font-semibold text-slate-400">Select Chapter</h2>
              <span className="text-xs text-slate-500 tabular-nums">{CYBER_STRIKE_CHAPTERS.length} Missions</span>
            </div>

            <div className="divide-y divide-white/[0.07]">
              {CYBER_STRIKE_CHAPTERS.map((item, idx) => {
                const active = idx === selectedChapterIndex;
                const stars = progress.starsByChapter[item.id] || 0;
                const bestSec = progress.bestTimeByChapter[item.id];

                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectChapter(idx)}
                    className={`w-full min-h-[64px] px-3 py-3 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                      active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-baseline gap-3.5 min-w-0">
                      <span
                        className={`text-lg font-bold tabular-nums shrink-0 ${
                          active ? 'text-amber-400' : 'text-slate-500'
                        }`}
                        style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                      >
                        {item.roman}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-base font-semibold truncate ${
                            active ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          Boss: {item.bossName}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      {bestSec !== undefined && (
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatShortTime(bestSec)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Clean Control Strip & Single Primary CTA */}
        <div className="pt-5 border-t border-white/[0.08] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            {/* Difficulty Segmented Control */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-400 shrink-0">Difficulty</span>
              <div className="inline-flex items-center p-1 rounded-lg bg-slate-900">
                {DIFF_ORDER.map((dId) => {
                  const cfg = DIFFICULTY_MODES[dId];
                  const active = selectedDifficulty === dId;
                  return (
                    <button
                      key={dId}
                      onClick={() => onSelectDifficulty(dId)}
                      className={`min-h-[36px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Control Mode Segmented Control */}
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-400 shrink-0">Controls</span>
              <div className="inline-flex items-center p-1 rounded-lg bg-slate-900">
                <button
                  onClick={() => onSelectControlMode('mouse-touch')}
                  className={`min-h-[36px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    controlMode === 'mouse-touch'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <MousePointer className="w-3.5 h-3.5" />
                  <span>Mouse</span>
                </button>
                <button
                  onClick={() => onSelectControlMode('camera-motion')}
                  className={`min-h-[36px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                    controlMode === 'camera-motion'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Camera</span>
                </button>
              </div>
            </div>
          </div>

          <button
            onClick={onStartMission}
            className="min-h-[48px] px-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Mission</span>
          </button>
        </div>
      </main>

      {/* Lightweight On-Demand Intel Drawer (Keeps Hub Clutter-Free) */}
      {loadoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
          onClick={() => setLoadoutOpen(false)}
        >
          <aside
            className="w-full max-w-md h-full bg-[#111827] border-l border-white/[0.08] p-6 overflow-y-auto flex flex-col gap-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <div>
                <div className="text-xs text-slate-400">Chapter {chapter.roman}</div>
                <h2
                  className="text-2xl font-bold text-white"
                  style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                >
                  {chapter.title}
                </h2>
              </div>
              <button
                onClick={() => setLoadoutOpen(false)}
                className="w-10 h-10 rounded-lg hover:bg-white/[0.06] flex items-center justify-center text-slate-300 cursor-pointer"
                aria-label="Close intel drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-400">Chapter Loadout</h3>
              <div className="divide-y divide-white/[0.07]">
                {chapter.weapons.map((w) => (
                  <div key={w.slot.spell} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">{w.slot.name}</span>
                        {w.slot.isSuper && (
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded"
                            style={{
                              color: w.slot.accentHex,
                              backgroundColor: `${w.slot.accentHex}24`,
                            }}
                          >
                            Superpower
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{w.slot.summary}</p>
                    </div>
                    <span className="text-xs text-slate-300 whitespace-nowrap shrink-0 tabular-nums">
                      {w.slot.hotkey.split(' ')[0]} · {w.slot.poseLabel}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-400">
                Enemies ({chapter.totalKillsToBoss} Total · {chapter.waves.length} Waves) &amp; Boss
              </h3>
              <div className="divide-y divide-white/[0.07]">
                {chapter.enemyKinds.map((kind) => {
                  const en = ENEMY_ARCHETYPES[kind];
                  return (
                    <div key={kind} className="py-2.5 flex items-baseline justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100">{en.name}</div>
                        <div className="text-xs text-slate-400">{en.behaviorSummary}</div>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">{en.roleLabel}</span>
                    </div>
                  );
                })}
                <div className="py-3 flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-amber-400">{boss.name}</div>
                    <div className="text-xs text-slate-300">{boss.behaviorSummary}</div>
                  </div>
                  <span className="text-xs font-medium text-amber-400 shrink-0">Boss</span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
};
