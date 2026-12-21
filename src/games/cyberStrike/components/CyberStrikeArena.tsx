import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveBossHUD,
  ChapterProgressRecord,
  CyberStrikeControlMode,
  CyberStrikeHUDState,
  CyberStrikePhase,
  DamageNumber,
  DifficultyId,
  EnemyEntity,
  EnemyKind,
  EnemyProjectileEntity,
  GroundField,
  OperativeState,
  PoseActionType,
  ProjectileEntity,
  SpellKind,
  VfxBeam,
  VfxChainBolt,
  VfxParticle,
  VfxRing,
  WaveBannerTone,
} from '../types';
import { CYBER_STRIKE_CHAPTERS, DIFFICULTY_MODES, ENEMY_ARCHETYPES } from '../chaptersData';
import { getChapterWaveMilestones, WaveDirector } from '../engine/WaveDirector';
import {
  CyberStrikeAssetPack,
  getCyberStrikeAssetCache,
  isChapterAssetsReady,
  preloadChapterAssets,
} from '../engine/SpriteAtlasProcessor';
import { PoseGestureClassifier } from '../engine/PoseGestureClassifier';
import { HERO_WORLD_Z } from '../engine/Pseudo3DMath';
import { renderCyberStrikeFrame } from '../engine/CyberStrikeRenderer';
import { cyberStrikeAudio } from '../engine/AudioEngine';
import { mediaPipeLite } from '../../../utils/mediapipeLite';
import { CyberStrikeCalibrationModal } from './CyberStrikeCalibrationModal';
import { CyberStrikeHub } from './CyberStrikeHub';
import { CyberStrikeHUD } from './CyberStrikeHUD';
import { CyberStrikeResultModal } from './CyberStrikeResultModal';
import { CyberStrikeEnemyPreview } from './CyberStrikeEnemyPreview';
import { Language } from '../../../utils/translations';

const STORAGE_KEY = 'cyber_strike_campaign_v4';

function loadProgress(): ChapterProgressRecord {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChapterProgressRecord>;
      return {
        unlockedChapterIndex: CYBER_STRIKE_CHAPTERS.length - 1,
        starsByChapter: parsed.starsByChapter ?? {},
        starsByChapterAndDiff: parsed.starsByChapterAndDiff ?? {},
        bestScore: parsed.bestScore ?? 0,
        bestTimeByChapter: parsed.bestTimeByChapter ?? {},
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    unlockedChapterIndex: CYBER_STRIKE_CHAPTERS.length - 1,
    starsByChapter: {},
    starsByChapterAndDiff: {},
    bestScore: 0,
    bestTimeByChapter: {},
  };
}

function saveProgress(rec: ChapterProgressRecord) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage write errors
  }
}

interface CyberStrikeArenaProps {
  initialControlMode?: CyberStrikeControlMode;
  onExitGame: () => void;
  language?: Language;
}

