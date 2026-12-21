import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pause,
  Play,
  Snowflake,
  Swords,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CYBER_STRIKE_CHAPTERS, ENEMY_ARCHETYPES } from '../chaptersData';
import { EnemyEntity, EnemyKind, OperativeState, VfxRing } from '../types';
import {
  CyberStrikeAssetPack,
  isChapterAssetsReady,
  preloadChapterAssets,
} from '../engine/SpriteAtlasProcessor';
import { renderCyberStrikeFrame } from '../engine/CyberStrikeRenderer';

interface CyberStrikeEnemyPreviewProps {
  assets: CyberStrikeAssetPack;
  initialChapterIndex?: number;
  onClose: () => void;
}

const DUMMY_OPERATIVE: OperativeState = {
  hp: 100,
  maxHp: 100,
  x: 0,
  targetX: 0,
  dodgeTimer: 0,
  recoilTimer: 0,
  lastSpell: 'pulse',
  runePulse: 0,
  hurtFlash: 0,
};

export const CyberStrikeEnemyPreview: React.FC<CyberStrikeEnemyPreviewProps> = ({
  assets,
  initialChapterIndex = 0,
  onClose,
}) => {
  const [chapterIdx, setChapterIdx] = useState(initialChapterIndex);
  const chapter = CYBER_STRIKE_CHAPTERS[chapterIdx];

  const chapterRoster = useMemo<EnemyKind[]>(
    () => [...chapter.enemyKinds, chapter.bossKind],
    [chapter]
  );

  const [selectedKind, setSelectedKind] = useState<EnemyKind>(chapterRoster[0]);
  const [isWalking, setIsWalking] = useState(true);
  const [depthZ, setDepthZ] = useState(60);
  const [isFrozen, setIsFrozen] = useState(false);
  const [isCharging, setIsCharging] = useState(false);
  const [speedMult, setSpeedMult] = useState(1);
  const [viewMode, setViewMode] = useState<'arena' | 'image'>('arena');
  const [formationMode, setFormationMode] = useState<'solo' | 'group'>('solo');
  const [imageVariant, setImageVariant] = useState<'cutout' | 'original'>('cutout');
  const [cutoutDataUrl, setCutoutDataUrl] = useState<string>('');
  const [flashPreview, setFlashPreview] = useState(false);
  const [loadedVersion, setLoadedVersion] = useState(0);
  const [isChapterLoading, setIsChapterLoading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Sync selection when chapter switches
  useEffect(() => {
    setSelectedKind(chapterRoster[0]);
  }, [chapterRoster]);

  // Lazy-load only the active preview chapter's backdrop and 6 enemies
  useEffect(() => {
    let active = true;
    if (isChapterAssetsReady(chapter.arenaKey, chapterRoster, false)) {
      setIsChapterLoading(false);
      setLoadedVersion((v) => v + 1);
      return () => {
        active = false;
      };
    }
    setIsChapterLoading(true);
    preloadChapterAssets(chapter.arenaKey, chapterRoster, false)
      .then(() => {
        if (!active) return;
        setIsChapterLoading(false);
        setLoadedVersion((v) => v + 1);
      })
      .catch(() => {
        if (!active) return;
        setIsChapterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [chapter.arenaKey, chapterRoster]);

  // Mutable animation state for crisp 60 FPS preview loop
  const simRef = useRef<{
    enemies: EnemyEntity[];
    homeOffsets: Array<{ dx: number; dz: number }>;
    rings: VfxRing[];
    dashTimer: number;
    hitFlashTimer: number;
    walkEnabled: boolean;
    depthZ: number;
    frozen: boolean;
    charging: boolean;
    speedMult: number;
  }>({
    enemies: [],
    homeOffsets: [],
    rings: [],
    dashTimer: 1.5,
    hitFlashTimer: 0,
    walkEnabled: true,
    depthZ: 60,
    frozen: false,
    charging: false,
    speedMult: 1,
  });

  useEffect(() => {
    simRef.current.walkEnabled = isWalking;
    simRef.current.depthZ = depthZ;
    simRef.current.frozen = isFrozen;
    simRef.current.charging = isCharging;
    simRef.current.speedMult = speedMult;
  }, [isWalking, depthZ, isFrozen, isCharging, speedMult]);

  // Rebuild preview entity (or squad formation) whenever selected enemy or formation mode changes
  useEffect(() => {
    const createPreviewUnit = (
      id: number,
      kind: EnemyKind,
      x: number,
      z: number,
      phaseOffset: number,
      bobOffset: number
    ): EnemyEntity => {
      const arch = ENEMY_ARCHETYPES[kind];
      return {
        id,
        kind,
        role: arch.role,
        pattern: arch.pattern,
        x,
        y: arch.baseY,
        z,
        baseY: arch.baseY,
        vx: 0,
        vz: -arch.speedZ,
        hp: arch.hp,
        maxHp: arch.hp,
        radius: arch.radius,
        worldHeight: arch.worldHeight,
        damage: arch.damage,
        attackRangeZ: arch.attackRangeZ,
        attackInterval: arch.attackInterval,
        attackTimer: 1.0,
        hitFlashTimer: 0,
        freezeTimer: 0,
        frostStacks: 0,
        burnTimer: 0,
        burnTickTimer: 0,
        poisonTimer: 0,
        poisonTickTimer: 0,
        slowTimer: 0,
        shieldHp: 0,
        chargeState: 'idle',
        bobPhase: bobOffset,
        walkPhase: phaseOffset,
        lastStepSign: 1,
        isAdvancing: true,
        knockbackVz: 0,
        accentColor: arch.accentColor,
        isBoss: Boolean(arch.isBoss),
        bossName: arch.isBoss ? arch.name : undefined,
        bossAuraColor: arch.isBoss ? arch.accentColor : undefined,
        scaleMultiplier: arch.isBoss ? 1.18 : 1.0,
      };
    };

    const startZ = isWalking ? 1080 : depthZ;
    const arch = ENEMY_ARCHETYPES[selectedKind];

    if (formationMode === 'solo') {
      simRef.current.enemies = [createPreviewUnit(1, selectedKind, 0, startZ, 0, 0)];
      simRef.current.homeOffsets = [{ dx: 0, dz: 0 }];
    } else if (arch.isBoss) {
      const escort = chapter.enemyKinds[1] ?? chapter.enemyKinds[0];
      simRef.current.homeOffsets = [
        { dx: -210, dz: 95 },
        { dx: 0, dz: 0 },
        { dx: 210, dz: 95 },
      ];
      simRef.current.enemies = [
        createPreviewUnit(1, escort, -210, startZ + 95, 0.4, 0.9),
        createPreviewUnit(2, selectedKind, 0, startZ, 0, 0),
        createPreviewUnit(3, escort, 210, startZ + 95, 2.2, 2.1),
      ];
    } else if (arch.role === 'tank') {
      // Heavy 3-unit vanguard wedge
      simRef.current.homeOffsets = [
        { dx: -200, dz: 105 },
        { dx: 0, dz: 0 },
        { dx: 200, dz: 105 },
      ];
      simRef.current.enemies = simRef.current.homeOffsets.map((off, idx) =>
        createPreviewUnit(idx + 1, selectedKind, off.dx, startZ + off.dz, idx * 1.45, idx * 0.9)
      );
    } else {
      // 4-unit tactical V-wedge pack for walkers, runners, turrets, & flyers
      simRef.current.homeOffsets = [
        { dx: -230, dz: 140 },
        { dx: -85, dz: 0 },
        { dx: 85, dz: 48 },
        { dx: 230, dz: 165 },
      ];
      simRef.current.enemies = simRef.current.homeOffsets.map((off, idx) =>
        createPreviewUnit(idx + 1, selectedKind, off.dx, startZ + off.dz, idx * 1.35, idx * 1.1)
      );
    }

    simRef.current.rings = [];
    simRef.current.dashTimer = 1.4;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.enemyKinds, formationMode, selectedKind]);

  // Sync cutout preview image URL when switching enemy or state
  useEffect(() => {
    if (viewMode !== 'image') return;
    const sp = assets.enemies[selectedKind];
    if (!sp) {
      setCutoutDataUrl('');
      return;
    }
    const srcCanvas = flashPreview ? sp.flash : isFrozen ? sp.frozen : sp.normal;
    setCutoutDataUrl(srcCanvas.toDataURL('image/png'));
  }, [assets, flashPreview, isFrozen, loadedVersion, selectedKind, viewMode]);

  // Keep canvas crisp on resize or when returning from Image view
  useEffect(() => {
    if (viewMode !== 'arena') return;
    const updateSize = () => {
      const canvas = canvasRef.current;
      const cont = containerRef.current;
      if (!canvas || !cont) return;
      const rect = cont.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [viewMode]);

  // Keyboard navigation across roster
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        const idx = chapterRoster.indexOf(selectedKind);
        setSelectedKind(chapterRoster[(idx + 1) % chapterRoster.length]);
      } else if (e.key === 'ArrowLeft') {
        const idx = chapterRoster.indexOf(selectedKind);
        setSelectedKind(chapterRoster[(idx - 1 + chapterRoster.length) % chapterRoster.length]);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsWalking((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chapterRoster, onClose, selectedKind]);

  // Live 60 FPS Preview Render Loop
  useEffect(() => {
    if (viewMode !== 'arena') return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const s = simRef.current;
      const moveScale = s.frozen ? 0.12 : s.speedMult;

      if (s.hitFlashTimer > 0) {
        s.hitFlashTimer = Math.max(0, s.hitFlashTimer - dt);
      }

      if (s.enemies.length > 0) {
        const primaryArch = ENEMY_ARCHETYPES[selectedKind];
        const stepSpeed = Math.max(48, primaryArch.speedZ) * moveScale;
        let shouldLoop = false;

        if (s.walkEnabled) {
          const minZ = Math.min(...s.enemies.map((e) => e.z));
          if (minZ - stepSpeed * dt < -120) {
            shouldLoop = true;
          }
        }

        s.enemies.forEach((en, idx) => {
          const home = s.homeOffsets[idx] ?? { dx: 0, dz: 0 };
          en.hitFlashTimer = s.hitFlashTimer;
          en.freezeTimer = s.frozen ? 1 : 0;
          en.chargeState = s.charging ? 'lock' : 'idle';
          if (en.attackAnimTimer && en.attackAnimTimer > 0) {
            en.attackAnimTimer = Math.max(0, en.attackAnimTimer - dt * moveScale);
          }

          if (s.walkEnabled) {
            en.isAdvancing = true;
            const strideFreq =
              en.kind === 'scrap_hound'
                ? 8.4
                : en.kind === 'ash_beetle'
                ? 7.8
                : en.kind === 'briar_runner'
                ? 7.6
                : en.kind === 'siege_sapper'
                ? 6.4
                : en.kind === 'vector_blade' || en.kind === 'stalker'
                ? 7.2
                : en.kind === 'wasp'
                ? 6.2
                : en.kind === 'drone' || en.kind === 'phase_mite' || en.kind === 'locust_skiff'
                ? 5.6
                : en.kind === 'rail_turret' || en.kind === 'magma_spitter'
                ? 4.2
                : en.kind === 'golem' || en.kind === 'moss_colossus'
                ? 3.6
                : en.kind === 'strider' || en.kind === 'prism_warden' || en.kind === 'aegis_sentinel'
                ? 4.1
                : en.kind === 'iron_juggernaut' || en.kind === 'overgrowth_sovereign'
                ? 4.0
                : en.kind === 'omega_sovereign'
                ? 4.6
                : en.kind === 'riptide_manta'
                ? 6.0
                : en.kind === 'abyssal_siren'
                ? 4.2
                : en.kind === 'depth_crusher'
                ? 3.8
                : en.kind === 'leviathan_core'
                ? 4.4
                : en.kind === 'frost_shrike'
                ? 6.4
                : en.kind === 'glacier_arbiter'
                ? 4.2
                : en.kind === 'tundra_ram'
                ? 3.7
                : en.kind === 'borealis_titan'
                ? 4.3
                : en.kind === 'dune_scarab'
                ? 6.6
                : en.kind === 'mirage_oracle'
                ? 4.2
                : en.kind === 'sandstone_colossus'
                ? 3.8
                : en.kind === 'helios_pharaoh'
                ? 4.4
                : en.kind === 'petal_wisp'
                ? 6.6
                : en.kind === 'tengu_gunner'
                ? 4.3
                : en.kind === 'oni_warden'
                ? 3.8
                : en.kind === 'shogun_ronin'
                ? 4.5
                : en.kind === 'cog_wasp'
                ? 6.8
                : en.kind === 'rivet_gunner'
                ? 4.2
                : en.kind === 'boiler_golem'
                ? 3.7
                : en.kind === 'chronos_architect'
                ? 4.4
                : en.kind === 'volt_moth'
                ? 6.9
                : en.kind === 'arc_lancer'
                ? 4.4
                : en.kind === 'thunder_brute'
                ? 3.8
                : en.kind === 'tempest_sovereign'
                ? 4.6
                : en.kind === 'star_falcon'
                ? 6.8
                : en.kind === 'orrery_mage'
                ? 4.2
                : en.kind === 'eclipse_knight'
                ? 3.7
                : en.kind === 'eclipse_monarch'
                ? 4.5
                : en.kind === 'spore_drifter'
                ? 6.4
                : en.kind === 'cap_shaman'
                ? 4.2
                : en.kind === 'lichen_brute'
                ? 3.7
                : en.kind === 'mycelial_warden'
                ? 4.5
                : en.kind === 'seraph_bell'
                ? 6.5
                : en.kind === 'choir_arbiter'
                ? 4.3
                : en.kind === 'sun_templar'
                ? 3.7
                : en.kind === 'dawn_seraphim'
                ? 4.5
                : en.kind === 'lantern_gull'
                ? 6.6
                : en.kind === 'corsair_gunner'
                ? 4.3
                : en.kind === 'anchor_brute'
                ? 3.7
                : en.kind === 'dread_admiral'
                ? 4.5
                : en.kind === 'prism_bat'
                ? 6.7
                : en.kind === 'quartz_arbalest'
                ? 4.3
                : en.kind === 'geode_juggernaut'
                ? 3.7
                : en.kind === 'crystal_sovereign'
                ? 4.6
                : en.kind === 'jade_crane'
                ? 6.6
                : en.kind === 'bamboo_marksman'
                ? 4.3
                : en.kind === 'terracotta_warden'
                ? 3.7
                : en.kind === 'jade_emperor'
                ? 4.7
                : en.kind === 'brass_owl'
                ? 6.6
                : en.kind === 'sextant_sage'
                ? 4.3
                : en.kind === 'meridian_titan'
                ? 3.7
                : en.kind === 'astrolabe_monarch'
                ? 4.7
                : en.kind === 'canyon_condor'
                ? 6.6
                : en.kind === 'mesa_archer'
                ? 4.3
                : en.kind === 'canyon_golem'
                ? 3.7
                : en.kind === 'canyon_sovereign'
                ? 4.8
                : en.kind === 'eclipse_wisp'
                ? 6.6
                : en.kind === 'umbra_duelist'
                ? 4.4
                : en.kind === 'corona_bastion'
                ? 3.7
                : en.kind === 'eclipse_archon'
                ? 4.8
                : en.kind === 'reef_nautilus'
                ? 6.6
                : en.kind === 'coral_harpooner'
                ? 4.4
                : en.kind === 'shell_colossus'
                ? 3.7
                : en.kind === 'coral_empress'
                ? 4.8
                : en.kind === 'archon' || en.kind === 'wyrm'
                ? 5.2
                : en.kind === 'thorn_sniper' || en.kind === 'ion_marksman'
                ? 5.0
                : en.role === 'runner' || en.role === 'flanker'
                ? 7.2
                : en.role === 'swarm'
                ? 5.8
                : en.role === 'tank'
                ? 4.4
                : 4.0;
            en.walkPhase += dt * strideFreq * moveScale;

            if (shouldLoop) {
              en.z = 1120 + home.dz;
              en.x = home.dx;
            } else {
              en.z -= stepSpeed * dt;
            }

            if (en.pattern === 'weave') {
              en.vx = Math.cos(now * 0.0024 + en.bobPhase) * 62;
              en.x =
                home.dx +
                Math.sin(now * 0.0024 + en.bobPhase) * (s.enemies.length > 1 ? 42 : 76);
            } else if (en.pattern === 'dash') {
              if (idx === 0) {
                s.dashTimer -= dt * moveScale;
                if (s.dashTimer <= 0) {
                  s.dashTimer = 1.45;
                  s.enemies.forEach((dUnit) => {
                    s.rings.push({
                      x: dUnit.x,
                      z: dUnit.z,
                      radius: 12,
                      maxRadius: 68,
                      color: dUnit.accentColor,
                      life: 0,
                      maxLife: 0.28,
                      lineWidth: 3,
                    });
                    dUnit.x = dUnit.x >= 0 ? dUnit.x - 95 : dUnit.x + 95;
                  });
                }
              }
              en.vx = en.x >= 0 ? 40 : -40;
            } else if (
              en.kind === 'golem' ||
              en.kind === 'rail_turret' ||
              en.kind === 'prism_warden' ||
              en.kind === 'magma_spitter' ||
              en.kind === 'strider' ||
              en.kind === 'moss_colossus' ||
              en.kind === 'aegis_sentinel' ||
              (en.isBoss && en.pattern === 'march')
            ) {
              en.vx = 0;
              en.x = home.dx;
              const sinStep = Math.sin(en.walkPhase);
              const sign = sinStep >= 0 ? 1 : -1;
              if (sign !== en.lastStepSign && moveScale > 0.3) {
                en.lastStepSign = sign;
                const isSpider = en.kind === 'rail_turret' || en.kind === 'magma_spitter';
                s.rings.push({
                  x: en.x + sign * (en.isBoss ? 40 : isSpider ? 22 : 26),
                  z: en.z,
                  radius: isSpider ? 6 : 10,
                  maxRadius: en.isBoss ? 90 : isSpider ? 34 : 56,
                  color: en.accentColor,
                  life: 0,
                  maxLife: 0.28,
                  lineWidth: isSpider ? 1.8 : 2.4,
                });
              }
            } else if (en.isBoss && en.pattern === 'hover') {
              const prevX = en.x;
              const targetX = home.dx + Math.sin(now * 0.0018) * 125;
              en.x += (targetX - en.x) * Math.min(1, dt * 3.4 * moveScale);
              en.vx = (en.x - prevX) / Math.max(0.001, dt);
            } else {
              en.vx = 0;
              en.x = home.dx;
            }
          } else {
            en.isAdvancing = false;
            en.z += (s.depthZ + home.dz * 0.65 - en.z) * Math.min(1, dt * 10);
            en.x += (home.dx - en.x) * Math.min(1, dt * 10);
            en.vx = 0;
            en.walkPhase += dt * 3.0 * moveScale;
          }
        });
      }

      s.rings = s.rings.filter((r) => {
        r.life += dt;
        r.radius = (r.life / r.maxLife) * r.maxRadius;
        return r.life < r.maxLife;
      });

      renderCyberStrikeFrame({
        ctx,
        width: canvas.width,
        height: canvas.height,
        timeSec: now / 1000,
        assets,
        arenaKey: chapter.arenaKey,
        atmosphere: chapter.atmosphere,
        operative: DUMMY_OPERATIVE,
        enemies: s.enemies,
        projectiles: [],
        enemyProjectiles: [],
        rings: s.rings,
        fields: [],
        beams: [],
        bolts: [],
        particles: [],
        damageNumbers: [],
        bossTelegraph: null,
        screenShake: 0,
        hideOperative: true,
      });
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [assets, chapter, selectedKind, viewMode]);

  const arch = ENEMY_ARCHETYPES[selectedKind];
  const currentIdx = chapterRoster.indexOf(selectedKind);

  const handleStep = (delta: number) => {
    setSelectedKind(chapterRoster[(currentIdx + delta + chapterRoster.length) % chapterRoster.length]);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0b0f17] text-slate-100 flex flex-col overflow-hidden"
      style={{ fontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif' }}
    >
      {/* Clean Header */}
      <header className="h-14 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-white/[0.08]">
        <div className="flex items-baseline gap-3 min-w-0">
          <h2
            className="text-xl sm:text-2xl font-bold text-white whitespace-nowrap"
            style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
          >
            Enemy Preview
          </h2>
          <span className="hidden sm:inline text-xs text-slate-400 truncate">
            Chapter {chapter.roman} · {chapter.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-slate-900 border border-white/[0.08] rounded-lg p-0.5">
            <button
              onClick={() => setViewMode('arena')}
              className={`min-h-[32px] px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'arena'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              <span>Live Arena</span>
            </button>
            <button
              onClick={() => setViewMode('image')}
              className={`min-h-[32px] px-3 rounded-md text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'image'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Image</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="min-h-[38px] px-3 rounded-lg hover:bg-white/[0.06] text-slate-200 text-sm font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Body Split: Roster Sidebar + Live Preview Stage */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left: Chapter Tabs & 6-Enemy List */}
        <aside className="lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] flex flex-col bg-[#0e1420]">
          {/* Chapter Tabs */}
          <div className="grid grid-cols-5 border-b border-white/[0.08] p-1.5 gap-1">
            {CYBER_STRIKE_CHAPTERS.map((ch, idx) => (
              <button
                key={ch.id}
                onClick={() => setChapterIdx(idx)}
                className={`min-h-[34px] rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  idx === chapterIdx
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {ch.roman}
              </button>
            ))}
          </div>

          {/* Enemy Roster */}
          <div className="flex lg:flex-col overflow-x-auto lg:overflow-y-auto divide-x lg:divide-x-0 lg:divide-y divide-white/[0.07]">
            {chapterRoster.map((kind) => {
              const info = ENEMY_ARCHETYPES[kind];
              const active = kind === selectedKind;
              return (
                <button
                  key={kind}
                  onClick={() => setSelectedKind(kind)}
                  className={`min-w-[160px] lg:min-w-0 px-4 py-3 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer shrink-0 ${
                    active ? 'bg-white/[0.08]' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold truncate ${
                        info.isBoss ? 'text-amber-400' : active ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {info.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {info.roleLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Live 2.5D Arena Canvas or Raw Sprite Image + Controls */}
        <div className="flex-1 min-h-0 flex flex-col">
          {/* Viewport */}
          <div
            ref={containerRef}
            className={`relative flex-1 min-h-[260px] overflow-hidden ${
              viewMode === 'image'
                ? imageVariant === 'original'
                  ? 'bg-white'
                  : 'bg-[#0f1623]'
                : 'bg-slate-950'
            }`}
          >
            {viewMode === 'arena' ? (
              <>
                <canvas ref={canvasRef} className="w-full h-full block" />
                {isChapterLoading && (
                  <div className="pointer-events-none absolute bottom-4 right-4 px-3 py-1.5 rounded-lg bg-[#0b0f17]/85 border border-white/10 text-xs text-slate-200 flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
                    <span>Loading Chapter {chapter.roman} sprites...</span>
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 sm:p-10">
                {imageVariant === 'cutout' && !cutoutDataUrl ? (
                  <div className="flex flex-col items-center gap-2 text-xs text-slate-400">
                    <span className="w-6 h-6 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
                    <span>Preparing cutout sprite...</span>
                  </div>
                ) : (
                  <img
                    src={
                      imageVariant === 'original'
                        ? assets.rawEnemyUrls[selectedKind]
                        : cutoutDataUrl
                    }
                    alt={arch.name}
                    className="max-w-full max-h-full object-contain select-none drop-shadow-[0_18px_36px_rgba(0,0,0,0.45)]"
                  />
                )}
              </div>
            )}

            {/* Subtle Top Overlay Info */}
            <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-3">
              <div>
                <div
                  className={`text-xs ${
                    viewMode === 'image' && imageVariant === 'original'
                      ? 'text-slate-600'
                      : 'text-slate-300'
                  }`}
                >
                  {arch.roleLabel} · {arch.pattern}
                  {viewMode === 'image' && assets.enemies[selectedKind]
                    ? ` · ${assets.enemies[selectedKind].width}×${assets.enemies[selectedKind].height}px`
                    : ''}
                </div>
                <div
                  className={`text-3xl font-bold leading-tight ${
                    viewMode === 'image' && imageVariant === 'original'
                      ? 'text-slate-900'
                      : 'text-white drop-shadow'
                  }`}
                  style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
                >
                  {arch.name}
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
                <button
                  onClick={() => handleStep(-1)}
                  className="w-9 h-9 rounded-lg bg-[#0b0f17]/80 hover:bg-slate-800 border border-white/10 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Previous enemy"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleStep(1)}
                  className="w-9 h-9 rounded-lg bg-[#0b0f17]/80 hover:bg-slate-800 border border-white/10 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Next enemy"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Control & Stats Bar */}
          <div className="shrink-0 bg-[#111827] border-t border-white/[0.08] p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {viewMode === 'arena' ? (
                <>
                  <button
                    onClick={() => setIsWalking((v) => !v)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isWalking
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    {isWalking ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isWalking ? 'Walking' : 'Idle Hold'}</span>
                  </button>

                  <button
                    onClick={() => setFormationMode((m) => (m === 'solo' ? 'group' : 'solo'))}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      formationMode === 'group'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{formationMode === 'group' ? 'Group Walk' : 'Solo'}</span>
                  </button>

                  <button
                    onClick={() => {
                      simRef.current.hitFlashTimer = 0.16;
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                    <span>Hit Flash</span>
                  </button>

                  <button
                    onClick={() => setIsFrozen((v) => !v)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      isFrozen
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Snowflake className="w-3.5 h-3.5" />
                    <span>Frozen</span>
                  </button>

                  <button
                    onClick={() => {
                      simRef.current.enemies.forEach((en) => {
                        const dur = en.pattern === 'stop-fire' ? 0.34 : 0.48;
                        en.attackAnimTimer = dur;
                        en.attackAnimDuration = dur;
                      });
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5 text-rose-400" />
                    <span>Attack Strike</span>
                  </button>

                  <button
                    onClick={() => setIsCharging((v) => !v)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      isCharging
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Charge Ring
                  </button>

                  {isWalking ? (
                    <div className="flex items-center gap-2 ml-auto text-xs text-slate-300 tabular-nums">
                      <span>Speed</span>
                      {[0.5, 1, 1.5].map((sp) => (
                        <button
                          key={sp}
                          onClick={() => setSpeedMult(sp)}
                          className={`px-2.5 py-1.5 rounded-md cursor-pointer ${
                            speedMult === sp
                              ? 'bg-white/15 text-white font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 ml-auto text-xs text-slate-300 tabular-nums">
                      {[
                        { label: 'Close', value: -110 },
                        { label: 'Mid', value: 240 },
                        { label: 'Far', value: 820 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          onClick={() => setDepthZ(preset.value)}
                          className={`px-2 py-1 rounded-md cursor-pointer ${
                            Math.abs(depthZ - preset.value) <= 25
                              ? 'bg-white/15 text-white font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <label className="flex items-center gap-2">
                        <span>Depth {depthZ}</span>
                        <input
                          type="range"
                          min={-130}
                          max={1180}
                          step={10}
                          value={depthZ}
                          onChange={(e) => setDepthZ(Number(e.target.value))}
                          className="w-28 accent-amber-500 cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <button
                    onClick={() => setImageVariant('cutout')}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      imageVariant === 'cutout'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Cutout Sprite
                  </button>
                  <button
                    onClick={() => setImageVariant('original')}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      imageVariant === 'original'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    Original Source
                  </button>
                  {imageVariant === 'cutout' && (
                    <>
                      <button
                        onClick={() => {
                          setFlashPreview((v) => !v);
                          if (!flashPreview) setIsFrozen(false);
                        }}
                        className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                          flashPreview
                            ? 'bg-amber-200 text-slate-950'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Hit Flash</span>
                      </button>
                      <button
                        onClick={() => {
                          setIsFrozen((v) => !v);
                          if (!isFrozen) setFlashPreview(false);
                        }}
                        className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                          isFrozen
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        <Snowflake className="w-3.5 h-3.5" />
                        <span>Frozen</span>
                      </button>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums pt-2 border-t border-white/[0.07]">
              <span>HP {arch.hp}</span>
              <span>Speed {arch.speedZ}</span>
              <span>Damage {arch.damage}</span>
              <span>Height {arch.worldHeight}</span>
              <span>Altitude {arch.baseY}</span>
              <span className="text-slate-300">{arch.behaviorSummary}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
