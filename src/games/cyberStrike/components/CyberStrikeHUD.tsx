import React from 'react';
import {
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  Flag,
  MousePointer,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AbilitySlotConfig,
  ChapterConfig,
  CyberStrikeControlMode,
  CyberStrikeHUDState,
} from '../types';
import { DIFFICULTY_MODES } from '../chaptersData';

interface CyberStrikeHUDProps {
  hud: CyberStrikeHUDState;
  chapter: ChapterConfig;
  controlMode: CyberStrikeControlMode;
  isMuted: boolean;
  onBackToHub: () => void;
  onToggleControlMode: () => void;
  onToggleMute: () => void;
  onCastSpell: (spell: AbilitySlotConfig['spell']) => void;
  onDodge: (dir: 'left' | 'right') => void;
}

function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CyberStrikeHUD: React.FC<CyberStrikeHUDProps> = ({
  hud,
  chapter,
  controlMode,
  isMuted,
  onBackToHub,
  onToggleControlMode,
  onToggleMute,
  onCastSpell,
  onDodge,
}) => {
  const slots = chapter.weapons.map((w) => w.slot);
  const superSlot = slots.find((s) => s.isSuper);
  const diffCfg = DIFFICULTY_MODES[hud.difficulty];
  const progressPct = Math.min(100, (hud.killsTotal / Math.max(1, hud.killsGoal)) * 100);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const superProgress = Math.max(0, Math.min(1, hud.superHoldProgress ?? 0));
  const superReady = Boolean(hud.superReady);
  const showSuperChargeBanner =
    controlMode === 'camera-motion' &&
    superSlot &&
    (hud.phase === 'PLAYING' || hud.phase === 'BOSS_FIGHT') &&
    (superReady || superProgress > 0.04);

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between"
      style={{ fontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif' }}
    >
      {/* Top Bar */}
      <div className="p-3 sm:p-5 flex items-start justify-between gap-4">
        {/* Left: Back + Chapter Info */}
        <div className="flex items-start gap-3 pointer-events-auto min-w-0">
          <button
            onClick={onBackToHub}
            className="w-10 h-10 rounded-lg bg-[#0b0f17]/80 hover:bg-[#111827] border border-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm shrink-0"
            title="Return to Mission Hub"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div
              className="text-xl sm:text-2xl font-bold text-white leading-tight truncate drop-shadow"
              style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
            >
              {chapter.title}
            </div>
            <div className="text-xs text-slate-300 tabular-nums whitespace-nowrap">
              {diffCfg.label} · {formatTime(hud.missionTimeSec)} · Score {hud.score}
            </div>
          </div>
        </div>

        {/* Center: Escalating Wave Progress Bar with Huge-Wave Flags -> Morphs into Boss HP Bar */}
        <div className="hidden md:flex flex-col items-center gap-1.5 flex-1 max-w-sm pt-0.5">
          {hud.activeBoss ? (
            <>
              <div className="w-full flex items-baseline justify-between text-xs font-semibold">
                <span style={{ color: hud.activeBoss.color }}>{hud.activeBoss.name}</span>
                <span className="text-slate-200 tabular-nums">
                  {hud.activeBoss.hp} / {hud.activeBoss.maxHp}
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#0b0f17]/90 border border-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)}%`,
                    backgroundColor: hud.activeBoss.color,
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <div className="w-full flex items-baseline justify-between text-xs font-medium text-slate-200 tabular-nums">
                <span>
                  Wave {hud.waveIndex + 1} / {hud.totalWaves} · {hud.waveTitle}
                </span>
                <span className="font-semibold text-amber-400">
                  {hud.killsTotal} / {hud.killsGoal}
                </span>
              </div>
              <div className="relative w-full h-2.5 rounded-full bg-[#0b0f17]/90 border border-white/10 overflow-visible">
                <div className="absolute inset-0 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                {hud.waveMilestones.map((m) => (
                  <div
                    key={m.waveNumber}
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                    style={{ left: `${m.pct}%` }}
                  >
                    <div
                      className={`w-0.5 h-3 rounded-full ${
                        progressPct >= m.pct ? 'bg-amber-300' : 'bg-white/40'
                      }`}
                    />
                    {m.isFlagWave && (
                      <Flag
                        className={`w-3 h-3 absolute -top-3.5 ${
                          progressPct >= m.pct
                            ? 'text-rose-400 fill-rose-400'
                            : 'text-slate-300 fill-slate-500/40'
                        }`}
                      />
                    )}
                  </div>
                ))}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -right-1 pointer-events-none"
                  title="Boss Wave"
                >
                  <Skull className="w-3.5 h-3.5 text-amber-400 drop-shadow" />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right: HP + Mode + Mute */}
        <div className="flex items-start gap-2.5 pointer-events-auto shrink-0">
          <div className="flex flex-col items-end gap-1 pt-0.5">
            <div className="flex items-baseline gap-1.5 text-xs text-slate-300 tabular-nums">
              <span className="hidden sm:inline">HP</span>
              <span
                className="text-lg font-bold text-white leading-none"
                style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
              >
                {hud.hp}
              </span>
            </div>
            <div className="w-24 sm:w-36 h-2 rounded-full bg-[#0b0f17]/90 border border-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  hpPct > 50 ? 'bg-emerald-400' : hpPct > 25 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
            {hud.combo >= 3 && (
              <div className="text-[11px] font-semibold text-amber-400 tabular-nums">
                {hud.combo}x Combo
              </div>
            )}
          </div>

          <button
            onClick={onToggleControlMode}
            className="w-10 h-10 rounded-lg bg-[#0b0f17]/80 hover:bg-[#111827] border border-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm"
            title="Switch Mouse / Camera Pose"
          >
            {controlMode === 'camera-motion' ? (
              <Camera className="w-4 h-4 text-emerald-400" />
            ) : (
              <MousePointer className="w-4 h-4 text-amber-400" />
            )}
          </button>

          <button
            onClick={onToggleMute}
            className="w-10 h-10 rounded-lg bg-[#0b0f17]/80 hover:bg-[#111827] border border-white/10 text-slate-200 flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm"
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Compact Progress Strip */}
      <div className="md:hidden px-4 -mt-2 mb-auto">
        {hud.activeBoss ? (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-semibold">
              <span style={{ color: hud.activeBoss.color }}>{hud.activeBoss.name}</span>
              <span className="text-slate-200 tabular-nums">{hud.activeBoss.hp}</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#0b0f17]/90 border border-white/10 overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${Math.max(0, (hud.activeBoss.hp / hud.activeBoss.maxHp) * 100)}%`,
                  backgroundColor: hud.activeBoss.color,
                }}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-slate-200 tabular-nums">
            <span className="shrink-0">
              W{hud.waveIndex + 1}/{hud.totalWaves}
            </span>
            <div className="relative flex-1 h-2 rounded-full bg-[#0b0f17]/90 overflow-visible">
              <div className="absolute inset-0 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500" style={{ width: `${progressPct}%` }} />
              </div>
              {hud.waveMilestones.map((m) => (
                <div
                  key={m.waveNumber}
                  className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-0.5 h-2.5 rounded-full ${
                    progressPct >= m.pct ? 'bg-rose-400' : 'bg-white/45'
                  }`}
                  style={{ left: `${m.pct}%` }}
                />
              ))}
            </div>
            <span className="shrink-0 text-amber-400 font-semibold">
              {hud.killsTotal}/{hud.killsGoal}
            </span>
          </div>
        )}
      </div>

      {/* Center Wave Banner or Huge Wave / Boss Incoming Cue */}
      {hud.waveBannerText && (
        <div className="absolute top-24 inset-x-0 flex justify-center px-4">
          <div
            className={`text-3xl sm:text-4xl font-bold tracking-wide drop-shadow-[0_3px_12px_rgba(0,0,0,0.92)] ${
              hud.waveBannerTone === 'warning'
                ? 'text-rose-400'
                : hud.waveBannerTone === 'clear'
                ? 'text-emerald-400'
                : hud.waveBannerTone === 'boss'
                ? 'text-amber-400'
                : 'text-white'
            }`}
            style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
          >
            {hud.waveBannerText}
          </div>
        </div>
      )}

      {/* Boss Telegraph Warning + Quick Dodge Buttons */}
      {hud.bossWarning?.active && (
        <div className="absolute top-24 inset-x-0 flex flex-col items-center gap-2.5 px-4">
          <div className="text-center">
            <div
              className="text-2xl sm:text-3xl font-bold tracking-wide drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]"
              style={{
                fontFamily: '"Barlow Condensed", sans-serif',
                color: hud.bossWarning.accentColor,
              }}
            >
              {hud.bossWarning.title}
            </div>
            <div className="text-xs text-white/90 drop-shadow">{hud.bossWarning.subtitle}</div>
          </div>
          <div className="flex items-center gap-3 pointer-events-auto">
            <button
              onClick={() => onDodge('left')}
              className="min-h-[42px] px-4 rounded-lg bg-[#0b0f17]/85 hover:bg-slate-800 border border-white/15 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Move Left (A)</span>
            </button>
            <button
              onClick={() => onDodge('right')}
              className="min-h-[42px] px-4 rounded-lg bg-[#0b0f17]/85 hover:bg-slate-800 border border-white/15 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Move Right (D)</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bottom 4-Weapon Action Dock + Superpower Charge Callout */}
      {(hud.phase === 'PLAYING' || hud.phase === 'BOSS_FIGHT' || hud.phase === 'BOSS_INTRO') && (
        <div className="p-3 sm:p-5 flex flex-col items-center gap-2.5">
          {showSuperChargeBanner && superSlot && (
            <div
              className="w-full max-w-sm rounded-xl bg-[#070b14]/92 backdrop-blur-md px-4 py-2.5 border transition-all"
              style={{
                borderColor: superReady ? superSlot.accentHex : `${superSlot.accentHex}70`,
                boxShadow: superReady
                  ? `0 0 24px ${superSlot.accentHex}55`
                  : `0 0 14px ${superSlot.accentHex}28`,
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  {superReady && (
                    <ArrowUp
                      className="w-4 h-4 animate-bounce shrink-0"
                      style={{ color: superSlot.accentHex }}
                    />
                  )}
                  <span
                    className="text-sm font-bold uppercase tracking-wider leading-none"
                    style={{
                      fontFamily: '"Barlow Condensed", sans-serif',
                      color: superReady ? '#ffffff' : superSlot.accentHex,
                    }}
                  >
                    {superReady ? 'Super Ready — Jump Now!' : `Charging ${superSlot.name}`}
                  </span>
                </div>
                <span
                  className="text-sm font-bold tabular-nums leading-none"
                  style={{
                    fontFamily: '"Barlow Condensed", sans-serif',
                    color: superSlot.accentHex,
                  }}
                >
                  {superReady ? 'JUMP!' : `${Math.round(superProgress * 100)}%`}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${Math.round(superProgress * 100)}%`,
                    backgroundColor: superSlot.accentHex,
                    boxShadow: `0 0 10px ${superSlot.accentHex}`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pointer-events-auto w-full max-w-4xl">
            {slots.map((slot) => {
              const rem = hud.cooldowns[slot.spell] || 0;
              const ratio = Math.max(0, Math.min(1, rem / slot.cooldown));
              const fillPct = Math.max(0, Math.min(100, (1 - ratio) * 100));
              const isFlashing = hud.activeFlashSpell === slot.spell;
              const isSuper = Boolean(slot.isSuper);
              const ready = rem <= 0.02;
              const superChargingCard =
                isSuper &&
                ready &&
                controlMode === 'camera-motion' &&
                (superReady || superProgress > 0.04);

              return (
                <button
                  key={slot.spell}
                  onClick={() => onCastSpell(slot.spell)}
                  className={`group relative min-h-[68px] px-3.5 py-2.5 rounded-xl text-left overflow-hidden cursor-pointer transition-all duration-150 active:scale-[0.97] backdrop-blur-md border ${
                    isFlashing
                      ? 'scale-[1.03] bg-[#0d1526]/95 border-white/75'
                      : ready
                      ? 'bg-[#090f1c]/92 hover:bg-[#0e1729]/95'
                      : 'bg-[#050811]/95 border-white/12'
                  }`}
                  style={{
                    borderColor: isFlashing
                      ? '#ffffff'
                      : ready
                      ? superChargingCard
                        ? slot.accentHex
                        : `${slot.accentHex}75`
                      : `${slot.accentHex}2a`,
                    boxShadow: ready
                      ? isSuper
                        ? `0 0 22px ${slot.accentHex}${superChargingCard ? '55' : '30'}, inset 0 1px 0 rgba(255,255,255,0.12)`
                        : `0 6px 18px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)`
                      : '0 4px 14px rgba(0,0,0,0.5)',
                  }}
                >
                  {/* Top Energy Rail */}
                  <div
                    className="absolute inset-x-0 top-0 h-[2px] pointer-events-none transition-opacity"
                    style={{
                      backgroundColor: slot.accentHex,
                      opacity: ready ? 0.95 : 0.25,
                    }}
                  />

                  {/* High-Contrast Cooldown Reset Sweep (left-to-right 0% -> 100%) */}
                  {!ready && (
                    <div
                      className="absolute inset-y-0 left-0 pointer-events-none transition-[width] duration-75"
                      style={{
                        width: `${fillPct}%`,
                        background: `linear-gradient(90deg, ${slot.accentHex}14 0%, ${slot.accentHex}3d 100%)`,
                      }}
                    >
                      <div
                        className="absolute right-0 inset-y-0 w-[2px]"
                        style={{
                          backgroundColor: slot.accentHex,
                          boxShadow: `0 0 10px ${slot.accentHex}`,
                        }}
                      />
                    </div>
                  )}

                  {/* Superpower 2-Hand Hold Sweep when Armed/Charging */}
                  {superChargingCard && (
                    <div
                      className="absolute inset-y-0 left-0 pointer-events-none transition-[width] duration-75"
                      style={{
                        width: `${Math.round(superProgress * 100)}%`,
                        background: `linear-gradient(90deg, ${slot.accentHex}1f 0%, ${slot.accentHex}4d 100%)`,
                      }}
                    />
                  )}

                  {/* Card Foreground */}
                  <div className="relative z-10 flex items-center justify-between gap-2.5 pb-1">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-extrabold shrink-0 transition-opacity"
                        style={{
                          fontFamily: '"Barlow Condensed", sans-serif',
                          color: ready ? '#070b14' : slot.accentHex,
                          backgroundColor: ready ? slot.accentHex : `${slot.accentHex}1f`,
                          border: `1px solid ${slot.accentHex}${ready ? 'ff' : '45'}`,
                          boxShadow: ready ? `0 0 12px ${slot.accentHex}55` : undefined,
                        }}
                      >
                        {slot.hotkey.split(' ')[0]}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[13px] font-bold truncate leading-tight ${
                              ready ? 'text-white' : 'text-slate-200'
                            }`}
                          >
                            {slot.name}
                          </span>
                          {isSuper && (
                            <span
                              className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 leading-none"
                              style={{
                                color: slot.accentHex,
                                backgroundColor: `${slot.accentHex}24`,
                                border: `1px solid ${slot.accentHex}50`,
                              }}
                            >
                              Super
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] font-medium truncate mt-0.5 text-slate-300/85">
                          {superChargingCard
                            ? superReady
                              ? 'Jump Now!'
                              : `Hold Hands ${Math.round(superProgress * 100)}%`
                            : !ready
                            ? `Resetting · ${Math.round(fillPct)}%`
                            : `${slot.hotkey} · ${slot.poseLabel}`}
                        </div>
                      </div>
                    </div>

                    {/* Crisp Right-Side Timer / Ready Readout */}
                    <div className="shrink-0 text-right">
                      {!ready ? (
                        <span
                          className="text-xl font-extrabold tabular-nums leading-none tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
                          style={{
                            fontFamily: '"Barlow Condensed", sans-serif',
                            color: '#f8fafc',
                          }}
                        >
                          {rem.toFixed(1)}s
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider leading-none"
                          style={{
                            fontFamily: '"Barlow Condensed", sans-serif',
                            color: slot.accentHex,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full"
                            style={{
                              backgroundColor: slot.accentHex,
                              boxShadow: `0 0 6px ${slot.accentHex}`,
                            }}
                          />
                          {superChargingCard && superReady ? 'JUMP' : 'RDY'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* High-Visibility Bottom Recharge Progress Track */}
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-slate-900/95 pointer-events-none">
                    <div
                      className="h-full transition-[width] duration-75"
                      style={{
                        width: ready ? '100%' : `${fillPct}%`,
                        backgroundColor: slot.accentHex,
                        boxShadow: ready
                          ? `0 0 8px ${slot.accentHex}`
                          : `0 0 10px ${slot.accentHex}`,
                        opacity: ready ? 0.92 : 1,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