export const CyberStrikeArena: React.FC<CyberStrikeArenaProps> = ({
  initialControlMode = 'mouse-touch',
  onExitGame,
  language = 'en',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);
  const hasCalibratedRef = useRef<boolean>(false);
  const resumePhaseRef = useRef<'PLAYING' | 'BOSS_FIGHT' | 'BOSS_INTRO' | null>(null);

  const [assets] = useState<CyberStrikeAssetPack>(() => getCyberStrikeAssetCache());
  const assetsRef = useRef<CyberStrikeAssetPack>(assets);
  const [loadingChapterTitle, setLoadingChapterTitle] = useState<string | null>(null);
  const missionLoadTokenRef = useRef<number>(0);

  const [controlMode, setControlMode] = useState<CyberStrikeControlMode>(initialControlMode);
  const controlModeRef = useRef<CyberStrikeControlMode>(initialControlMode);
  useEffect(() => {
    controlModeRef.current = controlMode;
  }, [controlMode]);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isPausedMidGame, setIsPausedMidGame] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [progress, setProgress] = useState<ChapterProgressRecord>(loadProgress);

  const [hud, setHud] = useState<CyberStrikeHUDState>({
    phase: 'HUB',
    chapterIndex: 0,
    difficulty: 'operative',
    waveIndex: 0,
    waveTitle: CYBER_STRIKE_CHAPTERS[0].waves[0].title,
    totalWaves: CYBER_STRIKE_CHAPTERS[0].waves.length,
    killsTotal: 0,
    killsGoal: CYBER_STRIKE_CHAPTERS[0].totalKillsToBoss,
    waveKills: 0,
    waveKillsGoal: CYBER_STRIKE_CHAPTERS[0].waves[0].killsRequired,
    waveBannerText: null,
    waveBannerTone: 'normal',
    waveMilestones: getChapterWaveMilestones(CYBER_STRIKE_CHAPTERS[0]),
    missionTimeSec: 0,
    hp: 100,
    maxHp: 100,
    score: 0,
    combo: 0,
    maxCombo: 0,
    damageTaken: 0,
    cooldowns: {},
    activeFlashSpell: null,
    activeBoss: null,
    bossWarning: null,
    starsEarned: 3,
    poseStatusText: 'READY',
  });

  // Mutable 60 FPS Simulation Refs (Zero React re-renders per frame)
  const phaseRef = useRef<CyberStrikePhase>('HUB');
  const chapterIndexRef = useRef<number>(0);
  const difficultyRef = useRef<DifficultyId>('operative');
  const missionTimeRef = useRef<number>(0);
  const nextEntityIdRef = useRef<number>(1);
  const scoreRef = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const maxComboRef = useRef<number>(0);
  const damageTakenRef = useRef<number>(0);
  const screenShakeRef = useRef<number>(0);
  const hitStopTimerRef = useRef<number>(0);
  const aimWorldXRef = useRef<number>(0);
  const bossIntroTimerRef = useRef<number>(0);
  const waveBannerRef = useRef<{ text: string | null; timer: number; tone: WaveBannerTone }>({
    text: null,
    timer: 0,
    tone: 'normal',
  });
  const supportPulseTimerRef = useRef<number>(2.5);

  const waveDirectorRef = useRef<WaveDirector>(new WaveDirector());

  const operativeRef = useRef<OperativeState>({
    hp: 100,
    maxHp: 100,
    x: 0,
    targetX: 0,
    dodgeTimer: 0,
    recoilTimer: 0,
    lastSpell: 'pulse',
    runePulse: 0,
    hurtFlash: 0,
  });

  const enemiesRef = useRef<EnemyEntity[]>([]);
  const projectilesRef = useRef<ProjectileEntity[]>([]);
  const enemyProjectilesRef = useRef<EnemyProjectileEntity[]>([]);
  const ringsRef = useRef<VfxRing[]>([]);
  const fieldsRef = useRef<GroundField[]>([]);
  const beamsRef = useRef<VfxBeam[]>([]);
  const boltsRef = useRef<VfxChainBolt[]>([]);
  const particlesRef = useRef<VfxParticle[]>([]);
  const damageNumbersRef = useRef<DamageNumber[]>([]);
  const cooldownsRef = useRef<Partial<Record<SpellKind, number>>>({});
  const flashSpellRef = useRef<{ spell: SpellKind | null; timer: number }>({
    spell: null,
    timer: 0,
  });
  const superHoldProgressRef = useRef<number>(0);
  const superReadyRef = useRef<boolean>(false);
  const classifierRef = useRef(new PoseGestureClassifier());

  useEffect(() => {
    const ch = CYBER_STRIKE_CHAPTERS[hud.chapterIndex];
    if (!ch) return;
    let active = true;
    const enemyKinds: EnemyKind[] = [...ch.enemyKinds, ch.bossKind];
    if (isChapterAssetsReady(ch.arenaKey, enemyKinds, true)) return;
    preloadChapterAssets(ch.arenaKey, enemyKinds, true)
      .then((pack) => {
        if (!active) return;
        assetsRef.current = pack;
      })
      .catch(() => {
        // Non-blocking warm preload; combat entry will retry if needed
      });
    return () => {
      active = false;
    };
  }, [hud.chapterIndex]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setIsCameraActive(true);
    } catch {
      setIsCameraActive(false);
      setCameraError('Camera access was blocked or unavailable.');
    }
  }, []);

  useEffect(() => {
    if (controlMode === 'camera-motion') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [controlMode, startCamera, stopCamera]);

  const spawnParticles = useCallback(
    (x: number, y: number, z: number, color: string, count: number, speed = 175) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const elev = (Math.random() - 0.2) * speed;
        const spd = speed * (0.4 + Math.random() * 0.7);
        particlesRef.current.push({
          x,
          y,
          z,
          vx: Math.cos(a) * spd,
          vy: elev + 55,
          vz: Math.sin(a) * spd * 0.6,
          size: 4 + Math.random() * 6,
          color,
          life: 0,
          maxLife: 0.3 + Math.random() * 0.3,
        });
      }
    },
    []
  );

  const spawnDamageText = useCallback(
    (x: number, y: number, z: number, text: string, color: string, scale = 1.0) => {
      damageNumbersRef.current.push({
        x,
        y,
        z,
        vy: 88,
        text,
        color,
        life: 0,
        maxLife: 0.72,
        scale,
      });
    },
    []
  );

  const spawnEnemy = useCallback(
    (kind: EnemyKind, laneX: number, zOffset: number, diffId: DifficultyId, isClone = false) => {
      const arch = ENEMY_ARCHETYPES[kind];
      const diff = DIFFICULTY_MODES[diffId];
      const isBoss = Boolean(arch.isBoss);
      const hp = Math.max(8, Math.round(arch.hp * diff.hpMult * (isClone ? 0.55 : 1)));
      const dmg = Math.max(3, Math.round(arch.damage * diff.damageMult));

      enemiesRef.current.push({
        id: nextEntityIdRef.current++,
        kind,
        role: arch.role,
        pattern: arch.pattern,
        x: laneX,
        y: arch.baseY,
        z: zOffset,
        baseY: arch.baseY,
        vx: 0,
        vz: -arch.speedZ * diff.speedMult,
        hp,
        maxHp: hp,
        radius: arch.radius,
        worldHeight: arch.worldHeight,
        damage: dmg,
        attackRangeZ: arch.attackRangeZ,
        attackInterval: arch.attackInterval,
        attackTimer: 1.0 + Math.random() * 0.6,
        hitFlashTimer: 0,
        freezeTimer: 0,
        frostStacks: 0,
        burnTimer: 0,
        burnTickTimer: 0,
        poisonTimer: 0,
        poisonTickTimer: 0,
        slowTimer: 0,
        shieldHp: kind === 'aegis_sentinel' ? Math.round(hp * 0.35) : 0,
        isClone,
        didSplit: isClone,
        chargeState: 'idle',
        chargeTimer: arch.pattern === 'charge' ? 1.8 + Math.random() * 0.8 : undefined,
        bobPhase: Math.random() * Math.PI * 2,
        walkPhase: Math.random() * Math.PI * 2,
        lastStepSign: 1,
        isAdvancing: true,
        knockbackVz: 0,
        dashTimer: arch.pattern === 'dash' ? 1.3 + Math.random() * 0.7 : undefined,
        accentColor: arch.accentColor,
        isBoss,
        bossName: isBoss ? arch.name : undefined,
        bossAuraColor: isBoss ? arch.accentColor : undefined,
        scaleMultiplier: isBoss ? 1.18 : isClone ? 0.8 : 1.0,
        bossState: isBoss ? 'hover' : undefined,
        bossTimer: isBoss ? 1.15 : undefined,
        bossStepBudgetZ: isBoss ? 112 : undefined,
        bossVolleyRemaining: isBoss ? 0 : undefined,
        bossTargetX: isBoss ? 0 : undefined,
        bossTelegraphKind: arch.bossTelegraphKind,
        bossDidSummon: false,
        bossCycleCount: 0,
      });
    },
    []
  );

  const launchMission = useCallback(
    (
      cIndex: number,
      diffId: DifficultyId = difficultyRef.current,
      targetPhase: CyberStrikePhase = 'PLAYING'
    ) => {
      chapterIndexRef.current = cIndex;
      difficultyRef.current = diffId;
      missionTimeRef.current = 0;
      scoreRef.current = 0;
      comboRef.current = 0;
      maxComboRef.current = 0;
      damageTakenRef.current = 0;
      screenShakeRef.current = 0;
      hitStopTimerRef.current = 0;
      bossIntroTimerRef.current = 0;
      supportPulseTimerRef.current = 2.5;
      enemiesRef.current = [];
      projectilesRef.current = [];
      enemyProjectilesRef.current = [];
      ringsRef.current = [];
      fieldsRef.current = [];
      beamsRef.current = [];
      boltsRef.current = [];
      particlesRef.current = [];
      damageNumbersRef.current = [];
      cooldownsRef.current = {};

      const chapter = CYBER_STRIKE_CHAPTERS[cIndex];
      waveDirectorRef.current.reset(chapter);
      waveBannerRef.current = {
        text: targetPhase === 'PLAYING' ? `Wave 1 · ${chapter.waves[0].title}` : null,
        timer: targetPhase === 'PLAYING' ? 2.0 : 0,
        tone: 'normal',
      };

      operativeRef.current = {
        hp: 100,
        maxHp: 100,
        x: 0,
        targetX: 0,
        dodgeTimer: 0,
        recoilTimer: 0,
        lastSpell: chapter.weapons[0].slot.spell,
        runePulse: 0,
        hurtFlash: 0,
        superCast: undefined,
        attackAnim: undefined,
        floorVibeTimer: 0,
      };

      classifierRef.current.reset();
      superHoldProgressRef.current = 0;
      superReadyRef.current = false;
      resumePhaseRef.current = null;
      setIsPausedMidGame(false);
      phaseRef.current = targetPhase;

      setHud({
        phase: targetPhase,
        chapterIndex: cIndex,
        difficulty: diffId,
        waveIndex: 0,
        waveTitle: chapter.waves[0].title,
        totalWaves: chapter.waves.length,
        killsTotal: 0,
        killsGoal: chapter.totalKillsToBoss,
        waveKills: 0,
        waveKillsGoal: chapter.waves[0].killsRequired,
        waveBannerText: waveBannerRef.current.text,
        waveBannerTone: waveBannerRef.current.tone,
        waveMilestones: waveDirectorRef.current.getMilestones(chapter),
        missionTimeSec: 0,
        hp: 100,
        maxHp: 100,
        score: 0,
        combo: 0,
        maxCombo: 0,
        damageTaken: 0,
        cooldowns: {},
        activeFlashSpell: null,
        activeBoss: null,
        bossWarning: null,
        starsEarned: 3,
        poseStatusText: 'READY',
        superHoldProgress: 0,
        superReady: false,
      });
    },
    []
  );

  const startMission = useCallback(
    (
      cIndex: number,
      diffId: DifficultyId = difficultyRef.current,
      targetPhase: CyberStrikePhase = 'PLAYING'
    ) => {
      const token = ++missionLoadTokenRef.current;
      const chapter = CYBER_STRIKE_CHAPTERS[cIndex];

      if (targetPhase === 'HUB' || !chapter) {
        setLoadingChapterTitle(null);
        launchMission(cIndex, diffId, targetPhase);
        return;
      }

      const enemyKinds: EnemyKind[] = [...chapter.enemyKinds, chapter.bossKind];
      if (isChapterAssetsReady(chapter.arenaKey, enemyKinds, true)) {
        setLoadingChapterTitle(null);
        launchMission(cIndex, diffId, targetPhase);
        return;
      }

      setLoadingChapterTitle(`Chapter ${chapter.roman} · ${chapter.title}`);
      preloadChapterAssets(chapter.arenaKey, enemyKinds, true)
        .then((pack) => {
          assetsRef.current = pack;
        })
        .catch(() => {
          // Proceed safely even if a transient asset fetch fails
        })
        .finally(() => {
          if (token !== missionLoadTokenRef.current) return;
          setLoadingChapterTitle(null);
          launchMission(cIndex, diffId, targetPhase);
        });
    },
    [launchMission]
  );

  const pickTarget = useCallback((preferredX: number, directional = false): EnemyEntity | null => {
    const list = enemiesRef.current;
    if (list.length === 0) return null;
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;
    const dirSign = preferredX >= 0 ? 1 : -1;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (directional) {
        const withinCorridor = Math.abs(e.x - preferredX) <= e.radius + 215;
        const onPunchedSide = Math.abs(preferredX) < 85 || e.x * dirSign > -55;
        if (!withinCorridor || !onPunchedSide) continue;
      }
      const lateralPenalty = Math.abs(e.x - preferredX) * (directional ? 2.1 : 0.85);
      const distScore = e.z * (directional ? 0.45 : 1) + lateralPenalty;
      if (distScore < bestScore) {
        bestScore = distScore;
        best = e;
      }
    }
    return best;
  }, []);

  const applyDamage = useCallback(
    (enemy: EnemyEntity, dmg: number, kind: SpellKind, isSplash = false) => {
      let remaining = dmg;
      if (enemy.shieldHp > 0) {
        const isShred =
          kind === 'rift_drop' ||
          kind === 'tidal_lance' ||
          kind === 'aurora_beam' ||
          kind === 'scarab_ray' ||
          kind === 'katana_arc' ||
          kind === 'tesla_rail' ||
          kind === 'tempest_ray' ||
          kind === 'eclipse_beam' ||
          kind === 'briar_beam' ||
          kind === 'choir_beam' ||
          kind === 'keel_beam' ||
          kind === 'prism_lance' ||
          kind === 'bamboo_ray' ||
          kind === 'meridian_ray' ||
          kind === 'mesa_ray' ||
          kind === 'corona_ray' ||
          kind === 'reef_ray';
        const shieldDmg = isShred ? remaining * 1.6 : remaining;
        const absorbed = Math.min(enemy.shieldHp, shieldDmg);
        enemy.shieldHp -= absorbed;
        remaining = Math.max(0, remaining - absorbed * (isShred ? 0.5 : 1));
      }
      enemy.hp -= remaining;
      enemy.hitFlashTimer = 0.09;

      if (kind === 'cryo') {
        enemy.frostStacks += 1;
        if (enemy.frostStacks >= 2) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 2.5);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'thunderstorm') {
        enemy.freezeTimer = Math.max(enemy.freezeTimer, 2.1);
        enemy.slowTimer = Math.max(enemy.slowTimer, 3.2);
      } else if (kind === 'pulse') {
        enemy.frostStacks += 1;
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.3);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'mortar') {
        enemy.burnTimer = 2.4;
        enemy.burnTickTimer = 0.5;
      } else if (kind === 'meteor_impact') {
        enemy.burnTimer = 3.2;
        enemy.burnTickTimer = 0.45;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 120 : 320);
      } else if (kind === 'orbital_cataclysm') {
        enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.5);
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.8);
      } else if (kind === 'rift_drop') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.2);
      } else if (kind === 'whirlwind') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.7);
      } else if (kind === 'spore_bomb') {
        enemy.poisonTimer = 3.0;
        enemy.poisonTickTimer = 0.5;
        enemy.slowTimer = 2.2;
      } else if (kind === 'chrono_field') {
        enemy.slowTimer = 2.8;
      } else if (kind === 'boulder') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, isSplash ? 165 : 330);
      } else if (kind === 'harpoon_bolt') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 25 : 95);
      } else if (kind === 'depth_charge') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 80 : 210);
      } else if (kind === 'maelstrom_surge') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.9);
      } else if (kind === 'shard_burst') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.4);
        if (enemy.frostStacks >= 2) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 2.2);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'frost_mine') {
        enemy.freezeTimer = Math.max(enemy.freezeTimer, enemy.isBoss ? 0.85 : 1.75);
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.8);
      } else if (kind === 'aurora_beam') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.2);
      } else if (kind === 'glacier_fall') {
        enemy.freezeTimer = Math.max(enemy.freezeTimer, enemy.isBoss ? 0.6 : 1.35);
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.6);
      } else if (kind === 'sun_dart') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.0);
        enemy.burnTickTimer = Math.min(enemy.burnTickTimer || 0.5, 0.5);
      } else if (kind === 'sand_bomb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.8);
        enemy.burnTickTimer = 0.48;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 85 : 225);
      } else if (kind === 'scarab_ray') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.6);
        enemy.burnTickTimer = 0.48;
      } else if (kind === 'supernova_sun') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.0);
        enemy.burnTickTimer = 0.42;
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.8);
      } else if (kind === 'kunai_volley') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 28 : 100);
      } else if (kind === 'lantern_bomb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.6);
        enemy.burnTickTimer = 0.48;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 90 : 230);
      } else if (kind === 'katana_arc') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.0);
      } else if (kind === 'sakura_tempest') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.85);
      } else if (kind === 'cog_shuriken') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 30 : 108);
      } else if (kind === 'steam_mortar') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.7);
        enemy.burnTickTimer = 0.46;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 95 : 240);
      } else if (kind === 'tesla_rail') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.15);
      } else if (kind === 'chronos_overdrive') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 0.95);
      } else if (kind === 'spark_lance') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 32 : 114);
      } else if (kind === 'storm_orb') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.2);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 98 : 248);
      } else if (kind === 'tempest_ray') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.3);
      } else if (kind === 'eye_of_storm') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.0);
      } else if (kind === 'star_lance') {
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 34 : 118);
      } else if (kind === 'nebula_bomb') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.3);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 102 : 256);
      } else if (kind === 'eclipse_beam') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.4);
      } else if (kind === 'astral_cataclysm') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.05);
      } else if (kind === 'spore_dart') {
        enemy.poisonTimer = Math.max(enemy.poisonTimer, 2.4);
        enemy.poisonTickTimer = Math.min(enemy.poisonTickTimer || 0.5, 0.5);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 36 : 122);
      } else if (kind === 'amber_pod') {
        enemy.poisonTimer = Math.max(enemy.poisonTimer, 3.0);
        enemy.poisonTickTimer = 0.46;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 105 : 262);
      } else if (kind === 'briar_beam') {
        enemy.poisonTimer = Math.max(enemy.poisonTimer, 2.8);
        enemy.poisonTickTimer = 0.46;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.4);
      } else if (kind === 'mycelium_bloom') {
        enemy.poisonTimer = Math.max(enemy.poisonTimer, 2.6);
        enemy.poisonTickTimer = 0.44;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.1);
      } else if (kind === 'halo_dart') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.2);
        enemy.burnTickTimer = Math.min(enemy.burnTickTimer || 0.48, 0.48);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 38 : 126);
      } else if (kind === 'censer_orb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.0);
        enemy.burnTickTimer = 0.44;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 108 : 268);
      } else if (kind === 'choir_beam') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.8);
        enemy.burnTickTimer = 0.44;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.5);
      } else if (kind === 'radiant_judgment') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.8);
        enemy.burnTickTimer = 0.42;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.15);
      } else if (kind === 'ghost_bolt') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.3);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 40 : 132);
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.4);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'sea_mine') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.0);
        enemy.burnTickTimer = 0.44;
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 112 : 276);
      } else if (kind === 'keel_beam') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.6);
      } else if (kind === 'phantom_broadside') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.2);
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.6);
        enemy.burnTickTimer = 0.42;
      } else if (kind === 'shard_bolt') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.35);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 42 : 138);
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.5);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'geode_bomb') {
        enemy.freezeTimer = Math.max(enemy.freezeTimer, enemy.isBoss ? 0.65 : 1.15);
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.4);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 116 : 284);
      } else if (kind === 'prism_lance') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.7);
      } else if (kind === 'cathedral_nova') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.25);
        enemy.frostStacks += 1;
        if (enemy.frostStacks >= 2) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, enemy.isBoss ? 0.65 : 1.35);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'jade_dart') {
        enemy.poisonTimer = Math.max(enemy.poisonTimer, 2.2);
        enemy.poisonTickTimer = Math.min(enemy.poisonTickTimer || 0.48, 0.48);
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.4);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 44 : 144);
      } else if (kind === 'gourd_bomb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.0);
        enemy.burnTickTimer = 0.44;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.4);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 120 : 292);
      } else if (kind === 'bamboo_ray') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.8);
      } else if (kind === 'jade_monsoon') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.3);
        enemy.poisonTimer = Math.max(enemy.poisonTimer, 2.8);
        enemy.poisonTickTimer = 0.42;
      } else if (kind === 'comet_quill') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.45);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 46 : 150);
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.6);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'orrery_bomb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.1);
        enemy.burnTickTimer = 0.42;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.5);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 124 : 298);
      } else if (kind === 'meridian_ray') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.9);
      } else if (kind === 'solstice_ring') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.35);
        enemy.burnTimer = Math.max(enemy.burnTimer, 2.8);
        enemy.burnTickTimer = 0.4;
      } else if (kind === 'flint_dart') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.5);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 48 : 156);
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.65);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'canyon_bomb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.2);
        enemy.burnTickTimer = 0.4;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.6);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 128 : 304);
      } else if (kind === 'mesa_ray') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 3.0);
      } else if (kind === 'gorge_tempest') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.4);
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.0);
        enemy.burnTickTimer = 0.38;
      } else if (kind === 'corona_needle') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.55);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 50 : 162);
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.7);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'umbra_sphere') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.3);
        enemy.burnTickTimer = 0.38;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.7);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 132 : 312);
      } else if (kind === 'corona_ray') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 3.1);
      } else if (kind === 'totality_super') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.45);
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.1);
        enemy.burnTickTimer = 0.36;
      } else if (kind === 'pearl_dart') {
        enemy.frostStacks += 1;
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.6);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 52 : 168);
        if (enemy.frostStacks >= 3) {
          enemy.freezeTimer = Math.max(enemy.freezeTimer, 1.75);
          enemy.frostStacks = 0;
        }
      } else if (kind === 'coral_bomb') {
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.4);
        enemy.burnTickTimer = 0.36;
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.8);
        enemy.knockbackVz = Math.max(enemy.knockbackVz, enemy.isBoss ? 136 : 320);
      } else if (kind === 'reef_ray') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 3.2);
      } else if (kind === 'lagoon_surge') {
        enemy.slowTimer = Math.max(enemy.slowTimer, 1.5);
        enemy.burnTimer = Math.max(enemy.burnTimer, 3.2);
        enemy.burnTickTimer = 0.35;
      }

      // Echo Phantom splits once below 65% HP
      if (
        enemy.pattern === 'split' &&
        !enemy.didSplit &&
        enemy.hp > 0 &&
        enemy.hp <= enemy.maxHp * 0.65
      ) {
        enemy.didSplit = true;
        spawnEnemy(
          enemy.kind,
          Math.max(-310, Math.min(310, enemy.x + (enemy.x >= 0 ? -115 : 115))),
          Math.min(1180, enemy.z + 40),
          difficultyRef.current,
          true
        );
        spawnParticles(enemy.x, enemy.y + 80, enemy.z, '#e879f9', 10, 140);
      }

      // Siege Sapper speeds up when wounded below 50% HP
      if (enemy.kind === 'siege_sapper' && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
        enemy.enraged = true;
        enemy.vz *= 1.55;
        spawnParticles(enemy.x, enemy.y + enemy.worldHeight * 0.6, enemy.z, '#fb923c', 10, 175);
      }
    },
    [spawnEnemy, spawnParticles]
  );

  const executeSuperWeapon = useCallback(
    (spell: SpellKind, overrideLaneX: number) => {
      if (phaseRef.current !== 'PLAYING' && phaseRef.current !== 'BOSS_FIGHT') return;
      const chapter = CYBER_STRIKE_CHAPTERS[chapterIndexRef.current];
      const weaponSpec = chapter.weapons.find((w) => w.slot.spell === spell);
      if (!weaponSpec) return;

      const op = operativeRef.current;
      const target = pickTarget(overrideLaneX);
      const tx = target ? target.x : overrideLaneX;
      const tz = target ? target.z : 950;
      const spawnZ = HERO_WORLD_Z + 28;

      if (spell === 'thunderstorm') {
        cyberStrikeAudio.playThunderstorm();
        screenShakeRef.current = 15;
        ringsRef.current.push({
          x: op.x,
          z: HERO_WORLD_Z,
          radius: 36,
          maxRadius: 280,
          color: '#7dd3fc',
          life: 0,
          maxLife: 0.44,
          lineWidth: 5,
        });

        const sortedTargets = [...enemiesRef.current]
          .filter((e) => e.hp > 0)
          .sort((a, b) => a.z - b.z)
          .slice(0, 5);
        const strikePoints =
          sortedTargets.length >= 5
            ? sortedTargets.map((t) => ({ x: t.x, z: t.z }))
            : [
                ...sortedTargets.map((t) => ({ x: t.x, z: t.z })),
                ...[
                  { x: -250, z: 620 },
                  { x: -95, z: 820 },
                  { x: 0, z: 690 },
                  { x: 115, z: 840 },
                  { x: 255, z: 610 },
                ].slice(sortedTargets.length),
              ];

        const hitSet = new Set<number>();
        strikePoints.forEach((pt) => {
          const boltPts: { x: number; y: number; z: number }[] = [];
          const branchPts: { x: number; y: number; z: number }[] = [];
          const segs = 6;
          for (let s = 0; s <= segs; s++) {
            const frac = s / segs;
            const jitter = s === 0 || s === segs ? 0 : (Math.random() - 0.5) * 95;
            const yVal = 680 * (1 - frac) + 12 * frac;
            boltPts.push({ x: pt.x + jitter, y: yVal, z: pt.z + (Math.random() - 0.5) * 28 });
            if (s >= 2 && s <= 5) {
              branchPts.push({
                x: pt.x + jitter + (Math.random() > 0.5 ? 65 : -65) * frac,
                y: yVal,
                z: pt.z,
              });
            }
          }
          boltsRef.current.push({ points: boltPts, color: '#38bdf8', life: 0, maxLife: 0.42 });
          if (branchPts.length >= 2) {
            boltsRef.current.push({ points: branchPts, color: '#bae6fd', life: 0, maxLife: 0.34 });
          }

          ringsRef.current.push({
            x: pt.x,
            z: pt.z,
            radius: 18,
            maxRadius: weaponSpec.splashRadius,
            color: '#7dd3fc',
            life: 0,
            maxLife: 0.44,
            lineWidth: 5,
          });
          spawnParticles(pt.x, 34, pt.z, '#e0f2fe', 14, 230);
          spawnParticles(pt.x, 55, pt.z, '#38bdf8', 10, 190);

          for (let eIdx = 0; eIdx < enemiesRef.current.length; eIdx++) {
            const en = enemiesRef.current[eIdx];
            const dist = Math.hypot(en.x - pt.x, en.z - pt.z);
            if (dist <= weaponSpec.splashRadius + en.radius * 0.5) {
              const dmg = hitSet.has(en.id)
                ? Math.round(weaponSpec.damage * 0.45)
                : weaponSpec.damage;
              hitSet.add(en.id);
              applyDamage(en, dmg, 'thunderstorm', dist > en.radius);
            }
          }
        });
      } else if (spell === 'whirlwind') {
        cyberStrikeAudio.playWhirlwind();
        screenShakeRef.current = 12;
        const fieldX = Math.max(-240, Math.min(240, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(400, Math.min(1000, target ? target.z : 690));
        fieldsRef.current.push({
          kind: 'whirlwind',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.2,
          color: '#c084fc',
        });
        ringsRef.current.push({
          x: fieldX,
          z: fieldZ,
          radius: 30,
          maxRadius: weaponSpec.splashRadius,
          color: '#c084fc',
          life: 0,
          maxLife: 0.48,
          lineWidth: 6,
        });
        spawnParticles(fieldX, 85, fieldZ, '#c084fc', 22, 240);
        spawnParticles(fieldX, 110, fieldZ, '#38bdf8', 14, 210);
      } else if (spell === 'meteor_impact') {
        cyberStrikeAudio.playMeteorImpact(false);
        screenShakeRef.current = 12;
        const landX = Math.max(-260, Math.min(260, target ? target.x : overrideLaneX));
        const landZ = Math.max(400, Math.min(980, target ? target.z : 720));

        // Immediate orbital strike lock ring on the ground
        ringsRef.current.push({
          x: landX,
          z: landZ,
          radius: weaponSpec.splashRadius * 0.9,
          maxRadius: 24,
          color: '#fb923c',
          life: 0,
          maxLife: 0.28,
          lineWidth: 5,
        });

        // 1 colossal hypersonic primary comet + 2 staggered flanking orbital shards
        const salvos = [
          { dx: 0, dz: 0, startY: 880, dur: 0.25, dmgMult: 1.0, radMult: 1.0 },
          { dx: -135, dz: -45, startY: 1060, dur: 0.34, dmgMult: 0.55, radMult: 0.72 },
          { dx: 135, dz: 50, startY: 1220, dur: 0.42, dmgMult: 0.55, radMult: 0.72 },
        ];
        salvos.forEach((s) => {
          const txS = Math.max(-310, Math.min(310, landX + s.dx));
          const tzS = Math.max(360, Math.min(1040, landZ + s.dz));
          const sx = txS - 180;
          const sz = tzS + 190;
          projectilesRef.current.push({
            id: nextEntityIdRef.current++,
            kind: 'meteor_impact',
            x: sx,
            y: s.startY,
            z: sz,
            vx: (txS - sx) / s.dur,
            vy: (14 - s.startY) / s.dur,
            vz: (tzS - sz) / s.dur,
            damage: Math.round(weaponSpec.damage * s.dmgMult),
            splashRadius: Math.round(weaponSpec.splashRadius * s.radMult),
            targetId: target?.id ?? null,
            life: 0,
            maxLife: 1.4,
            rotation: 0,
          });
        });
      } else if (spell === 'rift_drop') {
        cyberStrikeAudio.playRiftDrop();
        screenShakeRef.current = 13;
        const riftX = Math.max(-240, Math.min(240, target ? target.x : overrideLaneX));
        const riftZ = Math.max(380, Math.min(980, target ? target.z : 680));
        fieldsRef.current.push({
          kind: 'rift',
          x: riftX,
          z: riftZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 3.4,
          color: '#10b981',
        });
        ringsRef.current.push({
          x: riftX,
          z: riftZ,
          radius: 26,
          maxRadius: weaponSpec.splashRadius,
          color: '#10b981',
          life: 0,
          maxLife: 0.48,
          lineWidth: 6,
        });
        spawnParticles(riftX, 240, riftZ, '#34d399', 22, 230);
      } else if (spell === 'orbital_cataclysm') {
        cyberStrikeAudio.playOrbitalCataclysm();
        hitStopTimerRef.current = 0.048;
        screenShakeRef.current = 17;

        const centerX = Math.max(-180, Math.min(180, target ? target.x : overrideLaneX));
        const centerZ = Math.max(460, Math.min(940, target ? target.z : 710));
        const lanes = [centerX - 185, centerX, centerX + 185];
        lanes.forEach((lx, idx) => {
          const clampedX = Math.max(-340, Math.min(340, lx));
          beamsRef.current.push({
            x: clampedX,
            y: 88,
            zStart: spawnZ,
            zEnd: 1380,
            color: idx === 1 ? '#f8fafc' : '#22d3ee',
            life: 0,
            maxLife: 0.46,
            width: idx === 1 ? 82 : 52,
          });
          boltsRef.current.push({
            points: [
              { x: clampedX, y: 700, z: centerZ },
              { x: clampedX + (Math.random() - 0.5) * 32, y: 340, z: centerZ },
              { x: clampedX, y: 12, z: centerZ },
            ],
            color: '#22d3ee',
            life: 0,
            maxLife: 0.42,
          });
        });

        ringsRef.current.push(
          {
            x: centerX,
            z: centerZ,
            radius: 34,
            maxRadius: weaponSpec.splashRadius,
            color: '#22d3ee',
            life: 0,
            maxLife: 0.52,
            lineWidth: 7,
          },
          {
            x: centerX,
            z: centerZ,
            radius: 18,
            maxRadius: weaponSpec.splashRadius * 0.65,
            color: '#f8fafc',
            life: 0,
            maxLife: 0.4,
            lineWidth: 5,
          }
        );
        spawnParticles(centerX, 95, centerZ, '#22d3ee', 26, 280);
        spawnParticles(centerX, 125, centerZ, '#ffffff', 16, 240);

        for (let i = 0; i < enemiesRef.current.length; i++) {
          const en = enemiesRef.current[i];
          const distToCore = Math.hypot(en.x - centerX, en.z - centerZ);
          const inLane = lanes.some((lx) => Math.abs(en.x - lx) <= en.radius + 78);
          if (distToCore <= weaponSpec.splashRadius + en.radius * 0.5 || inLane) {
            applyDamage(en, weaponSpec.damage, 'orbital_cataclysm', distToCore > en.radius * 1.4);
            spawnParticles(en.x, en.y + en.worldHeight * 0.45, en.z, '#7dd3fc', 10, 190);
          }
        }
      } else if (spell === 'maelstrom_surge') {
        cyberStrikeAudio.playMaelstromSurge();
        screenShakeRef.current = 14;
        const fieldX = Math.max(-230, Math.min(230, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(400, Math.min(980, target ? target.z : 690));
        fieldsRef.current.push({
          kind: 'maelstrom',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.4,
          color: '#14b8a6',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 32,
            maxRadius: weaponSpec.splashRadius,
            color: '#2dd4bf',
            life: 0,
            maxLife: 0.5,
            lineWidth: 7,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 18,
            maxRadius: weaponSpec.splashRadius * 0.65,
            color: '#5eead4',
            life: 0,
            maxLife: 0.4,
            lineWidth: 4.5,
          }
        );
        spawnParticles(fieldX, 90, fieldZ, '#2dd4bf', 24, 260);
        spawnParticles(fieldX, 125, fieldZ, '#5eead4', 16, 225);
      } else if (spell === 'glacier_fall') {
        cyberStrikeAudio.playGlacierFall();
        screenShakeRef.current = 15;
        const fieldX = Math.max(-220, Math.min(220, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'glacier_storm',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.2,
          color: '#f472b6',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 34,
            maxRadius: weaponSpec.splashRadius,
            color: '#60a5fa',
            life: 0,
            maxLife: 0.52,
            lineWidth: 7,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 18,
            maxRadius: weaponSpec.splashRadius * 0.66,
            color: '#f472b6',
            life: 0,
            maxLife: 0.42,
            lineWidth: 4.5,
          }
        );
        spawnParticles(fieldX, 180, fieldZ, '#e0f2fe', 26, 270);
        spawnParticles(fieldX, 130, fieldZ, '#f472b6', 18, 240);
      } else if (spell === 'supernova_sun') {
        cyberStrikeAudio.playSupernovaSun();
        screenShakeRef.current = 16;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'solar_nova',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.3,
          color: '#f59e0b',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 36,
            maxRadius: weaponSpec.splashRadius,
            color: '#facc15',
            life: 0,
            maxLife: 0.54,
            lineWidth: 7.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 20,
            maxRadius: weaponSpec.splashRadius * 0.68,
            color: '#f43f5e',
            life: 0,
            maxLife: 0.44,
            lineWidth: 5,
          }
        );
        spawnParticles(fieldX, 175, fieldZ, '#facc15', 28, 290);
        spawnParticles(fieldX, 110, fieldZ, '#f43f5e', 18, 250);
      } else if (spell === 'sakura_tempest') {
        cyberStrikeAudio.playSakuraTempest();
        screenShakeRef.current = 16;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'sakura_storm',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.4,
          color: '#e11d48',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 36,
            maxRadius: weaponSpec.splashRadius,
            color: '#fb7185',
            life: 0,
            maxLife: 0.56,
            lineWidth: 7.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 20,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#fde68a',
            life: 0,
            maxLife: 0.46,
            lineWidth: 4.8,
          }
        );
        spawnParticles(fieldX, 185, fieldZ, '#fda4af', 28, 285);
        spawnParticles(fieldX, 120, fieldZ, '#e11d48', 20, 255);
      } else if (spell === 'chronos_overdrive') {
        cyberStrikeAudio.playChronosOverdrive();
        screenShakeRef.current = 17;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'chronos_vortex',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.5,
          color: '#eab308',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 36,
            maxRadius: weaponSpec.splashRadius,
            color: '#fbbf24',
            life: 0,
            maxLife: 0.56,
            lineWidth: 7.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 20,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#34d399',
            life: 0,
            maxLife: 0.46,
            lineWidth: 5,
          }
        );
        spawnParticles(fieldX, 190, fieldZ, '#fbbf24', 28, 290);
        spawnParticles(fieldX, 125, fieldZ, '#10b981', 22, 260);
      } else if (spell === 'eye_of_storm') {
        cyberStrikeAudio.playEyeOfStorm();
        screenShakeRef.current = 18;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'maelstrom_eye',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.6,
          color: '#facc15',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 36,
            maxRadius: weaponSpec.splashRadius,
            color: '#facc15',
            life: 0,
            maxLife: 0.56,
            lineWidth: 7.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 20,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#38bdf8',
            life: 0,
            maxLife: 0.46,
            lineWidth: 5,
          }
        );
        spawnParticles(fieldX, 195, fieldZ, '#facc15', 30, 300);
        spawnParticles(fieldX, 130, fieldZ, '#38bdf8', 22, 265);
      } else if (spell === 'astral_cataclysm') {
        cyberStrikeAudio.playAstralCataclysm();
        screenShakeRef.current = 19;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'nebula_rift',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.8,
          color: '#f472b6',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 36,
            maxRadius: weaponSpec.splashRadius,
            color: '#f472b6',
            life: 0,
            maxLife: 0.58,
            lineWidth: 8,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 20,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#fbbf24',
            life: 0,
            maxLife: 0.48,
            lineWidth: 5,
          }
        );
        spawnParticles(fieldX, 200, fieldZ, '#f472b6', 32, 310);
        spawnParticles(fieldX, 135, fieldZ, '#c084fc', 24, 270);
      } else if (spell === 'mycelium_bloom') {
        cyberStrikeAudio.playMyceliumBloom();
        screenShakeRef.current = 19;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'spore_bloom',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.8,
          color: '#34d399',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 36,
            maxRadius: weaponSpec.splashRadius,
            color: '#34d399',
            life: 0,
            maxLife: 0.58,
            lineWidth: 8,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 20,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#f59e0b',
            life: 0,
            maxLife: 0.48,
            lineWidth: 5,
          }
        );
        spawnParticles(fieldX, 200, fieldZ, '#34d399', 32, 300);
        spawnParticles(fieldX, 135, fieldZ, '#f59e0b', 24, 265);
      } else if (spell === 'radiant_judgment') {
        cyberStrikeAudio.playRadiantJudgment();
        screenShakeRef.current = 20;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'dawn_sanctum',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 4.9,
          color: '#fbbf24',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#fbbf24',
            life: 0,
            maxLife: 0.6,
            lineWidth: 8.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#f43f5e',
            life: 0,
            maxLife: 0.5,
            lineWidth: 5.2,
          }
        );
        spawnParticles(fieldX, 210, fieldZ, '#fef3c7', 34, 315);
        spawnParticles(fieldX, 140, fieldZ, '#fbbf24', 26, 275);
      } else if (spell === 'phantom_broadside') {
        cyberStrikeAudio.playPhantomBroadside();
        screenShakeRef.current = 21;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'phantom_tide',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.0,
          color: '#5eead4',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#5eead4',
            life: 0,
            maxLife: 0.62,
            lineWidth: 8.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#f59e0b',
            life: 0,
            maxLife: 0.52,
            lineWidth: 5.4,
          }
        );
        spawnParticles(fieldX, 210, fieldZ, '#5eead4', 34, 320);
        spawnParticles(fieldX, 140, fieldZ, '#f59e0b', 28, 280);
      } else if (spell === 'cathedral_nova') {
        cyberStrikeAudio.playCathedralNova();
        screenShakeRef.current = 22;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'prism_bloom',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.0,
          color: '#c084fc',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#c084fc',
            life: 0,
            maxLife: 0.62,
            lineWidth: 8.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#5eead4',
            life: 0,
            maxLife: 0.52,
            lineWidth: 5.4,
          }
        );
        spawnParticles(fieldX, 220, fieldZ, '#e879f9', 36, 330);
        spawnParticles(fieldX, 145, fieldZ, '#5eead4', 28, 290);
      } else if (spell === 'jade_monsoon') {
        cyberStrikeAudio.playJadeMonsoon();
        screenShakeRef.current = 22;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'jade_spiral',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.0,
          color: '#34d399',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#34d399',
            life: 0,
            maxLife: 0.62,
            lineWidth: 8.5,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#fcd34d',
            life: 0,
            maxLife: 0.52,
            lineWidth: 5.4,
          }
        );
        spawnParticles(fieldX, 220, fieldZ, '#34d399', 36, 335);
        spawnParticles(fieldX, 145, fieldZ, '#fcd34d', 28, 295);
      } else if (spell === 'solstice_ring') {
        cyberStrikeAudio.playSolsticeRing();
        screenShakeRef.current = 23;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'astrolabe_field',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.1,
          color: '#f5c56b',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#f5c56b',
            life: 0,
            maxLife: 0.64,
            lineWidth: 8.8,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#38bdf8',
            life: 0,
            maxLife: 0.54,
            lineWidth: 5.6,
          }
        );
        spawnParticles(fieldX, 224, fieldZ, '#f5c56b', 38, 340);
        spawnParticles(fieldX, 148, fieldZ, '#38bdf8', 30, 300);
      } else if (spell === 'gorge_tempest') {
        cyberStrikeAudio.playGorgeTempest();
        screenShakeRef.current = 24;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'canyon_vortex',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.2,
          color: '#2dd4bf',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#2dd4bf',
            life: 0,
            maxLife: 0.65,
            lineWidth: 9.0,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#fb923c',
            life: 0,
            maxLife: 0.55,
            lineWidth: 5.8,
          }
        );
        spawnParticles(fieldX, 228, fieldZ, '#2dd4bf', 40, 345);
        spawnParticles(fieldX, 152, fieldZ, '#fb923c', 32, 305);
      } else if (spell === 'totality_super') {
        cyberStrikeAudio.playTotalitySuper();
        screenShakeRef.current = 25;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'eclipse_well',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.4,
          color: '#fb7185',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#fb7185',
            life: 0,
            maxLife: 0.66,
            lineWidth: 9.2,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#fde68a',
            life: 0,
            maxLife: 0.56,
            lineWidth: 6.0,
          }
        );
        spawnParticles(fieldX, 232, fieldZ, '#fb7185', 42, 355);
        spawnParticles(fieldX, 156, fieldZ, '#fde68a', 34, 315);
      } else if (spell === 'lagoon_surge') {
        cyberStrikeAudio.playLagoonSurge();
        screenShakeRef.current = 26;
        const fieldX = Math.max(-210, Math.min(210, target ? target.x : overrideLaneX));
        const fieldZ = Math.max(410, Math.min(980, target ? target.z : 700));
        fieldsRef.current.push({
          kind: 'coral_gyre',
          x: fieldX,
          z: fieldZ,
          radius: weaponSpec.splashRadius,
          damagePerTick: weaponSpec.damage,
          tickTimer: 0.04,
          life: 0,
          maxLife: 5.5,
          color: '#2dd4bf',
        });
        ringsRef.current.push(
          {
            x: fieldX,
            z: fieldZ,
            radius: 38,
            maxRadius: weaponSpec.splashRadius,
            color: '#2dd4bf',
            life: 0,
            maxLife: 0.68,
            lineWidth: 9.4,
          },
          {
            x: fieldX,
            z: fieldZ,
            radius: 22,
            maxRadius: weaponSpec.splashRadius * 0.72,
            color: '#fb7185',
            life: 0,
            maxLife: 0.58,
            lineWidth: 6.2,
          }
        );
        spawnParticles(fieldX, 236, fieldZ, '#2dd4bf', 44, 360);
        spawnParticles(fieldX, 160, fieldZ, '#fb7185', 36, 320);
      }
    },
    [applyDamage, pickTarget, spawnParticles]
  );

  const castSpell = useCallback(
    (spell: SpellKind, overrideLaneX?: number, directional = false) => {
      if (phaseRef.current !== 'PLAYING' && phaseRef.current !== 'BOSS_FIGHT') return;
      if ((cooldownsRef.current[spell] ?? 0) > 0) return;

      cyberStrikeAudio.unlock();
      const chapter = CYBER_STRIKE_CHAPTERS[chapterIndexRef.current];
      const weaponSpec = chapter.weapons.find((w) => w.slot.spell === spell);
      if (!weaponSpec) return;

      const op = operativeRef.current;
      const aimX = overrideLaneX ?? aimWorldXRef.current;

      // Superpower weapons perform a ~1s cinematic power-charge -> high jump -> ground-vibrating slam
      if (weaponSpec.slot.isSuper) {
        if (op.superCast) return;
        cooldownsRef.current[spell] = weaponSpec.slot.cooldown;
        op.lastSpell = spell;
        op.runePulse = 1.45;
        flashSpellRef.current = { spell, timer: 0.95 };
        op.superCast = {
          spell,
          aimX,
          elapsed: 0,
          duration: 1.0,
          accentColor: weaponSpec.slot.accentHex,
          fired: false,
        };
        cyberStrikeAudio.playSuperCharge();
        ringsRef.current.push({
          x: op.x,
          z: HERO_WORLD_Z,
          radius: 140,
          maxRadius: 215,
          color: weaponSpec.slot.accentHex,
          life: 0,
          maxLife: 0.42,
          lineWidth: 4,
        });
        spawnParticles(op.x, 125, HERO_WORLD_Z + 8, weaponSpec.slot.accentHex, 14, 150);
        return;
      }

      const target = pickTarget(aimX, directional);
      const tx = target ? target.x : aimX;
      const ty = target ? target.y + target.worldHeight * 0.45 : 70;
      const tz = target ? target.z : 950;
      const spawnZ = HERO_WORLD_Z + 28;

      const animDur =
        spell === 'pulse' ||
        spell === 'cryo' ||
        spell === 'prism' ||
        spell === 'nova_scatter' ||
        spell === 'harpoon_bolt' ||
        spell === 'shard_burst' ||
        spell === 'sun_dart' ||
        spell === 'kunai_volley' ||
        spell === 'cog_shuriken' ||
        spell === 'spark_lance' ||
        spell === 'star_lance' ||
        spell === 'spore_dart' ||
        spell === 'halo_dart' ||
        spell === 'ghost_bolt' ||
        spell === 'shard_bolt' ||
        spell === 'jade_dart' ||
        spell === 'comet_quill' ||
        spell === 'flint_dart' ||
        spell === 'corona_needle' ||
        spell === 'pearl_dart'
          ? 0.25
          : 0.36;
      cooldownsRef.current[spell] = weaponSpec.slot.cooldown;
      op.lastSpell = spell;
      op.runePulse = 1.0;
      op.recoilTimer = 0.2;
      op.attackAnim = {
        spell,
        elapsed: 0,
        duration: animDur,
        accentColor: weaponSpec.slot.accentHex,
        aimDir: Math.max(-1, Math.min(1, (tx - op.x) / 220)),
      };
      flashSpellRef.current = { spell, timer: 0.2 };

      if (spell === 'pulse' || spell === 'cryo') {
        cyberStrikeAudio.playCryoBolt();
        const muzzleX = op.x + (tx < op.x - 20 ? -22 : 22);
        const travelTime = Math.max(0.22, (tz - spawnZ) / 1540);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: spell,
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.35,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'harpoon_bolt') {
        cyberStrikeAudio.playHarpoonBolt();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.2, (tz - spawnZ) / 1680);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'harpoon_bolt',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'shard_burst') {
        cyberStrikeAudio.playShardBurst();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.19, (tz - spawnZ) / 1720);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'shard_burst',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'sun_dart') {
        cyberStrikeAudio.playSunDart();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.18, (tz - spawnZ) / 1760);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'sun_dart',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'kunai_volley') {
        cyberStrikeAudio.playKunaiVolley();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.17, (tz - spawnZ) / 1800);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'kunai_volley',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'cog_shuriken') {
        cyberStrikeAudio.playCogShuriken();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.16, (tz - spawnZ) / 1840);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'cog_shuriken',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'spark_lance') {
        cyberStrikeAudio.playSparkLance();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.15, (tz - spawnZ) / 1900);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'spark_lance',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'star_lance') {
        cyberStrikeAudio.playStarLance();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.14, (tz - spawnZ) / 1960);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'star_lance',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'spore_dart') {
        cyberStrikeAudio.playSporeDart();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.14, (tz - spawnZ) / 2000);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'spore_dart',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'halo_dart') {
        cyberStrikeAudio.playHaloDart();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.13, (tz - spawnZ) / 2060);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'halo_dart',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'ghost_bolt') {
        cyberStrikeAudio.playGhostBolt();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.13, (tz - spawnZ) / 2120);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'ghost_bolt',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'shard_bolt') {
        cyberStrikeAudio.playShardBolt();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.12, (tz - spawnZ) / 2180);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'shard_bolt',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'jade_dart') {
        cyberStrikeAudio.playJadeDart();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.12, (tz - spawnZ) / 2240);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'jade_dart',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'comet_quill') {
        cyberStrikeAudio.playCometQuill();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.11, (tz - spawnZ) / 2300);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'comet_quill',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'flint_dart') {
        cyberStrikeAudio.playFlintDart();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.11, (tz - spawnZ) / 2360);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'flint_dart',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'corona_needle') {
        cyberStrikeAudio.playCoronaNeedle();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.1, (tz - spawnZ) / 2420);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'corona_needle',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'pearl_dart') {
        cyberStrikeAudio.playPearlDart();
        const muzzleX = op.x + (tx < op.x - 20 ? -20 : 20);
        const travelTime = Math.max(0.095, (tz - spawnZ) / 2480);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'pearl_dart',
          x: muzzleX,
          y: 95,
          z: spawnZ,
          vx: (tx - muzzleX) / travelTime,
          vy: (ty - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: 0,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.25,
          rotation: Math.atan2(tx - muzzleX, Math.max(100, tz - spawnZ)),
        });
      } else if (spell === 'nova_scatter') {
        cyberStrikeAudio.playNovaScatter();
        const muzzleX = op.x + (tx < op.x - 20 ? -16 : tx > op.x + 20 ? 16 : 0);
        [-180, 0, 180].forEach((spread) => {
          const laneTx = Math.max(-360, Math.min(360, tx + spread));
          const travelTime = Math.max(0.24, (tz - spawnZ) / 1480);
          projectilesRef.current.push({
            id: nextEntityIdRef.current++,
            kind: 'nova_scatter',
            x: muzzleX,
            y: 95,
            z: spawnZ,
            vx: (laneTx - muzzleX) / travelTime,
            vy: (ty - 95) / travelTime,
            vz: (tz - spawnZ) / travelTime,
            damage: weaponSpec.damage,
            splashRadius: 0,
            targetId: null,
            life: 0,
            maxLife: 1.4,
            rotation: Math.atan2(laneTx - muzzleX, Math.max(100, tz - spawnZ)),
          });
        });
      } else if (spell === 'prism') {
        cyberStrikeAudio.playPrismNeedle();
        const dirSign = aimX >= 0 ? 1 : -1;
        const secondTarget =
          enemiesRef.current.length > 1
            ? enemiesRef.current.find((e) => {
                if (e.id === target?.id) return false;
                if (!directional) return true;
                const withinCorridor = Math.abs(e.x - aimX) <= e.radius + 230;
                const onPunchedSide = Math.abs(aimX) < 85 || e.x * dirSign > -55;
                return withinCorridor && onPunchedSide;
              }) ?? target
            : target;
        [
          { offset: -26, t: target },
          { offset: 26, t: secondTarget },
        ].forEach(({ offset, t }) => {
          const dtx = t ? t.x : Math.max(-360, Math.min(360, aimX + offset * 2));
          const dty = t ? t.y + t.worldHeight * 0.45 : 70;
          const dtz = t ? t.z : 920;
          const tt = Math.max(0.22, (dtz - spawnZ) / 1420);
          projectilesRef.current.push({
            id: nextEntityIdRef.current++,
            kind: 'prism',
            x: op.x + offset,
            y: 95,
            z: spawnZ,
            vx: (dtx - (op.x + offset)) / tt,
            vy: (dty - 95) / tt,
            vz: (dtz - spawnZ) / tt,
            damage: weaponSpec.damage,
            splashRadius: 0,
            targetId: t?.id ?? null,
            life: 0,
            maxLife: 1.5,
            rotation: 0,
            homing: Boolean(t),
          });
        });
      } else if (spell === 'arc_whip') {
        cyberStrikeAudio.playArcWhip();
        if (target) {
          const hitSet = new Set<number>([target.id]);
          const chain: { x: number; y: number; z: number }[] = [
            { x: op.x, y: 95, z: spawnZ },
            { x: target.x, y: target.y + target.worldHeight * 0.45, z: target.z },
          ];
          applyDamage(target, weaponSpec.damage, 'arc_whip', false);
          let current = target;
          for (let bounce = 0; bounce < 2; bounce++) {
            const next = enemiesRef.current.find(
              (e) =>
                !hitSet.has(e.id) &&
                e.hp > 0 &&
                Math.hypot(e.x - current.x, e.z - current.z) <= weaponSpec.splashRadius
            );
            if (!next) break;
            hitSet.add(next.id);
            chain.push({ x: next.x, y: next.y + next.worldHeight * 0.45, z: next.z });
            applyDamage(next, Math.round(weaponSpec.damage * 0.8), 'arc_whip', true);
            current = next;
          }
          boltsRef.current.push({ points: chain, color: '#34d399', life: 0, maxLife: 0.24 });
        } else {
          const endZ = 900;
          const midX = (op.x + tx) * 0.5 + (Math.random() - 0.5) * 40;
          boltsRef.current.push({
            points: [
              { x: op.x, y: 95, z: spawnZ },
              { x: midX, y: 86, z: (spawnZ + endZ) * 0.5 },
              { x: tx, y: 72, z: endZ },
            ],
            color: '#34d399',
            life: 0,
            maxLife: 0.24,
          });
          spawnParticles(tx, 72, endZ, '#34d399', 8, 160);
        }
      } else if (spell === 'boulder') {
        cyberStrikeAudio.playBoulderLaunch();
        const travelTime = Math.max(0.24, (tz - spawnZ) / 1360);
        const startX = op.x + 16;
        const startY = 44;
        const targetHitY = Math.max(36, Math.min(86, ty));
        ringsRef.current.push({
          x: startX,
          z: spawnZ + 10,
          radius: 14,
          maxRadius: 110,
          color: '#fbbf24',
          life: 0,
          maxLife: 0.24,
          lineWidth: 4,
        });
        spawnParticles(startX, 34, spawnZ + 10, '#fde047', 10, 175);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: 'boulder',
          x: startX,
          y: startY,
          z: spawnZ,
          vx: (tx - startX) / travelTime,
          vy: (targetHitY - startY) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: weaponSpec.splashRadius,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.3,
          rotation: Math.atan2(tx - startX, Math.max(120, tz - spawnZ)),
        });
      } else if (
        spell === 'mortar' ||
        spell === 'depth_charge' ||
        spell === 'frost_mine' ||
        spell === 'sand_bomb' ||
        spell === 'lantern_bomb' ||
        spell === 'steam_mortar' ||
        spell === 'storm_orb' ||
        spell === 'nebula_bomb' ||
        spell === 'amber_pod' ||
        spell === 'censer_orb' ||
        spell === 'sea_mine' ||
        spell === 'geode_bomb' ||
        spell === 'gourd_bomb' ||
        spell === 'orrery_bomb' ||
        spell === 'canyon_bomb' ||
        spell === 'umbra_sphere' ||
        spell === 'coral_bomb'
      ) {
        if (spell === 'depth_charge') cyberStrikeAudio.playDepthCharge();
        else if (spell === 'frost_mine') cyberStrikeAudio.playFrostMine();
        else if (spell === 'sand_bomb') cyberStrikeAudio.playSandBomb();
        else if (spell === 'lantern_bomb') cyberStrikeAudio.playLanternBomb();
        else if (spell === 'steam_mortar') cyberStrikeAudio.playSteamMortar();
        else if (spell === 'storm_orb') cyberStrikeAudio.playStormOrb();
        else if (spell === 'nebula_bomb') cyberStrikeAudio.playNebulaBomb();
        else if (spell === 'amber_pod') cyberStrikeAudio.playAmberPod();
        else if (spell === 'censer_orb') cyberStrikeAudio.playCenserOrb();
        else if (spell === 'sea_mine') cyberStrikeAudio.playSeaMine();
        else if (spell === 'geode_bomb') cyberStrikeAudio.playGeodeBomb();
        else if (spell === 'gourd_bomb') cyberStrikeAudio.playGourdBomb();
        else if (spell === 'orrery_bomb') cyberStrikeAudio.playOrreryBomb();
        else if (spell === 'canyon_bomb') cyberStrikeAudio.playCanyonBomb();
        else if (spell === 'umbra_sphere') cyberStrikeAudio.playUmbraSphere();
        else if (spell === 'coral_bomb') cyberStrikeAudio.playCoralBomb();
        else cyberStrikeAudio.playPlasmaLaunch();
        const speed =
          spell === 'depth_charge' ||
          spell === 'frost_mine' ||
          spell === 'sand_bomb' ||
          spell === 'lantern_bomb' ||
          spell === 'steam_mortar' ||
          spell === 'storm_orb' ||
          spell === 'nebula_bomb' ||
          spell === 'amber_pod' ||
          spell === 'censer_orb' ||
          spell === 'sea_mine' ||
          spell === 'geode_bomb' ||
          spell === 'gourd_bomb' ||
          spell === 'orrery_bomb' ||
          spell === 'canyon_bomb' ||
          spell === 'umbra_sphere' ||
          spell === 'coral_bomb'
            ? 980
            : 1020;
        const gravity = 640;
        const travelTime = Math.max(0.4, (tz - spawnZ) / speed);
        const initVy = (ty - 88 + 0.5 * gravity * travelTime * travelTime) / travelTime;
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: spell,
          x: op.x,
          y: 90,
          z: spawnZ,
          vx: (tx - op.x) / travelTime,
          vy: initVy,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: weaponSpec.splashRadius,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 2.0,
          rotation: Math.random() * Math.PI,
        });
      } else if (spell === 'vortex' || spell === 'spore_bomb' || spell === 'chrono_field') {
        if (spell === 'vortex') cyberStrikeAudio.playVortexPull();
        else if (spell === 'spore_bomb') cyberStrikeAudio.playSporeBomb();
        else cyberStrikeAudio.playChronoField();

        const travelTime = Math.max(0.36, (tz - spawnZ) / 1150);
        projectilesRef.current.push({
          id: nextEntityIdRef.current++,
          kind: spell,
          x: op.x,
          y: 95,
          z: spawnZ,
          vx: (tx - op.x) / travelTime,
          vy: (42 - 95) / travelTime,
          vz: (tz - spawnZ) / travelTime,
          damage: weaponSpec.damage,
          splashRadius: weaponSpec.splashRadius,
          targetId: target?.id ?? null,
          life: 0,
          maxLife: 1.5,
          rotation: 0,
        });
      } else if (
        spell === 'helios' ||
        spell === 'rail_piercer' ||
        spell === 'hyper_cannon' ||
        spell === 'tidal_lance' ||
        spell === 'aurora_beam' ||
        spell === 'scarab_ray' ||
        spell === 'katana_arc' ||
        spell === 'tesla_rail' ||
        spell === 'tempest_ray' ||
        spell === 'eclipse_beam' ||
        spell === 'briar_beam' ||
        spell === 'choir_beam' ||
        spell === 'keel_beam' ||
        spell === 'prism_lance' ||
        spell === 'bamboo_ray' ||
        spell === 'meridian_ray' ||
        spell === 'mesa_ray' ||
        spell === 'corona_ray' ||
        spell === 'reef_ray'
      ) {
        if (spell === 'rail_piercer') cyberStrikeAudio.playRailPiercer();
        else if (spell === 'tidal_lance') cyberStrikeAudio.playTidalLance();
        else if (spell === 'aurora_beam') cyberStrikeAudio.playAuroraBeam();
        else if (spell === 'scarab_ray') cyberStrikeAudio.playScarabRay();
        else if (spell === 'katana_arc') cyberStrikeAudio.playKatanaArc();
        else if (spell === 'tesla_rail') cyberStrikeAudio.playTeslaRail();
        else if (spell === 'tempest_ray') cyberStrikeAudio.playTempestRay();
        else if (spell === 'eclipse_beam') cyberStrikeAudio.playEclipseBeam();
        else if (spell === 'briar_beam') cyberStrikeAudio.playBriarBeam();
        else if (spell === 'choir_beam') cyberStrikeAudio.playChoirBeam();
        else if (spell === 'keel_beam') cyberStrikeAudio.playKeelBeam();
        else if (spell === 'prism_lance') cyberStrikeAudio.playPrismLance();
        else if (spell === 'bamboo_ray') cyberStrikeAudio.playBambooRay();
        else if (spell === 'meridian_ray') cyberStrikeAudio.playMeridianRay();
        else if (spell === 'mesa_ray') cyberStrikeAudio.playMesaRay();
        else if (spell === 'corona_ray') cyberStrikeAudio.playCoronaRay();
        else if (spell === 'reef_ray') cyberStrikeAudio.playReefRay();
        else cyberStrikeAudio.playHeliosBeam();

        const beamColor =
          spell === 'rail_piercer'
            ? '#fbbf24'
            : spell === 'hyper_cannon'
            ? '#38bdf8'
            : spell === 'tidal_lance'
            ? '#5eead4'
            : spell === 'aurora_beam'
            ? '#f472b6'
            : spell === 'tesla_rail'
            ? '#34d399'
            : spell === 'tempest_ray'
            ? '#818cf8'
            : spell === 'eclipse_beam'
            ? '#fbbf24'
            : spell === 'briar_beam'
            ? '#fb7185'
            : spell === 'choir_beam'
            ? '#38bdf8'
            : spell === 'keel_beam'
            ? '#2dd4bf'
            : spell === 'prism_lance'
            ? '#c084fc'
            : spell === 'bamboo_ray'
            ? '#34d399'
            : spell === 'meridian_ray'
            ? '#60a5fa'
            : spell === 'mesa_ray'
            ? '#2dd4bf'
            : spell === 'corona_ray'
            ? '#fb7185'
            : spell === 'reef_ray'
            ? '#38bdf8'
            : spell === 'scarab_ray' || spell === 'katana_arc'
            ? '#f43f5e'
            : '#fb923c';
        const beamWidth =
          spell === 'hyper_cannon'
            ? 68
            : spell === 'tempest_ray' ||
              spell === 'eclipse_beam' ||
              spell === 'briar_beam' ||
              spell === 'choir_beam' ||
              spell === 'keel_beam' ||
              spell === 'prism_lance' ||
              spell === 'bamboo_ray' ||
              spell === 'meridian_ray' ||
              spell === 'mesa_ray' ||
              spell === 'corona_ray' ||
              spell === 'reef_ray'
            ? 66
            : spell === 'tesla_rail'
            ? 64
            : spell === 'katana_arc'
            ? 62
            : spell === 'tidal_lance' || spell === 'aurora_beam' || spell === 'scarab_ray'
            ? 60
            : spell === 'rail_piercer'
            ? 28
            : 48;
        const corridor =
          spell === 'hyper_cannon'
            ? 115
            : spell === 'eclipse_beam' ||
              spell === 'briar_beam' ||
              spell === 'choir_beam' ||
              spell === 'keel_beam' ||
              spell === 'prism_lance' ||
              spell === 'bamboo_ray' ||
              spell === 'meridian_ray' ||
              spell === 'mesa_ray' ||
              spell === 'corona_ray' ||
              spell === 'reef_ray'
            ? 112
            : spell === 'tempest_ray'
            ? 108
            : spell === 'tesla_rail'
            ? 105
            : spell === 'katana_arc'
            ? 102
            : spell === 'tidal_lance' || spell === 'aurora_beam' || spell === 'scarab_ray'
            ? 100
            : spell === 'rail_piercer'
            ? 65
            : 85;
        screenShakeRef.current =
          spell === 'hyper_cannon' ||
          spell === 'tempest_ray' ||
          spell === 'eclipse_beam' ||
          spell === 'briar_beam' ||
          spell === 'choir_beam' ||
          spell === 'keel_beam' ||
          spell === 'prism_lance' ||
          spell === 'bamboo_ray' ||
          spell === 'meridian_ray' ||
          spell === 'mesa_ray' ||
          spell === 'corona_ray' ||
          spell === 'reef_ray'
            ? 12
            : spell === 'tesla_rail' || spell === 'katana_arc'
            ? 11
            : spell === 'tidal_lance' || spell === 'aurora_beam' || spell === 'scarab_ray'
            ? 10
            : 8;
        const beamX = target ? target.x : aimX;
        beamsRef.current.push({
          x: beamX,
          y: 85,
          zStart: spawnZ,
          zEnd: 1360,
          color: beamColor,
          life: 0,
          maxLife: 0.34,
          width: beamWidth,
        });
        for (let i = 0; i < enemiesRef.current.length; i++) {
          const en = enemiesRef.current[i];
          if (Math.abs(en.x - beamX) <= en.radius + corridor) {
            applyDamage(en, weaponSpec.damage, spell, false);
            if (spell === 'helios') {
              en.burnTimer = 2.0;
              en.burnTickTimer = 0.5;
            }
            spawnParticles(en.x, en.y + en.worldHeight * 0.45, en.z, beamColor, 10, 180);
          }
        }
      } else if (spell === 'starfall') {
        cyberStrikeAudio.playStarfall();
        const targets = enemiesRef.current.slice(0, 3);
        const dropPoints =
          targets.length > 0
            ? targets.map((t) => ({ x: t.x, z: t.z, id: t.id }))
            : [
                { x: -180, z: 750, id: null },
                { x: 0, z: 880, id: null },
                { x: 180, z: 750, id: null },
              ];
        dropPoints.forEach((pt, idx) => {
          projectilesRef.current.push({
            id: nextEntityIdRef.current++,
            kind: 'starfall',
            x: pt.x,
            y: 520 + idx * 80,
            z: pt.z,
            vx: 0,
            vy: -960,
            vz: 0,
            damage: weaponSpec.damage,
            splashRadius: weaponSpec.splashRadius,
            targetId: pt.id,
            life: 0,
            maxLife: 1.2,
            rotation: 0,
          });
        });
      } else if (spell === 'blink') {
        cyberStrikeAudio.playBlink();
        const nextLane = op.targetX >= 0 ? -185 : 185;
        ringsRef.current.push({
          x: op.x,
          z: HERO_WORLD_Z,
          radius: 40,
          maxRadius: 230,
          color: '#22d3ee',
          life: 0,
          maxLife: 0.42,
          lineWidth: 6,
        });
        op.targetX = nextLane;
        op.dodgeTimer = 0.72;
        if (target) {
          const travelTime = Math.max(0.22, (target.z - spawnZ) / 1520);
          projectilesRef.current.push({
            id: nextEntityIdRef.current++,
            kind: 'blink',
            x: nextLane,
            y: 95,
            z: spawnZ,
            vx: (target.x - nextLane) / travelTime,
            vy: (target.y + target.worldHeight * 0.45 - 95) / travelTime,
            vz: (target.z - spawnZ) / travelTime,
            damage: weaponSpec.damage,
            splashRadius: 0,
            targetId: target.id,
            life: 0,
            maxLife: 1.4,
            rotation: 0,
          });
        }
      }
    },
    [applyDamage, pickTarget, spawnParticles]
  );

  const dodgeSide = useCallback((dir: 'left' | 'right') => {
    if (phaseRef.current !== 'PLAYING' && phaseRef.current !== 'BOSS_FIGHT') return;
    cyberStrikeAudio.unlock();
    cyberStrikeAudio.playBlink();
    operativeRef.current.targetX = dir === 'left' ? -215 : 215;
    operativeRef.current.dodgeTimer = 0.6;
  }, []);

  const triggerPoseAction = useCallback(
    (action: PoseActionType, overrideLaneX?: number, directional = false) => {
      const chapter = CYBER_STRIKE_CHAPTERS[chapterIndexRef.current];
      const match = chapter.weapons.find((w) => w.slot.poseAction === action);
      if (match) castSpell(match.slot.spell, overrideLaneX, directional);
      else if (action === 'side-squat') {
        dodgeSide(operativeRef.current.targetX >= 0 ? 'left' : 'right');
      }
    },
    [castSpell, dodgeSide]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING' && phaseRef.current !== 'BOSS_FIGHT') return;
      const chapter = CYBER_STRIKE_CHAPTERS[chapterIndexRef.current];
      if (e.key === '1' || e.key === 'q' || e.key === 'Q') {
        castSpell(chapter.weapons[0].slot.spell);
      } else if (e.key === '2' || e.key === 'w' || e.key === 'W') {
        castSpell(chapter.weapons[1].slot.spell);
      } else if (e.key === '3' || e.key === 'e' || e.key === 'E') {
        castSpell(chapter.weapons[2].slot.spell);
      } else if (e.key === '4' || e.key === 'r' || e.key === 'R') {
        castSpell(chapter.weapons[3].slot.spell);
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        dodgeSide('left');
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        dodgeSide('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [castSpell, dodgeSide]);

  useEffect(() => {
    const updateSize = () => {
      const canvas = canvasRef.current;
      const cont = containerRef.current;
      if (!canvas || !cont) return;
      const rect = cont.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.max(360, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // ── Main 60 FPS Simulation & Render Loop ────────────────────────────────────
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const canvas = canvasRef.current;
      const pack = assetsRef.current;
      if (!canvas || !pack) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const chapter = CYBER_STRIKE_CHAPTERS[chapterIndexRef.current];
      const diff = DIFFICULTY_MODES[difficultyRef.current];
      const op = operativeRef.current;
      const director = waveDirectorRef.current;

      // Micro hitstop for crunchy heavy/boss impacts
      if (hitStopTimerRef.current > 0) {
        hitStopTimerRef.current = Math.max(0, hitStopTimerRef.current - rawDt);
        return;
      }
      const dt = rawDt;

      // Optional Camera Pose Detection
      let poseLabel = 'MOUSE / TOUCH';
      if (
        controlModeRef.current === 'camera-motion' &&
        (phaseRef.current === 'PLAYING' || phaseRef.current === 'BOSS_FIGHT')
      ) {
        const video = videoRef.current;
        if (video && video.readyState >= 2 && mediaPipeLite.isModelReady()) {
          const landmarker = mediaPipeLite.getLandmarker();
          if (landmarker && video.currentTime !== lastVideoTimeRef.current) {
            lastVideoTimeRef.current = video.currentTime;
            try {
              const res = landmarker.detectForVideo(video, performance.now());
              mediaPipeLite.setLatestResult(res);
            } catch {
              // Skip frame
            }
          }
        }
        const superWeapon = chapter.weapons.find((w) => w.slot.isSuper);
        const superCdRem = superWeapon ? cooldownsRef.current[superWeapon.slot.spell] ?? 0 : 0;
        const classified = classifierRef.current.update(
          mediaPipeLite.getLatestPose(),
          dt,
          superCdRem
        );
        poseLabel = classified.activePoseLabel;
        superHoldProgressRef.current = classified.superHoldProgress;
        superReadyRef.current = classified.superReady;
        if (classified.superJustReady) {
          cyberStrikeAudio.playCalibTargetHit();
        }
        if (classified.detected) {
          aimWorldXRef.current = classified.aimOffsetX * 230;
          if (op.dodgeTimer <= 0) {
            op.targetX = classified.aimOffsetX * 195;
          }
          for (let i = 0; i < classified.triggeredActions.length; i++) {
            const act = classified.triggeredActions[i];
            if (act === 'punch' && classified.punchAimX !== undefined) {
              const punchLaneX = Math.max(-350, Math.min(350, classified.punchAimX * 340));
              triggerPoseAction(act, punchLaneX, true);
            } else {
              triggerPoseAction(act);
            }
          }
        }
      } else {
        superHoldProgressRef.current = 0;
        superReadyRef.current = false;
      }

      let activeBossTelegraph: {
        active: boolean;
        side: 'left' | 'right';
        targetX?: number;
        laneHalfWidth?: number;
        progress: number;
        accentColor: string;
        title: string;
      } | null = null;

      const isCombat =
        phaseRef.current === 'PLAYING' ||
        phaseRef.current === 'BOSS_INTRO' ||
        phaseRef.current === 'BOSS_FIGHT';

      if (isCombat) {
        missionTimeRef.current += dt;

        // Timers
        (Object.keys(cooldownsRef.current) as SpellKind[]).forEach((k) => {
          const val = cooldownsRef.current[k] ?? 0;
          if (val > 0) cooldownsRef.current[k] = Math.max(0, val - dt);
        });
        if (flashSpellRef.current.timer > 0) {
          flashSpellRef.current.timer -= dt;
          if (flashSpellRef.current.timer <= 0) flashSpellRef.current.spell = null;
        }
        if (waveBannerRef.current.timer > 0) {
          waveBannerRef.current.timer -= dt;
          if (waveBannerRef.current.timer <= 0) waveBannerRef.current.text = null;
        }
        if (op.dodgeTimer > 0) {
          op.dodgeTimer = Math.max(0, op.dodgeTimer - dt);
          if (op.dodgeTimer <= 0 && controlModeRef.current === 'mouse-touch') {
            op.targetX = 0;
          }
        }
        op.x += (op.targetX - op.x) * Math.min(1, dt * 9.5);
        op.recoilTimer = Math.max(0, op.recoilTimer - dt);
        op.runePulse = Math.max(0, op.runePulse - dt * 2.5);
        op.hurtFlash = Math.max(0, op.hurtFlash - dt * 2.6);
        op.floorVibeTimer = Math.max(0, (op.floorVibeTimer ?? 0) - dt);
        screenShakeRef.current = Math.max(0, screenShakeRef.current - dt * 28);

        if (op.attackAnim) {
          op.attackAnim.elapsed += dt;
          if (op.attackAnim.elapsed >= op.attackAnim.duration) {
            op.attackAnim = undefined;
          }
        }

        if (op.superCast) {
          const sc = op.superCast;
          const prevT = sc.elapsed / sc.duration;
          sc.elapsed += dt;
          const t = Math.min(1, sc.elapsed / sc.duration);

          // Stage 1 (0.00 -> 0.42): Raise both hands overhead & gather unique weapon power
          if (t < 0.42) {
            screenShakeRef.current = Math.max(screenShakeRef.current, 1.5 + (t / 0.42) * 5.0);
            if (Math.random() < 0.58) {
              const pCol =
                sc.spell === 'meteor_impact'
                  ? '#fb923c'
                  : sc.spell === 'rift_drop'
                  ? '#34d399'
                  : sc.spell === 'whirlwind'
                  ? '#c084fc'
                  : sc.spell === 'maelstrom_surge'
                  ? '#2dd4bf'
                  : sc.spell === 'glacier_fall'
                  ? '#f472b6'
                  : sc.spell === 'supernova_sun'
                  ? '#facc15'
                  : sc.spell === 'sakura_tempest'
                  ? '#fb7185'
                  : sc.spell === 'chronos_overdrive'
                  ? '#34d399'
                  : sc.spell === 'eye_of_storm'
                  ? '#facc15'
                  : sc.spell === 'astral_cataclysm'
                  ? '#f472b6'
                  : sc.spell === 'mycelium_bloom'
                  ? '#34d399'
                  : sc.spell === 'radiant_judgment'
                  ? '#fbbf24'
                  : sc.spell === 'phantom_broadside'
                  ? '#5eead4'
                  : sc.spell === 'cathedral_nova'
                  ? '#e879f9'
                  : sc.spell === 'jade_monsoon'
                  ? '#34d399'
                  : sc.spell === 'solstice_ring'
                  ? '#f5c56b'
                  : sc.spell === 'gorge_tempest'
                  ? '#2dd4bf'
                  : sc.spell === 'totality_super'
                  ? '#fb7185'
                  : sc.spell === 'lagoon_surge'
                  ? '#2dd4bf'
                  : '#7dd3fc';
              spawnParticles(
                op.x + (Math.random() - 0.5) * 115,
                135 + Math.random() * 68,
                HERO_WORLD_Z + 8,
                pCol,
                2,
                125
              );
            }
          }

          // Stage 2 Takeoff (0.42): Power leap off the defense pad (or spin/levitation peak)
          if (prevT < 0.42 && t >= 0.42) {
            cyberStrikeAudio.playSuperJump();
            ringsRef.current.push({
              x: op.x,
              z: HERO_WORLD_Z,
              radius: 24,
              maxRadius:
                sc.spell === 'whirlwind' ||
                sc.spell === 'maelstrom_surge' ||
                sc.spell === 'glacier_fall' ||
                sc.spell === 'supernova_sun' ||
                sc.spell === 'sakura_tempest' ||
                sc.spell === 'chronos_overdrive' ||
                sc.spell === 'eye_of_storm' ||
                sc.spell === 'astral_cataclysm' ||
                sc.spell === 'mycelium_bloom' ||
                sc.spell === 'radiant_judgment' ||
                sc.spell === 'phantom_broadside' ||
                sc.spell === 'cathedral_nova' ||
                sc.spell === 'jade_monsoon' ||
                sc.spell === 'solstice_ring' ||
                sc.spell === 'gorge_tempest' ||
                sc.spell === 'totality_super' ||
                sc.spell === 'lagoon_surge'
                  ? 235
                  : 195,
              color: sc.accentColor,
              life: 0,
              maxLife: 0.36,
              lineWidth: 4.5,
            });
            spawnParticles(op.x, 18, HERO_WORLD_Z + 6, sc.accentColor, 14, 195);
          }

          // Stage 2 Mid-Air Signature Sparks (0.42 -> 0.72)
          if (t >= 0.42 && t < 0.72 && Math.random() < 0.7) {
            const peakH =
              sc.spell === 'meteor_impact'
                ? 178
                : sc.spell === 'rift_drop'
                ? 132
                : sc.spell === 'maelstrom_surge' ||
                  sc.spell === 'glacier_fall' ||
                  sc.spell === 'supernova_sun' ||
                  sc.spell === 'sakura_tempest' ||
                  sc.spell === 'chronos_overdrive' ||
                  sc.spell === 'eye_of_storm' ||
                  sc.spell === 'astral_cataclysm' ||
                  sc.spell === 'mycelium_bloom' ||
                  sc.spell === 'radiant_judgment' ||
                  sc.spell === 'phantom_broadside' ||
                  sc.spell === 'cathedral_nova' ||
                  sc.spell === 'jade_monsoon' ||
                  sc.spell === 'solstice_ring' ||
                  sc.spell === 'gorge_tempest' ||
                  sc.spell === 'totality_super' ||
                  sc.spell === 'lagoon_surge'
                ? 156
                : 148;
            const airY = Math.sin(((t - 0.42) / 0.3) * Math.PI) * peakH;
            const midCol =
              sc.spell === 'meteor_impact'
                ? '#fde047'
                : sc.spell === 'whirlwind'
                ? '#c084fc'
                : sc.spell === 'rift_drop'
                ? '#34d399'
                : sc.spell === 'maelstrom_surge'
                ? '#5eead4'
                : sc.spell === 'glacier_fall'
                ? '#e0f2fe'
                : sc.spell === 'supernova_sun'
                ? '#facc15'
                : sc.spell === 'sakura_tempest'
                ? '#fda4af'
                : sc.spell === 'chronos_overdrive'
                ? '#fbbf24'
                : sc.spell === 'eye_of_storm'
                ? '#38bdf8'
                : sc.spell === 'astral_cataclysm'
                ? '#c084fc'
                : sc.spell === 'mycelium_bloom'
                ? '#f59e0b'
                : sc.spell === 'radiant_judgment'
                ? '#fef3c7'
                : sc.spell === 'phantom_broadside'
                ? '#f59e0b'
                : sc.spell === 'cathedral_nova'
                ? '#5eead4'
                : sc.spell === 'jade_monsoon'
                ? '#fcd34d'
                : sc.spell === 'solstice_ring'
                ? '#38bdf8'
                : sc.spell === 'gorge_tempest'
                ? '#fb923c'
                : sc.spell === 'totality_super'
                ? '#fde68a'
                : sc.spell === 'lagoon_surge'
                ? '#fb7185'
                : '#e0f2fe';
            spawnParticles(
              op.x +
                (Math.random() - 0.5) *
                  (sc.spell === 'whirlwind' ||
                  sc.spell === 'maelstrom_surge' ||
                  sc.spell === 'sakura_tempest' ||
                  sc.spell === 'chronos_overdrive' ||
                  sc.spell === 'eye_of_storm' ||
                  sc.spell === 'astral_cataclysm' ||
                  sc.spell === 'mycelium_bloom' ||
                  sc.spell === 'radiant_judgment' ||
                  sc.spell === 'phantom_broadside' ||
                  sc.spell === 'cathedral_nova' ||
                  sc.spell === 'jade_monsoon' ||
                  sc.spell === 'solstice_ring' ||
                  sc.spell === 'gorge_tempest' ||
                  sc.spell === 'totality_super' ||
                  sc.spell === 'lagoon_surge'
                    ? 92
                    : 46),
              airY + 14,
              HERO_WORLD_Z,
              midCol,
              2,
              145
            );
          }

          // Stage 3 Ground Slam (0.72): Vibrate floor violently & launch superpower
          if (!sc.fired && t >= 0.72) {
            sc.fired = true;
            cyberStrikeAudio.playSuperLand();
            op.floorVibeTimer = 0.56;
            op.floorVibeColor = sc.accentColor;
            op.runePulse = 1.9;
            op.recoilTimer = 0.28;
            screenShakeRef.current = Math.max(screenShakeRef.current, 15);

            ringsRef.current.push(
              {
                x: op.x,
                z: HERO_WORLD_Z,
                radius: 28,
                maxRadius: 360,
                color: sc.accentColor,
                life: 0,
                maxLife: 0.48,
                lineWidth: 7,
              },
              {
                x: op.x,
                z: HERO_WORLD_Z,
                radius: 16,
                maxRadius: 220,
                color: '#ffffff',
                life: 0,
                maxLife: 0.36,
                lineWidth: 5,
              }
            );
            spawnParticles(op.x, 16, HERO_WORLD_Z + 8, sc.accentColor, 22, 260);
            spawnParticles(op.x, 18, HERO_WORLD_Z + 8, '#ffffff', 12, 215);

            executeSuperWeapon(sc.spell, sc.aimX);
          }

          if (sc.elapsed >= sc.duration) {
            op.superCast = undefined;
          }
        }

        // Phase: PLAYING — PvZ-Style Escalating Wave Director
        const isBodyMotion = controlModeRef.current === 'camera-motion';
        if (phaseRef.current === 'PLAYING') {
          const { spawns, event } = director.update(
            dt,
            chapter,
            diff,
            enemiesRef.current.length,
            isBodyMotion
          );
          for (let i = 0; i < spawns.length; i++) {
            const s = spawns[i];
            spawnEnemy(s.kind, s.laneX, s.zOffset, difficultyRef.current);
          }

          if (event.type === 'wave_clear') {
            if (event.banner) {
              waveBannerRef.current = { text: event.banner, timer: 2.0, tone: event.bannerTone };
            }
            if (event.healAmount > 0 && op.hp > 0) {
              const healed = Math.min(op.maxHp - op.hp, event.healAmount);
              if (healed > 0) {
                op.hp = Math.min(op.maxHp, op.hp + healed);
                spawnDamageText(op.x, 128, HERO_WORLD_Z + 12, `+${Math.round(healed)} HP`, '#34d399', 1.2);
                spawnParticles(op.x, 86, HERO_WORLD_Z + 8, '#34d399', 12, 165);
              }
            }
            cyberStrikeAudio.playWaveClear();
          } else if (event.type === 'wave_start') {
            if (event.banner) {
              waveBannerRef.current = {
                text: event.banner,
                timer: event.isFlagWave ? 2.6 : 2.1,
                tone: event.bannerTone,
              };
            }
            if (event.isFlagWave) {
              cyberStrikeAudio.playWaveWarning();
              screenShakeRef.current = Math.max(screenShakeRef.current, 6);
            } else {
              cyberStrikeAudio.playWaveClear();
            }
          } else if (event.type === 'boss_ready') {
            waveBannerRef.current = {
              text: event.banner ?? `${chapter.bossName} Incoming`,
              timer: 2.3,
              tone: 'boss',
            };
            phaseRef.current = 'BOSS_INTRO';
            bossIntroTimerRef.current = 1.85;
            cyberStrikeAudio.playBossRoar();
            enemyProjectilesRef.current = [];
            enemiesRef.current = [];
          }
        } else if (phaseRef.current === 'BOSS_INTRO') {
          bossIntroTimerRef.current -= dt;
          if (bossIntroTimerRef.current <= 0) {
            phaseRef.current = 'BOSS_FIGHT';
            spawnEnemy(chapter.bossKind, 0, isBodyMotion ? 840 : 1020, difficultyRef.current);
            cyberStrikeAudio.playBossRoar();
            screenShakeRef.current = 12;
          }
        }

        // Update Ground Fields (Vortex / Spore / Chrono / Whirlwind / Rift)
        const nextFields: GroundField[] = [];
        for (let i = 0; i < fieldsRef.current.length; i++) {
          const f = fieldsRef.current[i];
          f.life += dt;
          f.tickTimer -= dt;
          if (f.life >= f.maxLife) continue;
          const tickDmg = f.tickTimer <= 0;
          if (tickDmg) {
            f.tickTimer =
              f.kind === 'whirlwind'
                ? 0.34
                : f.kind === 'maelstrom'
                ? 0.36
                : f.kind === 'glacier_storm'
                ? 0.42
                : f.kind === 'solar_nova'
                ? 0.38
                : f.kind === 'sakura_storm'
                ? 0.36
                : f.kind === 'chronos_vortex'
                ? 0.35
                : f.kind === 'maelstrom_eye'
                ? 0.34
                : f.kind === 'nebula_rift'
                ? 0.33
                : f.kind === 'spore_bloom'
                ? 0.32
                : f.kind === 'dawn_sanctum'
                ? 0.31
                : f.kind === 'phantom_tide'
                ? 0.3
                : f.kind === 'prism_bloom'
                ? 0.29
                : f.kind === 'jade_spiral'
                ? 0.28
                : f.kind === 'astrolabe_field'
                ? 0.27
                : f.kind === 'canyon_vortex'
                ? 0.26
                : f.kind === 'eclipse_well'
                ? 0.25
                : f.kind === 'coral_gyre'
                ? 0.24
                : f.kind === 'rift'
                ? 0.52
                : 0.45;
          }

          if (tickDmg && f.kind === 'rift') {
            for (let b = 0; b < 2; b++) {
              const bx = f.x + (Math.random() - 0.5) * f.radius * 0.9;
              const bz = f.z + (Math.random() - 0.5) * f.radius * 0.7;
              boltsRef.current.push({
                points: [
                  { x: f.x + (Math.random() - 0.5) * 60, y: 340, z: f.z },
                  { x: (f.x + bx) * 0.5 + (Math.random() - 0.5) * 45, y: 170, z: (f.z + bz) * 0.5 },
                  { x: bx, y: 10, z: bz },
                ],
                color: '#34d399',
                life: 0,
                maxLife: 0.28,
              });
            }
            ringsRef.current.push({
              x: f.x,
              z: f.z,
              radius: 24,
              maxRadius: f.radius,
              color: '#10b981',
              life: 0,
              maxLife: 0.42,
              lineWidth: 4.5,
            });
            spawnParticles(f.x, 36, f.z, '#34d399', 10, 195);
          }

          if (f.kind === 'whirlwind') {
            if (Math.random() < 0.72) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.18 + Math.random() * 0.62);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                20 + Math.random() * 240,
                f.z + Math.sin(swirlAngle) * swirlR * 0.45,
                Math.random() > 0.42 ? '#c084fc' : '#38bdf8',
                2,
                215
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 4.5);
              ringsRef.current.push({
                x: f.x,
                z: f.z,
                radius: f.radius * 0.85,
                maxRadius: 24,
                color: '#7dd3fc',
                life: 0,
                maxLife: 0.32,
                lineWidth: 3.5,
              });
              const bx = f.x + (Math.random() - 0.5) * f.radius * 0.75;
              const bz = f.z + (Math.random() - 0.5) * f.radius * 0.45;
              boltsRef.current.push({
                points: [
                  { x: f.x + (Math.random() - 0.5) * 90, y: 410, z: f.z },
                  { x: (f.x + bx) * 0.5 + (Math.random() - 0.5) * 65, y: 210, z: (f.z + bz) * 0.5 },
                  { x: bx, y: 12, z: bz },
                ],
                color: Math.random() > 0.45 ? '#7dd3fc' : '#e879f9',
                life: 0,
                maxLife: 0.24,
              });
              spawnParticles(f.x, 42, f.z, '#e0f2fe', 7, 230);
            }
          }

          if (f.kind === 'maelstrom') {
            if (Math.random() < 0.78) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.16 + Math.random() * 0.68);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                16 + Math.random() * 210,
                f.z + Math.sin(swirlAngle) * swirlR * 0.45,
                Math.random() > 0.38 ? '#2dd4bf' : '#5eead4',
                2,
                215
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 4.6);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.88,
                  maxRadius: 22,
                  color: '#2dd4bf',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 4,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 20,
                  maxRadius: f.radius * 0.7,
                  color: '#5eead4',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 3.2,
                }
              );
              spawnParticles(f.x, 54, f.z, '#e0f2fe', 9, 240);
              spawnParticles(f.x, 120, f.z, '#14b8a6', 7, 210);
            }
          }

          if (f.kind === 'glacier_storm') {
            if (Math.random() < 0.78) {
              const a = Math.random() * Math.PI * 2;
              const rr = f.radius * Math.random() * 0.82;
              spawnParticles(
                f.x + Math.cos(a) * rr,
                18 + Math.random() * 290,
                f.z + Math.sin(a) * rr * 0.48,
                Math.random() > 0.42 ? '#e0f2fe' : '#f472b6',
                2,
                210
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 4.8);
              for (let s = 0; s < 2; s++) {
                const bx = f.x + (Math.random() - 0.5) * f.radius * 0.95;
                const bz = f.z + (Math.random() - 0.5) * f.radius * 0.65;
                boltsRef.current.push({
                  points: [
                    { x: bx, y: 420, z: bz },
                    { x: bx + (Math.random() - 0.5) * 24, y: 205, z: bz },
                    { x: bx, y: 10, z: bz },
                  ],
                  color: s === 0 ? '#93c5fd' : '#f472b6',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              ringsRef.current.push({
                x: f.x,
                z: f.z,
                radius: 26,
                maxRadius: f.radius * 0.92,
                color: '#60a5fa',
                life: 0,
                maxLife: 0.4,
                lineWidth: 4.5,
              });
              spawnParticles(f.x, 42, f.z, '#e0f2fe', 10, 240);
            }
          }

          if (f.kind === 'solar_nova') {
            if (Math.random() < 0.82) {
              const a = Math.random() * Math.PI * 2;
              const rr = f.radius * Math.random() * 0.84;
              spawnParticles(
                f.x + Math.cos(a) * rr,
                22 + Math.random() * 265,
                f.z + Math.sin(a) * rr * 0.46,
                Math.random() > 0.38 ? '#facc15' : '#f43f5e',
                2,
                225
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 5.2);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: 26,
                  maxRadius: f.radius * 0.96,
                  color: '#facc15',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.82,
                  maxRadius: 24,
                  color: '#f43f5e',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 3.5,
                }
              );
              spawnParticles(f.x, 165, f.z, '#facc15', 10, 260);
              spawnParticles(f.x, 48, f.z, '#fb923c', 9, 230);
            }
          }

          if (f.kind === 'sakura_storm') {
            if (Math.random() < 0.86) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.14 + Math.random() * 0.72);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                16 + Math.random() * 255,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.36 ? '#fda4af' : '#e11d48',
                2,
                220
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 4.9);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.88,
                  maxRadius: 24,
                  color: '#fb7185',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 4.2,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 20,
                  maxRadius: f.radius * 0.78,
                  color: '#fde68a',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 3.0,
                }
              );
              spawnParticles(f.x, 120, f.z, '#fda4af', 10, 250);
              spawnParticles(f.x, 52, f.z, '#e11d48', 8, 225);
            }
          }

          if (f.kind === 'chronos_vortex') {
            if (Math.random() < 0.86) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.14 + Math.random() * 0.72);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                18 + Math.random() * 255,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.38 ? '#fbbf24' : '#34d399',
                2,
                225
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 5.2);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.9,
                  maxRadius: 24,
                  color: '#fbbf24',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 4.5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.82,
                  color: '#10b981',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 3.4,
                }
              );
              const bx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
              const bz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
              boltsRef.current.push({
                points: [
                  { x: f.x + (Math.random() - 0.5) * 80, y: 380, z: f.z },
                  { x: (f.x + bx) * 0.5 + (Math.random() - 0.5) * 50, y: 190, z: (f.z + bz) * 0.5 },
                  { x: bx, y: 14, z: bz },
                ],
                color: Math.random() > 0.45 ? '#34d399' : '#fbbf24',
                life: 0,
                maxLife: 0.24,
              });
              spawnParticles(f.x, 125, f.z, '#fbbf24', 10, 255);
              spawnParticles(f.x, 54, f.z, '#34d399', 9, 235);
            }
          }

          if (f.kind === 'maelstrom_eye') {
            if (Math.random() < 0.88) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.12 + Math.random() * 0.74);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                18 + Math.random() * 270,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.36 ? '#facc15' : '#38bdf8',
                2,
                235
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 5.6);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.92,
                  maxRadius: 24,
                  color: '#38bdf8',
                  life: 0,
                  maxLife: 0.32,
                  lineWidth: 4.5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.85,
                  color: '#facc15',
                  life: 0,
                  maxLife: 0.36,
                  lineWidth: 3.6,
                }
              );
              for (let s = 0; s < 2; s++) {
                const bx = f.x + (Math.random() - 0.5) * f.radius * 0.9;
                const bz = f.z + (Math.random() - 0.5) * f.radius * 0.55;
                boltsRef.current.push({
                  points: [
                    { x: f.x + (Math.random() - 0.5) * 90, y: 420, z: f.z },
                    { x: (f.x + bx) * 0.5 + (Math.random() - 0.5) * 58, y: 205, z: (f.z + bz) * 0.5 },
                    { x: bx, y: 12, z: bz },
                  ],
                  color: s === 0 ? '#facc15' : '#38bdf8',
                  life: 0,
                  maxLife: 0.25,
                });
              }
              spawnParticles(f.x, 130, f.z, '#facc15', 11, 265);
              spawnParticles(f.x, 56, f.z, '#38bdf8', 9, 240);
            }
          }

          if (f.kind === 'nebula_rift') {
            if (Math.random() < 0.9) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.12 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 280,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.4 ? '#f472b6' : Math.random() > 0.5 ? '#c084fc' : '#fbbf24',
                2,
                240
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 6.0);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.94,
                  maxRadius: 22,
                  color: '#c084fc',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 4.8,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.88,
                  color: '#f472b6',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 3.8,
                }
              );
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.92;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.55;
                boltsRef.current.push({
                  points: [
                    { x: sx + (Math.random() - 0.5) * 110, y: 440, z: sz },
                    { x: sx + (Math.random() - 0.5) * 45, y: 215, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#fbbf24' : '#f472b6',
                  life: 0,
                  maxLife: 0.26,
                });
              }
              spawnParticles(f.x, 138, f.z, '#f472b6', 12, 275);
              spawnParticles(f.x, 62, f.z, '#fbbf24', 10, 245);
            }
          }

          if (f.kind === 'spore_bloom') {
            if (Math.random() < 0.9) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.12 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                20 + Math.random() * 270,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.42 ? '#34d399' : Math.random() > 0.5 ? '#f59e0b' : '#fb7185',
                2,
                230
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 6.2);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.92,
                  maxRadius: 22,
                  color: '#f59e0b',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 4.8,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.88,
                  color: '#34d399',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 3.8,
                }
              );
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.9;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.55;
                boltsRef.current.push({
                  points: [
                    { x: f.x + (Math.random() - 0.5) * 60, y: 18, z: f.z },
                    { x: (f.x + sx) * 0.5 + (Math.random() - 0.5) * 40, y: 150, z: (f.z + sz) * 0.5 },
                    { x: sx, y: 14, z: sz },
                  ],
                  color: s === 0 ? '#34d399' : '#f59e0b',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              spawnParticles(f.x, 140, f.z, '#34d399', 12, 270);
              spawnParticles(f.x, 62, f.z, '#f59e0b', 10, 240);
            }
          }

          if (f.kind === 'dawn_sanctum') {
            if (Math.random() < 0.92) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.1 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 290,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.4 ? '#fbbf24' : Math.random() > 0.5 ? '#fef3c7' : '#f43f5e',
                2,
                235
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 6.6);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.94,
                  maxRadius: 20,
                  color: '#fbbf24',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.9,
                  color: '#f43f5e',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4,
                }
              );
              // Descending sunlit cathedral pillars
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx, y: 460, z: sz },
                    { x: sx, y: 220, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#fef3c7' : '#fbbf24',
                  life: 0,
                  maxLife: 0.26,
                });
              }
              spawnParticles(f.x, 148, f.z, '#fef3c7', 12, 280);
              spawnParticles(f.x, 66, f.z, '#f43f5e', 10, 245);
            }
          }

          if (f.kind === 'phantom_tide') {
            if (Math.random() < 0.92) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.1 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 290,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.42 ? '#5eead4' : Math.random() > 0.5 ? '#f59e0b' : '#e2e8f0',
                2,
                240
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 6.8);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.94,
                  maxRadius: 20,
                  color: '#5eead4',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.9,
                  color: '#f59e0b',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.2,
                }
              );
              // Spectral broadside arcs crashing into the pier
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -160 : 160), y: 240, z: sz },
                    { x: sx + (s === 0 ? -70 : 70), y: 120, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#5eead4' : '#f59e0b',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              spawnParticles(f.x, 152, f.z, '#5eead4', 12, 285);
              spawnParticles(f.x, 68, f.z, '#f59e0b', 10, 250);
            }
          }

          if (f.kind === 'prism_bloom') {
            if (Math.random() < 0.94) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.1 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 300,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.45 ? '#c084fc' : Math.random() > 0.45 ? '#e879f9' : '#5eead4',
                2,
                245
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 7.0);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.95,
                  maxRadius: 20,
                  color: '#c084fc',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.92,
                  color: '#5eead4',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.2,
                }
              );
              // Refracting crystal spire arcs shattering inside the cavern
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -155 : 155), y: 255, z: sz },
                    { x: sx + (s === 0 ? -65 : 65), y: 128, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#e879f9' : '#5eead4',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              spawnParticles(f.x, 158, f.z, '#e879f9', 12, 290);
              spawnParticles(f.x, 72, f.z, '#5eead4', 10, 255);
            }
          }

          if (f.kind === 'jade_spiral') {
            if (Math.random() < 0.94) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.1 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 310,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.44 ? '#34d399' : Math.random() > 0.45 ? '#fcd34d' : '#a7f3d0',
                2,
                250
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 7.2);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.96,
                  maxRadius: 20,
                  color: '#34d399',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.92,
                  color: '#fcd34d',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.2,
                }
              );
              // Emerald monsoon dragon arcs sweeping across the jade bridge
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -160 : 160), y: 260, z: sz },
                    { x: sx + (s === 0 ? -68 : 68), y: 132, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#34d399' : '#fcd34d',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              spawnParticles(f.x, 162, f.z, '#34d399', 12, 295);
              spawnParticles(f.x, 76, f.z, '#fcd34d', 10, 260);
            }
          }

          if (f.kind === 'astrolabe_field') {
            if (Math.random() < 0.95) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.1 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 315,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.44 ? '#f5c56b' : Math.random() > 0.45 ? '#38bdf8' : '#fef3c7',
                2,
                255
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 7.5);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.96,
                  maxRadius: 20,
                  color: '#f5c56b',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.92,
                  color: '#38bdf8',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.2,
                }
              );
              // Celestial brass-and-cobalt meridian arcs sweeping across the marble bridge
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -164 : 164), y: 266, z: sz },
                    { x: sx + (s === 0 ? -70 : 70), y: 134, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#f5c56b' : '#38bdf8',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              spawnParticles(f.x, 166, f.z, '#f5c56b', 12, 300);
              spawnParticles(f.x, 78, f.z, '#38bdf8', 10, 265);
            }
          }

          if (f.kind === 'canyon_vortex') {
            if (Math.random() < 0.96) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.1 + Math.random() * 0.78);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                22 + Math.random() * 320,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.42 ? '#2dd4bf' : Math.random() > 0.44 ? '#fb923c' : '#fef3c7',
                2,
                260
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 7.8);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.96,
                  maxRadius: 20,
                  color: '#2dd4bf',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5.2,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 22,
                  maxRadius: f.radius * 0.92,
                  color: '#fb923c',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.4,
                }
              );
              // Turquoise oasis & copper sun arcs sweeping the red-rock viaduct
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.85;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -168 : 168), y: 270, z: sz },
                    { x: sx + (s === 0 ? -72 : 72), y: 136, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#2dd4bf' : '#fb923c',
                  life: 0,
                  maxLife: 0.28,
                });
              }
              spawnParticles(f.x, 170, f.z, '#2dd4bf', 12, 305);
              spawnParticles(f.x, 80, f.z, '#fb923c', 10, 270);
            }
          }

          if (f.kind === 'eclipse_well') {
            if (Math.random() < 0.98) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.08 + Math.random() * 0.8);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                24 + Math.random() * 330,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.4 ? '#fb7185' : Math.random() > 0.4 ? '#fde68a' : '#f43f5e',
                2,
                275
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 8.4);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.98,
                  maxRadius: 18,
                  color: '#fb7185',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5.5,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 20,
                  maxRadius: f.radius * 0.95,
                  color: '#fde68a',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.6,
                }
              );
              // Rose-gold & champagne eclipse corona arcs collapsing inward
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.88;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -175 : 175), y: 285, z: sz },
                    { x: sx + (s === 0 ? -74 : 74), y: 142, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#fde68a' : '#fb7185',
                  life: 0,
                  maxLife: 0.3,
                });
              }
              spawnParticles(f.x, 178, f.z, '#fb7185', 14, 320);
              spawnParticles(f.x, 86, f.z, '#fde68a', 12, 285);
            }
          }

          if (f.kind === 'coral_gyre') {
            if (Math.random() < 0.98) {
              const swirlAngle = Math.random() * Math.PI * 2;
              const swirlR = f.radius * (0.08 + Math.random() * 0.8);
              spawnParticles(
                f.x + Math.cos(swirlAngle) * swirlR,
                24 + Math.random() * 335,
                f.z + Math.sin(swirlAngle) * swirlR * 0.46,
                Math.random() > 0.4 ? '#2dd4bf' : Math.random() > 0.45 ? '#fb7185' : '#fef3c7',
                2,
                280
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 8.6);
              ringsRef.current.push(
                {
                  x: f.x,
                  z: f.z,
                  radius: f.radius * 0.98,
                  maxRadius: 18,
                  color: '#2dd4bf',
                  life: 0,
                  maxLife: 0.34,
                  lineWidth: 5.6,
                },
                {
                  x: f.x,
                  z: f.z,
                  radius: 20,
                  maxRadius: f.radius * 0.95,
                  color: '#fb7185',
                  life: 0,
                  maxLife: 0.38,
                  lineWidth: 4.8,
                }
              );
              // Sunlit aqua & coral tide arcs sweeping inward
              for (let s = 0; s < 2; s++) {
                const sx = f.x + (Math.random() - 0.5) * f.radius * 0.88;
                const sz = f.z + (Math.random() - 0.5) * f.radius * 0.5;
                boltsRef.current.push({
                  points: [
                    { x: sx + (s === 0 ? -180 : 180), y: 290, z: sz },
                    { x: sx + (s === 0 ? -76 : 76), y: 146, z: sz },
                    { x: sx, y: 12, z: sz },
                  ],
                  color: s === 0 ? '#2dd4bf' : '#fb7185',
                  life: 0,
                  maxLife: 0.3,
                });
              }
              spawnParticles(f.x, 182, f.z, '#2dd4bf', 14, 325);
              spawnParticles(f.x, 88, f.z, '#fb7185', 12, 290);
            }
          }

          if (f.kind === 'magma_crater') {
            if (Math.random() < 0.78) {
              const a = Math.random() * Math.PI * 2;
              const rr = f.radius * Math.random() * 0.78;
              spawnParticles(
                f.x + Math.cos(a) * rr,
                16 + Math.random() * 75,
                f.z + Math.sin(a) * rr * 0.5,
                Math.random() > 0.35 ? '#fb923c' : '#fde047',
                2,
                195
              );
            }
            if (tickDmg) {
              screenShakeRef.current = Math.max(screenShakeRef.current, 4.2);
              ringsRef.current.push({
                x: f.x,
                z: f.z,
                radius: 22,
                maxRadius: f.radius * 0.95,
                color: '#f97316',
                life: 0,
                maxLife: 0.38,
                lineWidth: 4.5,
              });
              spawnParticles(f.x, 45, f.z, '#fde047', 10, 260);
              spawnParticles(f.x, 95, f.z, '#f97316', 8, 220);
            }
          }

          for (let eIdx = 0; eIdx < enemiesRef.current.length; eIdx++) {
            const en = enemiesRef.current[eIdx];
            const dx = f.x - en.x;
            const dz = f.z - en.z;
            const dist = Math.hypot(dx, dz);
            if (dist <= f.radius) {
              if (
                f.kind === 'whirlwind' ||
                f.kind === 'maelstrom' ||
                f.kind === 'sakura_storm' ||
                f.kind === 'chronos_vortex' ||
                f.kind === 'maelstrom_eye' ||
                f.kind === 'nebula_rift' ||
                f.kind === 'spore_bloom' ||
                f.kind === 'dawn_sanctum' ||
                f.kind === 'phantom_tide' ||
                f.kind === 'prism_bloom' ||
                f.kind === 'jade_spiral' ||
                f.kind === 'astrolabe_field' ||
                f.kind === 'canyon_vortex' ||
                f.kind === 'eclipse_well' ||
                f.kind === 'coral_gyre'
              ) {
                if (!en.isBoss && dist > 16) {
                  const pull =
                    f.kind === 'coral_gyre'
                      ? 444
                      : f.kind === 'eclipse_well'
                      ? 434
                      : f.kind === 'canyon_vortex'
                      ? 422
                      : f.kind === 'astrolabe_field'
                      ? 414
                      : f.kind === 'jade_spiral'
                      ? 406
                      : f.kind === 'prism_bloom'
                      ? 398
                      : f.kind === 'phantom_tide'
                      ? 390
                      : f.kind === 'dawn_sanctum'
                      ? 382
                      : f.kind === 'spore_bloom'
                      ? 375
                      : f.kind === 'nebula_rift'
                      ? 368
                      : f.kind === 'maelstrom_eye'
                      ? 355
                      : f.kind === 'chronos_vortex'
                      ? 345
                      : f.kind === 'sakura_storm'
                      ? 335
                      : f.kind === 'maelstrom'
                      ? 325
                      : 310;
                  const spin =
                    f.kind === 'coral_gyre'
                      ? 282
                      : f.kind === 'eclipse_well'
                      ? 276
                      : f.kind === 'canyon_vortex'
                      ? 268
                      : f.kind === 'astrolabe_field'
                      ? 262
                      : f.kind === 'jade_spiral'
                      ? 256
                      : f.kind === 'prism_bloom'
                      ? 250
                      : f.kind === 'phantom_tide'
                      ? 244
                      : f.kind === 'dawn_sanctum'
                      ? 238
                      : f.kind === 'spore_bloom'
                      ? 232
                      : f.kind === 'nebula_rift'
                      ? 225
                      : f.kind === 'maelstrom_eye'
                      ? 215
                      : f.kind === 'chronos_vortex'
                      ? 205
                      : f.kind === 'sakura_storm'
                      ? 195
                      : f.kind === 'maelstrom'
                      ? 185
                      : 165;
                  en.x += ((dx / dist) * pull + (-dz / dist) * spin) * dt;
                  en.z += ((dz / dist) * (pull * 0.74) + (dx / dist) * (spin * 0.72)) * dt;
                }
                en.slowTimer = Math.max(
                  en.slowTimer,
                  f.kind === 'coral_gyre'
                    ? 1.2
                    : f.kind === 'eclipse_well'
                    ? 1.15
                    : f.kind === 'canyon_vortex'
                    ? 1.1
                    : f.kind === 'astrolabe_field'
                    ? 1.05
                    : f.kind === 'jade_spiral'
                    ? 1.0
                    : f.kind === 'prism_bloom'
                    ? 0.95
                    : f.kind === 'phantom_tide'
                    ? 0.9
                    : f.kind === 'dawn_sanctum'
                    ? 0.85
                    : f.kind === 'spore_bloom'
                    ? 0.8
                    : f.kind === 'nebula_rift'
                    ? 0.75
                    : f.kind === 'maelstrom_eye'
                    ? 0.7
                    : f.kind === 'chronos_vortex'
                    ? 0.65
                    : f.kind === 'sakura_storm'
                    ? 0.6
                    : f.kind === 'maelstrom'
                    ? 0.55
                    : 0.35
                );
              } else if (f.kind === 'vortex' && !en.isBoss && dist > 18) {
                en.x += (dx / dist) * 215 * dt;
                en.z += (dz / dist) * 150 * dt;
              } else if (f.kind === 'solar_nova') {
                if (!en.isBoss && dist > 20) {
                  en.x += (dx / dist) * 240 * dt;
                  en.z += (dz / dist) * 175 * dt;
                }
                en.slowTimer = Math.max(en.slowTimer, 0.4);
              } else if (f.kind === 'chrono' || f.kind === 'rift' || f.kind === 'glacier_storm') {
                en.slowTimer = Math.max(en.slowTimer, f.kind === 'glacier_storm' ? 0.65 : 0.45);
              } else if (f.kind === 'magma_crater') {
                en.slowTimer = Math.max(en.slowTimer, 0.35);
              }

              if (tickDmg) {
                const tickAmount =
                  f.kind === 'whirlwind' ||
                  f.kind === 'maelstrom' ||
                  f.kind === 'glacier_storm' ||
                  f.kind === 'solar_nova' ||
                  f.kind === 'sakura_storm' ||
                  f.kind === 'chronos_vortex' ||
                  f.kind === 'maelstrom_eye' ||
                  f.kind === 'nebula_rift' ||
                  f.kind === 'spore_bloom' ||
                  f.kind === 'dawn_sanctum' ||
                  f.kind === 'phantom_tide' ||
                  f.kind === 'prism_bloom' ||
                  f.kind === 'jade_spiral' ||
                  f.kind === 'astrolabe_field' ||
                  f.kind === 'canyon_vortex' ||
                  f.kind === 'eclipse_well' ||
                  f.kind === 'coral_gyre' ||
                  f.kind === 'rift' ||
                  f.kind === 'magma_crater'
                    ? f.damagePerTick
                    : Math.max(4, Math.round(f.damagePerTick * 0.42));
                const tickSpell: SpellKind =
                  f.kind === 'spore'
                    ? 'spore_bomb'
                    : f.kind === 'chrono'
                    ? 'chrono_field'
                    : f.kind === 'whirlwind'
                    ? 'whirlwind'
                    : f.kind === 'maelstrom'
                    ? 'maelstrom_surge'
                    : f.kind === 'glacier_storm'
                    ? 'glacier_fall'
                    : f.kind === 'solar_nova'
                    ? 'supernova_sun'
                    : f.kind === 'sakura_storm'
                    ? 'sakura_tempest'
                    : f.kind === 'chronos_vortex'
                    ? 'chronos_overdrive'
                    : f.kind === 'maelstrom_eye'
                    ? 'eye_of_storm'
                    : f.kind === 'nebula_rift'
                    ? 'astral_cataclysm'
                    : f.kind === 'spore_bloom'
                    ? 'mycelium_bloom'
                    : f.kind === 'dawn_sanctum'
                    ? 'radiant_judgment'
                    : f.kind === 'phantom_tide'
                    ? 'phantom_broadside'
                    : f.kind === 'prism_bloom'
                    ? 'cathedral_nova'
                    : f.kind === 'jade_spiral'
                    ? 'jade_monsoon'
                    : f.kind === 'astrolabe_field'
                    ? 'solstice_ring'
                    : f.kind === 'canyon_vortex'
                    ? 'gorge_tempest'
                    : f.kind === 'eclipse_well'
                    ? 'totality_super'
                    : f.kind === 'coral_gyre'
                    ? 'lagoon_surge'
                    : f.kind === 'rift'
                    ? 'rift_drop'
                    : f.kind === 'magma_crater'
                    ? 'meteor_impact'
                    : 'vortex';
                applyDamage(en, tickAmount, tickSpell, true);
              }
            }
          }
          nextFields.push(f);
        }
        fieldsRef.current = nextFields;

        // Update Player Projectiles
        const nextProjs: ProjectileEntity[] = [];
        for (let i = 0; i < projectilesRef.current.length; i++) {
          const pr = projectilesRef.current[i];
          pr.life += dt;
          if (pr.life >= pr.maxLife) continue;

          if (pr.homing && pr.targetId !== null) {
            const locked = enemiesRef.current.find((e) => e.id === pr.targetId);
            if (locked) {
              const dtRem = Math.max(0.12, (locked.z - pr.z) / Math.max(300, pr.vz));
              pr.vx += ((locked.x - pr.x) / dtRem - pr.vx) * Math.min(1, dt * 8);
              pr.vy +=
                ((locked.y + locked.worldHeight * 0.45 - pr.y) / dtRem - pr.vy) *
                Math.min(1, dt * 8);
            }
          }

          if (
            pr.kind === 'mortar' ||
            pr.kind === 'depth_charge' ||
            pr.kind === 'frost_mine' ||
            pr.kind === 'sand_bomb' ||
            pr.kind === 'lantern_bomb' ||
            pr.kind === 'steam_mortar' ||
            pr.kind === 'storm_orb' ||
            pr.kind === 'nebula_bomb' ||
            pr.kind === 'amber_pod' ||
            pr.kind === 'censer_orb' ||
            pr.kind === 'sea_mine' ||
            pr.kind === 'geode_bomb' ||
            pr.kind === 'gourd_bomb' ||
            pr.kind === 'orrery_bomb' ||
            pr.kind === 'canyon_bomb' ||
            pr.kind === 'umbra_sphere' ||
            pr.kind === 'coral_bomb'
          ) {
            pr.vy -= 640 * dt;
          }

          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          pr.z += pr.vz * dt;

          if (pr.kind === 'boulder' && Math.random() < 0.75) {
            spawnParticles(
              pr.x + (Math.random() - 0.5) * 52,
              Math.max(18, pr.y + (Math.random() - 0.5) * 20),
              pr.z - 18,
              Math.random() > 0.35 ? '#fbbf24' : '#ffffff',
              1,
              120
            );
          }

          if (pr.kind === 'meteor_impact' && pr.y > 40 && Math.random() < 0.75) {
            spawnParticles(pr.x, pr.y, pr.z, Math.random() > 0.4 ? '#fb923c' : '#fde047', 2, 130);
          }

          let impacted = false;
          let impactX = pr.x;
          let impactY = pr.y;
          let impactZ = pr.z;

          if (pr.kind !== 'meteor_impact') {
            for (let eIdx = 0; eIdx < enemiesRef.current.length; eIdx++) {
              const en = enemiesRef.current[eIdx];
              if (
                Math.abs(pr.z - en.z) < en.radius * 1.15 &&
                Math.abs(pr.x - en.x) < en.radius * 1.15 &&
                Math.abs(pr.y - (en.y + en.worldHeight * 0.45)) < en.worldHeight * 0.62
              ) {
                impacted = true;
                impactX = en.x;
                impactY = en.y + en.worldHeight * 0.4;
                impactZ = en.z;
                if (pr.splashRadius <= 0) {
                  applyDamage(en, pr.damage, pr.kind, false);
                  cyberStrikeAudio.playHitImpact(false);
                }
                break;
              }
            }
          }

          if (
            !impacted &&
            pr.y <= (pr.kind === 'meteor_impact' ? 24 : 15) &&
            (pr.kind === 'mortar' ||
              pr.kind === 'depth_charge' ||
              pr.kind === 'frost_mine' ||
              pr.kind === 'sand_bomb' ||
              pr.kind === 'lantern_bomb' ||
              pr.kind === 'steam_mortar' ||
              pr.kind === 'storm_orb' ||
              pr.kind === 'nebula_bomb' ||
              pr.kind === 'amber_pod' ||
              pr.kind === 'censer_orb' ||
              pr.kind === 'sea_mine' ||
              pr.kind === 'geode_bomb' ||
              pr.kind === 'gourd_bomb' ||
              pr.kind === 'orrery_bomb' ||
              pr.kind === 'canyon_bomb' ||
              pr.kind === 'umbra_sphere' ||
              pr.kind === 'coral_bomb' ||
              pr.kind === 'boulder' ||
              pr.kind === 'starfall' ||
              pr.kind === 'meteor_impact' ||
              pr.kind === 'vortex' ||
              pr.kind === 'spore_bomb' ||
              pr.kind === 'chrono_field')
          ) {
            impacted = true;
            impactY = 12;
          }

          if (impacted) {
            if (pr.kind === 'vortex' || pr.kind === 'spore_bomb' || pr.kind === 'chrono_field') {
              const fKind =
                pr.kind === 'spore_bomb' ? 'spore' : pr.kind === 'chrono_field' ? 'chrono' : 'vortex';
              const fColor =
                fKind === 'spore' ? '#a3e635' : fKind === 'chrono' ? '#38bdf8' : '#a855f7';
              fieldsRef.current.push({
                kind: fKind,
                x: impactX,
                z: impactZ,
                radius: pr.splashRadius,
                damagePerTick: pr.damage,
                tickTimer: 0.05,
                life: 0,
                maxLife: fKind === 'chrono' ? 3.2 : 2.6,
                color: fColor,
              });
              ringsRef.current.push({
                x: impactX,
                z: impactZ,
                radius: 25,
                maxRadius: pr.splashRadius,
                color: fColor,
                life: 0,
                maxLife: 0.42,
                lineWidth: 5,
              });
              spawnParticles(impactX, 24, impactZ, fColor, 14, 180);
            } else if (pr.kind === 'meteor_impact') {
              const isPrimary = pr.damage >= 120;
              cyberStrikeAudio.playMeteorImpact(true);
              hitStopTimerRef.current = isPrimary ? 0.055 : 0.025;
              screenShakeRef.current = Math.max(screenShakeRef.current, isPrimary ? 19 : 11);
              ringsRef.current.push(
                {
                  x: impactX,
                  z: impactZ,
                  radius: 26,
                  maxRadius: pr.splashRadius * 1.08,
                  color: '#f97316',
                  life: 0,
                  maxLife: 0.54,
                  lineWidth: isPrimary ? 9 : 6,
                },
                {
                  x: impactX,
                  z: impactZ,
                  radius: 16,
                  maxRadius: pr.splashRadius * 0.68,
                  color: '#fde047',
                  life: 0,
                  maxLife: 0.42,
                  lineWidth: 6,
                },
                {
                  x: impactX,
                  z: impactZ,
                  radius: 10,
                  maxRadius: pr.splashRadius * 0.4,
                  color: '#ffffff',
                  life: 0,
                  maxLife: 0.3,
                  lineWidth: 4,
                }
              );
              spawnParticles(impactX, 34, impactZ, '#fb923c', isPrimary ? 24 : 14, 310);
              spawnParticles(impactX, 95, impactZ, '#fde047', isPrimary ? 18 : 10, 270);
              spawnParticles(impactX, 165, impactZ, '#ffffff', isPrimary ? 10 : 5, 220);

              if (isPrimary) {
                fieldsRef.current.push({
                  kind: 'magma_crater',
                  x: impactX,
                  z: impactZ,
                  radius: Math.round(pr.splashRadius * 0.86),
                  damagePerTick: Math.max(24, Math.round(pr.damage * 0.22)),
                  tickTimer: 0.42,
                  life: 0,
                  maxLife: 3.4,
                  color: '#fb923c',
                });
              }

              for (let eIdx = 0; eIdx < enemiesRef.current.length; eIdx++) {
                const en = enemiesRef.current[eIdx];
                const dist = Math.hypot(en.x - impactX, en.z - impactZ);
                if (dist <= pr.splashRadius + en.radius * 0.65) {
                  applyDamage(en, pr.damage, 'meteor_impact', dist > en.radius * 1.2);
                }
              }
            } else if (pr.splashRadius > 0) {
              if (pr.kind === 'mortar') cyberStrikeAudio.playPlasmaBoom();
              else if (pr.kind === 'depth_charge') cyberStrikeAudio.playDepthCharge();
              else if (pr.kind === 'frost_mine') cyberStrikeAudio.playFrostMine();
              else if (pr.kind === 'sand_bomb') cyberStrikeAudio.playSandBomb();
              else if (pr.kind === 'lantern_bomb') cyberStrikeAudio.playLanternBomb();
              else if (pr.kind === 'steam_mortar') cyberStrikeAudio.playSteamMortar();
              else if (pr.kind === 'storm_orb') cyberStrikeAudio.playStormOrb();
              else if (pr.kind === 'nebula_bomb') cyberStrikeAudio.playNebulaBomb();
              else if (pr.kind === 'amber_pod') cyberStrikeAudio.playAmberPod();
              else if (pr.kind === 'censer_orb') cyberStrikeAudio.playCenserOrb();
              else if (pr.kind === 'sea_mine') cyberStrikeAudio.playSeaMine();
              else if (pr.kind === 'geode_bomb') cyberStrikeAudio.playGeodeBomb();
              else if (pr.kind === 'gourd_bomb') cyberStrikeAudio.playGourdBomb();
              else if (pr.kind === 'orrery_bomb') cyberStrikeAudio.playOrreryBomb();
              else if (pr.kind === 'canyon_bomb') cyberStrikeAudio.playCanyonBomb();
              else if (pr.kind === 'umbra_sphere') cyberStrikeAudio.playUmbraSphere();
              else if (pr.kind === 'coral_bomb') cyberStrikeAudio.playCoralBomb();
              else cyberStrikeAudio.playHitImpact(true);
              screenShakeRef.current =
                pr.kind === 'starfall'
                  ? 10
                  : pr.kind === 'depth_charge' ||
                    pr.kind === 'frost_mine' ||
                    pr.kind === 'sand_bomb' ||
                    pr.kind === 'lantern_bomb' ||
                    pr.kind === 'steam_mortar' ||
                    pr.kind === 'storm_orb' ||
                    pr.kind === 'nebula_bomb' ||
                    pr.kind === 'amber_pod' ||
                    pr.kind === 'censer_orb' ||
                    pr.kind === 'sea_mine' ||
                    pr.kind === 'geode_bomb' ||
                    pr.kind === 'gourd_bomb' ||
                    pr.kind === 'orrery_bomb' ||
                    pr.kind === 'canyon_bomb' ||
                    pr.kind === 'umbra_sphere' ||
                    pr.kind === 'coral_bomb'
                  ? 9
                  : 7;
              const ringCol =
                pr.kind === 'mortar'
                  ? '#f97316'
                  : pr.kind === 'depth_charge'
                  ? '#38bdf8'
                  : pr.kind === 'frost_mine'
                  ? '#60a5fa'
                  : pr.kind === 'sand_bomb'
                  ? '#facc15'
                  : pr.kind === 'lantern_bomb'
                  ? '#fb7185'
                  : pr.kind === 'steam_mortar'
                  ? '#34d399'
                  : pr.kind === 'storm_orb'
                  ? '#818cf8'
                  : pr.kind === 'nebula_bomb'
                  ? '#c084fc'
                  : pr.kind === 'amber_pod'
                  ? '#f59e0b'
                  : pr.kind === 'censer_orb'
                  ? '#f43f5e'
                  : pr.kind === 'sea_mine'
                  ? '#5eead4'
                  : pr.kind === 'geode_bomb'
                  ? '#e879f9'
                  : pr.kind === 'gourd_bomb'
                  ? '#fcd34d'
                  : pr.kind === 'orrery_bomb'
                  ? '#f5c56b'
                  : pr.kind === 'canyon_bomb'
                  ? '#fb923c'
                  : pr.kind === 'umbra_sphere'
                  ? '#fb7185'
                  : pr.kind === 'coral_bomb'
                  ? '#fb7185'
                  : pr.kind === 'starfall'
                  ? '#f472b6'
                  : '#eab308';
              ringsRef.current.push({
                x: impactX,
                z: impactZ,
                radius: 24,
                maxRadius: pr.splashRadius,
                color: ringCol,
                life: 0,
                maxLife: 0.4,
                lineWidth: 6,
              });
              spawnParticles(impactX, impactY, impactZ, ringCol, 14, 210);

              for (let eIdx = 0; eIdx < enemiesRef.current.length; eIdx++) {
                const en = enemiesRef.current[eIdx];
                const dist = Math.hypot(en.x - impactX, en.z - impactZ);
                if (dist <= pr.splashRadius + en.radius * 0.6) {
                  applyDamage(en, pr.damage, pr.kind, dist > en.radius);
                }
              }
            } else {
              spawnParticles(impactX, impactY, impactZ, '#7dd3fc', 8, 130);
            }
            continue;
          }

          if (pr.z < 1500 && pr.y > -50) {
            nextProjs.push(pr);
          }
        }
        projectilesRef.current = nextProjs;

        // Update Enemy Projectiles (Ranged units & Boss Lane Weapon Volleys)
        const nextEProjs: EnemyProjectileEntity[] = [];
        for (let i = 0; i < enemyProjectilesRef.current.length; i++) {
          const ep = enemyProjectilesRef.current[i];
          ep.life += dt;
          if (ep.life >= ep.maxLife) continue;
          ep.x += ep.vx * dt;
          ep.y += ep.vy * dt;
          ep.z += ep.vz * dt;

          if (ep.isBossShot && Math.random() < 0.72) {
            spawnParticles(ep.x, Math.max(20, ep.y), ep.z, ep.color, 1, 145);
          }

          if (ep.z <= HERO_WORLD_Z + 44 && ep.z >= HERO_WORLD_Z - 48) {
            const hitRadius = ep.isBossShot ? 82 : 72;
            if (Math.abs(ep.x - op.x) < hitRadius) {
              op.hp = Math.max(0, op.hp - ep.damage);
              damageTakenRef.current += ep.damage;
              op.hurtFlash = ep.isBossShot ? 1.0 : 0.92;
              op.hurtDir = op.x >= ep.x ? 1 : -1;
              comboRef.current = 0;
              screenShakeRef.current = ep.isBossShot ? 14 : 9;
              if (ep.isBossShot) hitStopTimerRef.current = 0.04;
              cyberStrikeAudio.playOperativeHurt();
              spawnParticles(op.x, 96, HERO_WORLD_Z + 12, ep.color, ep.isBossShot ? 20 : 12, 220);
              if (ep.isBossShot) {
                ringsRef.current.push({
                  x: ep.x,
                  z: HERO_WORLD_Z + 12,
                  radius: 20,
                  maxRadius: 195,
                  color: ep.color,
                  life: 0,
                  maxLife: 0.36,
                  lineWidth: 5.5,
                });
              }
              continue;
            }
          }

          // Boss shot swept past the hero's old lane after the player moved out of danger
          if (ep.isBossShot && ep.z < HERO_WORLD_Z - 48) {
            scoreRef.current += Math.round(120 * diff.scoreMult);
            ringsRef.current.push({
              x: ep.x,
              z: HERO_WORLD_Z,
              radius: 18,
              maxRadius: 135,
              color: ep.color,
              life: 0,
              maxLife: 0.28,
              lineWidth: 4,
            });
            spawnParticles(ep.x, 40, HERO_WORLD_Z, ep.color, 10, 175);
            continue;
          }

          if (ep.z > -120) nextEProjs.push(ep);
        }
        enemyProjectilesRef.current = nextEProjs;

        // Pollen Carrier Shield Support Pulse
        supportPulseTimerRef.current -= dt;
        if (supportPulseTimerRef.current <= 0) {
          supportPulseTimerRef.current = 3.2;
          enemiesRef.current.forEach((carrier) => {
            if (carrier.pattern !== 'support') return;
            ringsRef.current.push({
              x: carrier.x,
              z: carrier.z,
              radius: 20,
              maxRadius: 240,
              color: '#a3e635',
              life: 0,
              maxLife: 0.45,
              lineWidth: 3.5,
            });
            enemiesRef.current.forEach((ally) => {
              if (ally.id !== carrier.id && Math.hypot(ally.x - carrier.x, ally.z - carrier.z) < 250) {
                ally.shieldHp = Math.max(ally.shieldHp, 18);
              }
            });
          });
        }

        // Update Enemies & Unique Boss AI
        const aliveEnemies: EnemyEntity[] = [];
        let bossDefeatedThisFrame = false;

        for (let i = 0; i < enemiesRef.current.length; i++) {
          const en = enemiesRef.current[i];

          en.hitFlashTimer = Math.max(0, en.hitFlashTimer - dt);
          if (en.freezeTimer > 0) en.freezeTimer = Math.max(0, en.freezeTimer - dt);
          if (en.slowTimer > 0) en.slowTimer = Math.max(0, en.slowTimer - dt);

          // Moss Colossus mild regeneration
          if (en.kind === 'moss_colossus' && en.hp > 0 && en.hp < en.maxHp) {
            en.hp = Math.min(en.maxHp, en.hp + 2.2 * dt);
          }

          if (en.burnTimer > 0) {
            en.burnTimer -= dt;
            en.burnTickTimer -= dt;
            if (en.burnTickTimer <= 0) {
              en.burnTickTimer = 0.6;
              en.hp -= 6;
            }
          }
          if (en.poisonTimer > 0) {
            en.poisonTimer -= dt;
            en.poisonTickTimer -= dt;
            if (en.poisonTickTimer <= 0) {
              en.poisonTickTimer = 0.55;
              en.hp -= 7;
            }
          }

          if (en.hp <= 0) {
            const arch = ENEMY_ARCHETYPES[en.kind];
            comboRef.current += 1;
            if (comboRef.current > maxComboRef.current) maxComboRef.current = comboRef.current;
            scoreRef.current += Math.round((arch.scoreValue + comboRef.current * 12) * diff.scoreMult);

            spawnParticles(
              en.x,
              en.y + en.worldHeight * 0.45,
              en.z,
              en.isBoss ? en.bossAuraColor ?? '#f59e0b' : en.accentColor,
              en.isBoss ? 38 : 14,
              en.isBoss ? 270 : 210
            );
            ringsRef.current.push({
              x: en.x,
              z: en.z,
              radius: 18,
              maxRadius: en.radius * 2.1,
              color: en.isBoss ? en.bossAuraColor ?? '#f59e0b' : en.accentColor,
              life: 0,
              maxLife: 0.36,
              lineWidth: en.isBoss ? 6 : 4,
            });

            if (en.isBoss) {
              bossDefeatedThisFrame = true;
              hitStopTimerRef.current = 0.08;
            } else if (!en.isClone) {
              // Regular enemy (including originals that split) counts toward current wave & chapter total
              director.recordKill(chapter);
            } else {
              // Decoy clones award score & particle burst without inflating wave kill counts
              spawnParticles(en.x, en.y + 60, en.z, '#e879f9', 8, 120);
            }
            continue;
          }

          const moveScale = en.freezeTimer > 0 ? 0.12 : en.slowTimer > 0 ? 0.45 : 1.0;

          if (en.attackAnimTimer && en.attackAnimTimer > 0) {
            en.attackAnimTimer = Math.max(0, en.attackAnimTimer - dt * moveScale);
          }

          if (en.knockbackVz > 1) {
            en.z = Math.min(1320, en.z + en.knockbackVz * dt);
            en.knockbackVz = Math.max(0, en.knockbackVz - 620 * dt);
          }

          if (en.isBoss) {
            const bossArch = ENEMY_ARCHETYPES[en.kind];
            const telegraphDur = Math.max(0.76, 0.96 + diff.telegraphBonusSec * 0.45);
            const bossStride =
              en.kind === 'iron_juggernaut' || en.kind === 'overgrowth_sovereign'
                ? 4.6
                : en.kind === 'leviathan_core'
                ? 4.8
                : en.kind === 'borealis_titan'
                ? 4.5
                : en.kind === 'helios_pharaoh'
                ? 4.6
                : en.kind === 'shogun_ronin'
                ? 4.7
                : en.kind === 'chronos_architect'
                ? 4.6
                : en.kind === 'tempest_sovereign'
                ? 4.8
                : en.kind === 'eclipse_monarch'
                ? 4.7
                : en.kind === 'mycelial_warden'
                ? 4.7
                : en.kind === 'dawn_seraphim'
                ? 4.7
                : en.kind === 'dread_admiral'
                ? 4.7
                : en.kind === 'crystal_sovereign'
                ? 4.8
                : en.kind === 'jade_emperor'
                ? 4.8
                : en.kind === 'astrolabe_monarch'
                ? 4.8
                : en.kind === 'canyon_sovereign'
                ? 4.8
                : en.kind === 'eclipse_archon'
                ? 4.8
                : en.kind === 'coral_empress'
                ? 4.8
                : en.kind === 'omega_sovereign'
                ? 5.2
                : 5.8;

            const startBossTelegraph = (dur: number) => {
              const lockX = Math.max(-290, Math.min(290, op.x));
              en.bossTargetX = lockX;
              en.telegraphSide = lockX < 0 ? 'left' : 'right';
              en.bossState = 'telegraph';
              en.bossTimer = dur;
              cyberStrikeAudio.playBossRoar();
            };

            if (en.bossState === 'hover') {
              // Walk 15% faster in ~15% arena strides, weaving across lanes, then stop for a couple of weapon attacks
              const prevX = en.x;
              if (en.z > en.attackRangeZ) {
                en.isAdvancing = true;
                en.walkPhase += dt * bossStride * 1.15 * moveScale;
                const stepZ = en.vz * 1.15 * moveScale * dt;
                en.z = Math.max(en.attackRangeZ, en.z + stepZ);
                en.bossStepBudgetZ = (en.bossStepBudgetZ ?? 112) - Math.abs(stepZ);

                const amp = en.kind === 'wyrm' ? 145 : en.kind === 'archon' ? 115 : 85;
                const freq = en.kind === 'wyrm' || en.kind === 'archon' ? 0.002 : 0.0014;
                const targetX = Math.sin(now * freq) * amp;
                en.x += (targetX - en.x) * Math.min(1, dt * 3.2 * moveScale);

                if (
                  (en.kind === 'iron_juggernaut' ||
                    en.kind === 'overgrowth_sovereign' ||
                    en.kind === 'omega_sovereign' ||
                    en.kind === 'leviathan_core' ||
                    en.kind === 'borealis_titan' ||
                    en.kind === 'helios_pharaoh' ||
                    en.kind === 'shogun_ronin' ||
                    en.kind === 'chronos_architect' ||
                    en.kind === 'tempest_sovereign' ||
                    en.kind === 'eclipse_monarch' ||
                    en.kind === 'mycelial_warden' ||
                    en.kind === 'dawn_seraphim' ||
                    en.kind === 'dread_admiral' ||
                    en.kind === 'crystal_sovereign' ||
                    en.kind === 'jade_emperor' ||
                    en.kind === 'astrolabe_monarch' ||
                    en.kind === 'canyon_sovereign' ||
                    en.kind === 'eclipse_archon' ||
                    en.kind === 'coral_empress') &&
                  moveScale > 0.3
                ) {
                  const sinS = Math.sin(en.walkPhase);
                  const sign = sinS >= 0 ? 1 : -1;
                  if (sign !== en.lastStepSign) {
                    en.lastStepSign = sign;
                    ringsRef.current.push({
                      x: en.x + sign * 42,
                      z: en.z,
                      radius: 12,
                      maxRadius: 96,
                      color: en.bossAuraColor ?? '#f59e0b',
                      life: 0,
                      maxLife: 0.32,
                      lineWidth: 2.6,
                    });
                    screenShakeRef.current = Math.max(screenShakeRef.current, 2.2);
                  }
                }

                if ((en.bossStepBudgetZ ?? 0) <= 0 || en.z <= en.attackRangeZ) {
                  en.bossVolleyRemaining =
                    en.hp <= en.maxHp * 0.45 || difficultyRef.current === 'nightmare' ? 3 : 2;
                  startBossTelegraph(telegraphDur);
                }
              } else {
                // Already in close-mid pressure zone: patrol smoothly for a beat, then unleash next volley
                en.isAdvancing = true;
                en.walkPhase += dt * bossStride * moveScale;
                const amp = en.kind === 'wyrm' ? 165 : en.kind === 'archon' ? 130 : 105;
                const targetX = Math.sin(now * 0.0018) * amp;
                en.x += (targetX - en.x) * Math.min(1, dt * 3.0 * moveScale);
                en.bossTimer = (en.bossTimer ?? 1.25) - dt * moveScale;
                if ((en.bossTimer ?? 0) <= 0) {
                  en.bossVolleyRemaining =
                    en.hp <= en.maxHp * 0.45 || difficultyRef.current === 'nightmare' ? 3 : 2;
                  startBossTelegraph(telegraphDur);
                }
              }
              en.vx = (en.x - prevX) / Math.max(0.001, dt);
            } else if (en.bossState === 'telegraph') {
              en.isAdvancing = false;
              en.vx *= 0.85;
              en.bossTimer = (en.bossTimer ?? telegraphDur) - dt * moveScale;
              const lockedX = en.bossTargetX ?? 0;
              const side = lockedX < 0 ? 'left' : 'right';
              const prog = 1 - Math.max(0, en.bossTimer ?? 0) / telegraphDur;
              en.attackWindup = prog;

              const totalShots =
                en.hp <= en.maxHp * 0.45 || difficultyRef.current === 'nightmare' ? 3 : 2;
              const shotNum = Math.max(1, totalShots - (en.bossVolleyRemaining ?? 1) + 1);

              activeBossTelegraph = {
                active: true,
                side,
                targetX: lockedX,
                laneHalfWidth: 84,
                progress: prog,
                accentColor: en.bossAuraColor ?? '#f59e0b',
                title: `${bossArch.bossTelegraphTitle ?? 'Weapon Strike'} (${shotNum}/${totalShots})`,
              };

              if ((en.bossTimer ?? 0) <= 0) {
                // Fire Boss Signature Weapon straight down the locked lane corridor
                en.bossState = 'attack';
                en.bossTimer = 0.34;
                en.attackWindup = 0;
                en.attackAnimTimer = 0.42;
                en.attackAnimDuration = 0.42;
                en.bossCycleCount = (en.bossCycleCount ?? 0) + 1;
                en.bossVolleyRemaining = Math.max(0, (en.bossVolleyRemaining ?? 1) - 1);
                screenShakeRef.current = Math.max(screenShakeRef.current, 10);

                const spawnY = en.y + en.worldHeight * 0.52;
                const travel = Math.max(0.28, (en.z - HERO_WORLD_Z) / 1380);
                const weaponCol = en.bossAuraColor ?? '#f59e0b';

                cyberStrikeAudio.playPlasmaLaunch();
                spawnParticles(en.x, spawnY, en.z - 28, weaponCol, 16, 220);
                ringsRef.current.push({
                  x: en.x,
                  z: Math.max(HERO_WORLD_Z + 40, en.z - 40),
                  radius: 22,
                  maxRadius: 145,
                  color: weaponCol,
                  life: 0,
                  maxLife: 0.3,
                  lineWidth: 5,
                });
                boltsRef.current.push({
                  points: [
                    { x: en.x, y: spawnY, z: en.z - 24 },
                    { x: (en.x + lockedX) * 0.5, y: spawnY * 0.55, z: (en.z + HERO_WORLD_Z) * 0.5 },
                    { x: lockedX, y: 72, z: HERO_WORLD_Z },
                  ],
                  color: weaponCol,
                  life: 0,
                  maxLife: 0.22,
                });

                enemyProjectilesRef.current.push({
                  id: nextEntityIdRef.current++,
                  x: en.x,
                  y: spawnY,
                  z: en.z - 24,
                  vx: (lockedX - en.x) / travel,
                  vy: (78 - spawnY) / travel,
                  vz: (HERO_WORLD_Z - (en.z - 24)) / travel,
                  damage: en.damage,
                  color: weaponCol,
                  radius: 40,
                  life: 0,
                  maxLife: 1.8,
                  isBossShot: true,
                  bossKind: en.kind,
                  targetX: lockedX,
                });
              }
            } else if (en.bossState === 'attack') {
              en.isAdvancing = false;
              en.bossTimer = (en.bossTimer ?? 0.34) - dt * moveScale;
              if ((en.bossTimer ?? 0) <= 0) {
                if ((en.bossVolleyRemaining ?? 0) > 0) {
                  // Lock onto player's NEW lane position for the next shot of the couple!
                  startBossTelegraph(Math.max(0.66, telegraphDur * 0.84));
                } else {
                  // Finished couple of attacks -> resume walking 15% forward!
                  en.bossState = 'hover';
                  en.bossStepBudgetZ = 112;
                  en.bossTimer = difficultyRef.current === 'nightmare' ? 1.1 : 1.4;
                }
              }
            }
          } else {
            // Regular Enemy Movement & Role AI
            if (en.z > en.attackRangeZ) {
              en.isAdvancing = true;
              const strideFreq =
                en.kind === 'scrap_hound'
                  ? 8.4
                  : en.kind === 'ash_beetle'
                  ? 7.8
                  : en.kind === 'briar_runner'
                  ? 7.6
                  : en.kind === 'siege_sapper'
                  ? en.chargeState === 'dash'
                    ? 9.2
                    : 6.4
                  : en.kind === 'vector_blade' || en.kind === 'stalker'
                  ? 7.2
                  : en.kind === 'drone' || en.kind === 'phase_mite' || en.kind === 'locust_skiff'
                  ? 5.6
                  : en.kind === 'wasp'
                  ? 6.2
                  : en.kind === 'rail_turret' || en.kind === 'magma_spitter'
                  ? 4.2
                  : en.kind === 'golem' || en.kind === 'moss_colossus'
                  ? 3.6
                  : en.kind === 'strider' || en.kind === 'prism_warden' || en.kind === 'aegis_sentinel'
                  ? 4.1
                  : en.kind === 'thorn_sniper' || en.kind === 'ion_marksman'
                  ? 5.0
                  : en.role === 'runner' || en.role === 'flanker'
                  ? 7.2
                  : 4.8;
              en.walkPhase += dt * strideFreq * moveScale;

              // Foot-plant impact rings for genuinely grounded heavy mechs & spider walkers
              if (
                (en.kind === 'golem' ||
                  en.kind === 'rail_turret' ||
                  en.kind === 'prism_warden' ||
                  en.kind === 'magma_spitter' ||
                  en.kind === 'strider' ||
                  en.kind === 'moss_colossus' ||
                  en.kind === 'aegis_sentinel') &&
                moveScale > 0.3
              ) {
                const sinS = Math.sin(en.walkPhase);
                const sign = sinS >= 0 ? 1 : -1;
                if (sign !== en.lastStepSign) {
                  en.lastStepSign = sign;
                  const isSpider = en.kind === 'rail_turret' || en.kind === 'magma_spitter';
                  ringsRef.current.push({
                    x: en.x + sign * (isSpider ? 22 : 28),
                    z: en.z,
                    radius: 8,
                    maxRadius: isSpider ? 36 : 58,
                    color: en.accentColor,
                    life: 0,
                    maxLife: 0.24,
                    lineWidth: isSpider ? 1.8 : 2.2,
                  });
                }
              }

              // Flanker periodic lateral blink-dash
              if (en.pattern === 'dash' && en.dashTimer !== undefined) {
                en.dashTimer -= dt * moveScale;
                if (en.dashTimer <= 0) {
                  en.dashTimer = 1.65 + Math.random() * 0.7;
                  const dir = en.x >= 0 ? -1 : 1;
                  ringsRef.current.push({
                    x: en.x,
                    z: en.z,
                    radius: 10,
                    maxRadius: 58,
                    color: en.accentColor,
                    life: 0,
                    maxLife: 0.25,
                    lineWidth: 2.5,
                  });
                  en.x = Math.max(-320, Math.min(320, en.x + dir * 150));
                }
              }

              // Disruptor brief lock-on charge
              if (en.pattern === 'charge' && en.chargeTimer !== undefined) {
                en.chargeTimer -= dt * moveScale;
                if (en.chargeState === 'idle' && en.chargeTimer <= 0 && en.z < 920) {
                  en.chargeState = 'lock';
                  en.chargeTimer = 0.55;
                } else if (en.chargeState === 'lock' && en.chargeTimer <= 0) {
                  en.chargeState = 'dash';
                  en.chargeTimer = 0.8;
                  en.vz *= 1.85;
                } else if (en.chargeState === 'dash' && en.chargeTimer <= 0) {
                  en.chargeState = 'idle';
                  en.chargeTimer = 2.4;
                  en.vz /= 1.85;
                }
              }

              const steerRatio = en.z < 950 ? 0.22 : 0.06;
              const weaveVx =
                en.pattern === 'weave'
                  ? Math.cos(now * 0.0024 + en.bobPhase) * 62
                  : en.pattern === 'support'
                  ? Math.sin(now * 0.0019 + en.bobPhase) * 48
                  : 0;

              // Lightweight group separation so advancing packs maintain readable formation
              let sepVx = 0;
              for (let j = 0; j < enemiesRef.current.length; j++) {
                const other = enemiesRef.current[j];
                if (other.id === en.id || other.hp <= 0 || other.isBoss) continue;
                if (Math.abs(other.z - en.z) > 125) continue;
                const dx = en.x - other.x;
                const minDist = (en.radius + other.radius) * 0.96;
                if (Math.abs(dx) < minDist) {
                  const push = (minDist - Math.abs(dx)) / Math.max(1, minDist);
                  sepVx += (dx >= 0 ? 1 : -1) * push * 140;
                }
              }

              en.vx = Math.max(-185, Math.min(185, (op.x - en.x) * steerRatio + weaveVx + sepVx));
              en.x = Math.max(-355, Math.min(355, en.x + en.vx * moveScale * dt));
              if (en.chargeState !== 'lock') {
                en.z += en.vz * moveScale * dt;
              }
            } else {
              // Close-range combat footwork: melee attackers actively stalk & coil before lunging
              const prevX = en.x;
              if (en.pattern !== 'stop-fire') {
                const stalkOffset = Math.sin(now * 0.0024 + en.bobPhase) * 62;
                const targetX = Math.max(-320, Math.min(320, op.x + stalkOffset));
                en.x += (targetX - en.x) * Math.min(1, dt * 1.85 * moveScale);
                en.vx = (en.x - prevX) / Math.max(0.001, dt);
                en.isAdvancing = (en.attackAnimTimer ?? 0) <= 0 && (en.attackWindup ?? 0) <= 0.05;
                if (en.isAdvancing) {
                  en.walkPhase += dt * 3.4 * moveScale;
                }
              } else {
                en.isAdvancing = false;
                en.vx *= 0.85;
              }

              en.attackTimer -= dt * moveScale;
              en.attackWindup =
                en.attackTimer > 0 && en.attackTimer < 0.36 ? 1 - en.attackTimer / 0.36 : 0;

              if (en.attackTimer <= 0) {
                en.attackTimer = en.attackInterval;
                en.attackWindup = 0;

                if (en.pattern === 'stop-fire') {
                  // Ranged unit kicks back with muzzle burst while launching shot
                  en.attackAnimTimer = 0.34;
                  en.attackAnimDuration = 0.34;
                  const spawnY = en.y + en.worldHeight * 0.55;
                  const travel = Math.max(0.7, (en.z - HERO_WORLD_Z) / 680);
                  spawnParticles(en.x, spawnY, en.z - 22, en.accentColor, 10, 170);
                  enemyProjectilesRef.current.push({
                    id: nextEntityIdRef.current++,
                    x: en.x,
                    y: spawnY,
                    z: en.z - 20,
                    vx: (op.x - en.x) / travel,
                    vy: (88 - spawnY) / travel,
                    vz: (HERO_WORLD_Z - en.z) / travel,
                    damage: en.damage,
                    color: en.accentColor,
                    radius: 18,
                    life: 0,
                    maxLife: 2.2,
                  });
                } else {
                  // Physical forward lunge strike + diagonal slash arc + impact burst on the operative
                  en.attackAnimTimer = 0.48;
                  en.attackAnimDuration = 0.48;
                  op.hp = Math.max(0, op.hp - en.damage);
                  damageTakenRef.current += en.damage;
                  op.hurtFlash = 1.0;
                  op.hurtDir = op.x >= en.x ? 1 : -1;
                  comboRef.current = 0;
                  screenShakeRef.current = 11;
                  cyberStrikeAudio.playOperativeHurt();
                  spawnDamageText(op.x, 118, HERO_WORLD_Z + 12, `-${en.damage}`, '#f43f5e', 1.25);

                  const slashDir = en.x >= op.x ? -1 : 1;
                  boltsRef.current.push({
                    points: [
                      { x: op.x - slashDir * 68, y: 145, z: HERO_WORLD_Z + 18 },
                      { x: op.x, y: 92, z: HERO_WORLD_Z + 12 },
                      { x: op.x + slashDir * 68, y: 42, z: HERO_WORLD_Z + 8 },
                    ],
                    color: en.accentColor,
                    life: 0,
                    maxLife: 0.22,
                  });
                  spawnParticles(op.x, 96, HERO_WORLD_Z + 16, '#fb7185', 14, 210);
                  ringsRef.current.push({
                    x: op.x,
                    z: HERO_WORLD_Z + 12,
                    radius: 18,
                    maxRadius: 155,
                    color: '#f43f5e',
                    life: 0,
                    maxLife: 0.3,
                    lineWidth: 5,
                  });
                  ringsRef.current.push({
                    x: en.x,
                    z: Math.max(HERO_WORLD_Z + 40, en.z - 90),
                    radius: 16,
                    maxRadius: 95,
                    color: en.accentColor,
                    life: 0,
                    maxLife: 0.24,
                    lineWidth: 3.5,
                  });
                }
              }
            }
          }

          aliveEnemies.push(en);
        }

        if (phaseRef.current !== 'BOSS_INTRO') {
          enemiesRef.current = aliveEnemies;
        }

        if (op.hp <= 0) {
          phaseRef.current = 'DEFEAT';
        } else if (bossDefeatedThisFrame) {
          phaseRef.current = 'VICTORY';
          cyberStrikeAudio.playVictory();
          const stars = op.hp >= 75 ? 3 : op.hp >= 40 ? 2 : 1;
          const clearSec = Math.round(missionTimeRef.current);
          const diffKey = `${chapter.id}_${difficultyRef.current}`;
          setProgress((prev) => {
            const prevBest = prev.bestTimeByChapter[chapter.id];
            const next: ChapterProgressRecord = {
              unlockedChapterIndex: Math.max(
                prev.unlockedChapterIndex,
                Math.min(CYBER_STRIKE_CHAPTERS.length - 1, chapterIndexRef.current + 1)
              ),
              starsByChapter: {
                ...prev.starsByChapter,
                [chapter.id]: Math.max(prev.starsByChapter[chapter.id] || 0, stars),
              },
              starsByChapterAndDiff: {
                ...prev.starsByChapterAndDiff,
                [diffKey]: Math.max(prev.starsByChapterAndDiff[diffKey] || 0, stars),
              },
              bestScore: Math.max(prev.bestScore, scoreRef.current),
              bestTimeByChapter: {
                ...prev.bestTimeByChapter,
                [chapter.id]: prevBest ? Math.min(prevBest, clearSec) : clearSec,
              },
            };
            saveProgress(next);
            return next;
          });
        }
      }

      // Decay VFX
      ringsRef.current = ringsRef.current.filter((r) => {
        r.life += dt;
        r.radius = (r.life / r.maxLife) * r.maxRadius;
        return r.life < r.maxLife;
      });
      beamsRef.current = beamsRef.current.filter((b) => {
        b.life += dt;
        return b.life < b.maxLife;
      });
      boltsRef.current = boltsRef.current.filter((b) => {
        b.life += dt;
        return b.life < b.maxLife;
      });
      particlesRef.current = particlesRef.current.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vy -= 260 * dt;
        return p.life < p.maxLife;
      });
      damageNumbersRef.current = damageNumbersRef.current.filter((d) => {
        d.life += dt;
        d.y += d.vy * dt;
        return d.life < d.maxLife;
      });

      renderCyberStrikeFrame({
        ctx,
        width: canvas.width,
        height: canvas.height,
        timeSec: now / 1000,
        assets: pack,
        arenaKey: chapter.arenaKey,
        atmosphere: chapter.atmosphere,
        operative: op,
        enemies: enemiesRef.current,
        projectiles: projectilesRef.current,
        enemyProjectiles: enemyProjectilesRef.current,
        rings: ringsRef.current,
        fields: fieldsRef.current,
        beams: beamsRef.current,
        bolts: boltsRef.current,
        particles: particlesRef.current,
        damageNumbers: damageNumbersRef.current,
        bossTelegraph: activeBossTelegraph,
        screenShake: screenShakeRef.current,
        bodyMotionView: controlModeRef.current === 'camera-motion',
      });

      // Throttled HUD sync (~11 Hz)
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.09 || !isCombat) {
        hudSyncAccum = 0;
        const bossEnt = enemiesRef.current.find((e) => e.isBoss && e.hp > 0);
        const activeBoss: ActiveBossHUD | null = bossEnt
          ? {
              name: bossEnt.bossName ?? chapter.bossName,
              hp: Math.max(0, Math.round(bossEnt.hp)),
              maxHp: bossEnt.maxHp,
              color: bossEnt.bossAuraColor ?? chapter.atmosphere.accentHex,
            }
          : null;
        const curWave = director.getCurrentWave(chapter);

        setHud({
          phase: phaseRef.current,
          chapterIndex: chapterIndexRef.current,
          difficulty: difficultyRef.current,
          waveIndex: director.waveIndex,
          waveTitle: curWave.title,
          totalWaves: chapter.waves.length,
          killsTotal: director.killsTotal,
          killsGoal: chapter.totalKillsToBoss,
          waveKills: director.waveKills,
          waveKillsGoal: curWave.killsRequired,
          waveBannerText: waveBannerRef.current.text,
          waveBannerTone: waveBannerRef.current.tone,
          waveMilestones: director.getMilestones(chapter),
          missionTimeSec: missionTimeRef.current,
          hp: Math.round(op.hp),
          maxHp: op.maxHp,
          score: scoreRef.current,
          combo: comboRef.current,
          maxCombo: maxComboRef.current,
          damageTaken: damageTakenRef.current,
          cooldowns: { ...cooldownsRef.current },
          activeFlashSpell: flashSpellRef.current.spell,
          activeBoss,
          bossWarning: activeBossTelegraph
            ? {
                active: true,
                title: activeBossTelegraph.title,
                subtitle:
                  controlModeRef.current === 'camera-motion'
                    ? 'Move to another lane'
                    : 'Move to another lane (A / D or Mouse)',
                side: activeBossTelegraph.side,
                targetX: activeBossTelegraph.targetX,
                laneHalfWidth: activeBossTelegraph.laneHalfWidth,
                accentColor: activeBossTelegraph.accentColor,
                progress: activeBossTelegraph.progress,
              }
            : null,
          starsEarned: op.hp >= 75 ? 3 : op.hp >= 40 ? 2 : 1,
          poseStatusText: poseLabel,
          superHoldProgress: superHoldProgressRef.current,
          superReady: superReadyRef.current,
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [applyDamage, spawnDamageText, spawnEnemy, spawnParticles, triggerPoseAction]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (hud.phase !== 'PLAYING' && hud.phase !== 'BOSS_FIGHT') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const worldLaneX = Math.max(-380, Math.min(380, normX * 380));
    aimWorldXRef.current = worldLaneX;
    const primarySpell = CYBER_STRIKE_CHAPTERS[chapterIndexRef.current].weapons[0].slot.spell;
    castSpell(primarySpell, worldLaneX);
  };

  const handleStartFromHub = () => {
    cyberStrikeAudio.unlock();
    if (controlModeRef.current === 'camera-motion' && !hasCalibratedRef.current) {
      resumePhaseRef.current = null;
      setIsPausedMidGame(false);
      phaseRef.current = 'CALIBRATING';
      setHud((prev) => ({ ...prev, phase: 'CALIBRATING' }));
    } else {
      startMission(chapterIndexRef.current, difficultyRef.current, 'PLAYING');
    }
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    cyberStrikeAudio.muted = next;
  };

  const toggleControlMode = () => {
    const next: CyberStrikeControlMode =
      controlMode === 'camera-motion' ? 'mouse-touch' : 'camera-motion';
    setControlMode(next);
    if (
      next === 'camera-motion' &&
      !hasCalibratedRef.current &&
      (phaseRef.current === 'PLAYING' ||
        phaseRef.current === 'BOSS_FIGHT' ||
        phaseRef.current === 'BOSS_INTRO')
    ) {
      resumePhaseRef.current = phaseRef.current;
      setIsPausedMidGame(true);
      phaseRef.current = 'CALIBRATING';
      setHud((prev) => ({ ...prev, phase: 'CALIBRATING' }));
    }
  };

  const handleCalibrationComplete = () => {
    hasCalibratedRef.current = true;
    const resumePhase = resumePhaseRef.current;
    resumePhaseRef.current = null;
    setIsPausedMidGame(false);
    if (resumePhase) {
      phaseRef.current = resumePhase;
      setHud((prev) => ({ ...prev, phase: resumePhase }));
    } else {
      startMission(chapterIndexRef.current, difficultyRef.current, 'PLAYING');
    }
  };

  const handleCalibrationSkip = () => {
    hasCalibratedRef.current = true;
    const resumePhase = resumePhaseRef.current;
    resumePhaseRef.current = null;
    setIsPausedMidGame(false);
    if (resumePhase) {
      phaseRef.current = resumePhase;
      setHud((prev) => ({ ...prev, phase: resumePhase }));
    } else {
      startMission(chapterIndexRef.current, difficultyRef.current, 'PLAYING');
    }
  };

  const handleCalibrationSwitchToMouse = () => {
    setControlMode('mouse-touch');
    const resumePhase = resumePhaseRef.current;
    resumePhaseRef.current = null;
    setIsPausedMidGame(false);
    if (resumePhase) {
      phaseRef.current = resumePhase;
      setHud((prev) => ({ ...prev, phase: resumePhase }));
    } else {
      startMission(chapterIndexRef.current, difficultyRef.current, 'PLAYING');
    }
  };

  const activeChapter = CYBER_STRIKE_CHAPTERS[hud.chapterIndex];

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full bg-[#0b0f17] text-slate-100 overflow-hidden select-none"
    >
      <video
        ref={videoRef}
        playsInline
        muted
        className="fixed top-2 right-2 w-1 h-1 opacity-0 pointer-events-none"
      />

      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        className="w-full h-full block cursor-crosshair"
      />

      {loadingChapterTitle && (
        <div
          className="fixed inset-0 z-50 bg-[#0b0f17]/90 backdrop-blur-sm flex flex-col items-center justify-center gap-3"
          style={{ fontFamily: '"Plus Jakarta Sans", sans-serif' }}
        >
          <div className="w-8 h-8 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
          <div
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: '"Barlow Condensed", sans-serif' }}
          >
            {loadingChapterTitle}
          </div>
          <p className="text-xs text-slate-400">Preparing chapter arena and enemies...</p>
          <button
            onClick={() => {
              missionLoadTokenRef.current += 1;
              setLoadingChapterTitle(null);
            }}
            className="mt-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {hud.phase === 'HUB' && (
        <CyberStrikeHub
          selectedChapterIndex={hud.chapterIndex}
          selectedDifficulty={hud.difficulty}
          controlMode={controlMode}
          isMuted={isMuted}
          progress={progress}
          onSelectChapter={(idx) => {
            chapterIndexRef.current = idx;
            setHud((prev) => ({ ...prev, chapterIndex: idx }));
          }}
          onSelectDifficulty={(diff) => {
            difficultyRef.current = diff;
            setHud((prev) => ({ ...prev, difficulty: diff }));
          }}
          onSelectControlMode={(mode) => setControlMode(mode)}
          onToggleMute={toggleMute}
          onOpenPreview={() => setIsPreviewOpen(true)}
          onStartMission={handleStartFromHub}
          onExitGame={onExitGame}
        />
      )}

      {isPreviewOpen && (
        <CyberStrikeEnemyPreview
          assets={assets}
          initialChapterIndex={hud.chapterIndex}
          onClose={() => setIsPreviewOpen(false)}
        />
      )}

      {hud.phase !== 'HUB' && hud.phase !== 'CALIBRATING' && (
        <CyberStrikeHUD
          hud={hud}
          chapter={activeChapter}
          controlMode={controlMode}
          isMuted={isMuted}
          onBackToHub={() => startMission(hud.chapterIndex, hud.difficulty, 'HUB')}
          onToggleControlMode={toggleControlMode}
          onToggleMute={toggleMute}
          onCastSpell={castSpell}
          onDodge={dodgeSide}
        />
      )}

      {(hud.phase === 'VICTORY' || hud.phase === 'DEFEAT') && (
        <CyberStrikeResultModal
          hud={hud}
          chapter={activeChapter}
          hasNextChapter={hud.chapterIndex + 1 < CYBER_STRIKE_CHAPTERS.length}
          onNextChapter={() => startMission(hud.chapterIndex + 1, hud.difficulty, 'PLAYING')}
          onReplay={() => startMission(hud.chapterIndex, hud.difficulty, 'PLAYING')}
          onReturnToHub={() => startMission(hud.chapterIndex, hud.difficulty, 'HUB')}
        />
      )}

      <CyberStrikeCalibrationModal
        isVisible={hud.phase === 'CALIBRATING' && controlMode === 'camera-motion'}
        videoRef={videoRef}
        isCameraActive={isCameraActive}
        cameraError={cameraError}
        language={language}
        isPausedMidGame={isPausedMidGame}
        onRetryCamera={startCamera}
        onComplete={handleCalibrationComplete}
        onSwitchToMouse={handleCalibrationSwitchToMouse}
        onSkip={handleCalibrationSkip}
      />
    </div>
  );
};
